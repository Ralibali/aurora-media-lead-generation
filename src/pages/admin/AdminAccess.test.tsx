import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "aurora_admin_session_v1";
const session = { token: "am1:test", expires: Date.now() + 3_600_000 };
let individualOnly = false;
let withSession = true;
let sessionValid = false;

/** A new module graph is what a page reload gives the browser. */
async function open() {
  cleanup(); vi.resetModules();
  const { default: AdminAccess } = await import("./AdminAccess");
  const client = await import("@/lib/adminClient");
  render(<MemoryRouter><AdminAccess><p>Skyddat innehåll</p></AdminAccess></MemoryRouter>);
  return client;
}
const login = (password: string) => {
  fireEvent.change(screen.getByLabelText("Administratörslösenord"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Logga in" }));
};
beforeEach(() => {
  individualOnly = false; withSession = true; sessionValid = false; sessionStorage.clear(); localStorage.clear();
  if (!AbortSignal.timeout) AbortSignal.timeout = () => new AbortController().signal; // jsdom lacks it
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    if (String(url).endsWith("/butik")) return Response.json({ error: "Personligt konto krävs." }, { status: 403 });
    if (String(url).endsWith("/list-leads")) return Response.json({}, { status: 401 });
    if (init.method !== "POST") return Response.json({ individualOnly });
    const token = new Headers(init.headers).get("Authorization");
    const ok = token === "Bearer ratt" || (sessionValid && token === "Bearer am1:test");
    return Response.json(ok ? { ok, ...(withSession ? { session } : {}) } : { ok }, { status: ok ? 200 : 401 });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("admin login", () => {
  it("shows the password first and keeps the session after a reload, never the password", async () => {
    await open(); login("ratt");
    await screen.findByText("Skyddat innehåll");
    expect(sessionStorage.getItem(KEY)).toContain("am1:test");
    expect(JSON.stringify([{ ...sessionStorage }, { ...localStorage }])).not.toContain("ratt");
    await open();
    expect(screen.getByText("Skyddat innehåll")).toBeInTheDocument();
  });
  it("remembers the device only when asked, and signs out fully", async () => {
    await open();
    fireEvent.click(screen.getByRole("checkbox", { name: "Håll mig inloggad i 14 dagar" })); login("ratt");
    await screen.findByText("Skyddat innehåll");
    expect(localStorage.getItem(KEY)).toContain("am1:test");
    const client = await open();
    client.endAdminSession();
    await screen.findByRole("heading", { name: "Logga in" });
    expect(localStorage.getItem(KEY)).toBeNull();
  });
  it("rejects a wrong password and ignores an expired session", async () => {
    localStorage.setItem(KEY, JSON.stringify({ ...session, expires: Date.now() - 1 }));
    await open(); login("fel");
    expect(await screen.findByRole("alert")).toHaveTextContent("Lösenordet fungerar inte");
    expect(localStorage.getItem(KEY)).toBeNull();
  });
  it("stays signed in on 403 and explains an ended session on 401", async () => {
    localStorage.setItem(KEY, JSON.stringify(session));
    const client = await open();
    await expect(client.adminFetch("butik")).rejects.toThrow("Personligt konto krävs.");
    expect(screen.getByText("Skyddat innehåll")).toBeInTheDocument();
    await expect(client.adminFetch("list-leads")).rejects.toThrow();
    expect(await screen.findByRole("alert")).toHaveTextContent("Inloggningen har gått ut");
  });
  it("stays signed in when one function refuses a session that the server still accepts", async () => {
    localStorage.setItem(KEY, JSON.stringify(session)); sessionValid = true;
    const client = await open();
    await expect(client.adminFetch("list-leads")).rejects.toThrow("Du är fortfarande inloggad");
    expect(screen.getByText("Skyddat innehåll")).toBeInTheDocument();
    expect(localStorage.getItem(KEY)).toContain("am1:test");
  });
  it("still works while an older server function is live", async () => {
    withSession = false; await open(); login("ratt");
    await screen.findByText("Skyddat innehåll");
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
  it("asks for the personal account when the server closes the shared password", async () => {
    individualOnly = true; await open();
    expect(await screen.findByLabelText("E-post")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Logga in med administratörslösenord" })).toBeNull());
  });
});
