import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BaseLead } from "@/lib/adminBase";
import { PACKAGES } from "@/data/offers";
import Sales from "./Sales";

const admin = vi.hoisted(() => ({
  leads: [] as BaseLead[],
  fetch: vi.fn(),
}));
vi.mock("@/lib/useAdminBase", () => ({ useAdminBase: () => ({ leads: admin.leads, sales: null, errors: {}, loading: false }) }));
vi.mock("@/lib/adminClient", () => ({ adminFetch: admin.fetch }));
vi.mock("./AdminShell", () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/admin/Pipeline", () => ({ default: () => null }));

const fixture = (name: string, source: string, email: string): BaseLead => ({
  id: "shared-id", source, name, company: null, email, status: "ny",
  created_at: "2026-12-01T10:00:00Z", followup_at: null,
});
const first = fixture("Testkund Ett", "contact", "first@fixture.invalid");
const second = fixture("Exempelkund Två", "ai-map", "second@fixture.invalid");
const secondUnique = { ...second, id: "second-id" };
const introduction = "Utkast för projekt Alfa";
const customPrice = 8765;
const show = () => <MemoryRouter><Sales /></MemoryRouter>;
const select = (name: string) => {
  const option = screen.getByRole<HTMLOptionElement>("option", { name });
  fireEvent.change(screen.getByLabelText("Till vem?"), { target: { value: option.value } });
};
const intro = () => screen.getByLabelText("Egen inledning");
const price = () => screen.getByLabelText("Pris i kronor, exkl. moms");
const offer = () => screen.getByLabelText<HTMLTextAreaElement>("Texten till kunden");
const email = () => screen.getByRole("link", { name: "Öppna i mejlen" }).getAttribute("href");
const customize = () => {
  fireEvent.change(intro(), { target: { value: introduction } });
  fireEvent.change(price(), { target: { value: customPrice } });
};
const expectReset = () => {
  expect(intro()).toHaveValue("");
  expect(price()).toHaveValue(PACKAGES[0].priceFrom);
  expect(offer().value).not.toContain(introduction);
};

beforeEach(() => { admin.leads = [first, secondUnique]; });
afterEach(() => { cleanup(); expect(admin.fetch).not.toHaveBeenCalled(); admin.fetch.mockClear(); });

describe("offertens mottagare", () => {
  it("rensar egen inledning, specialpris och ändrad text vid varje byte mellan kunder", () => {
    render(show());
    select(first.name);
    customize();
    expect(offer().value).toContain(introduction);
    expect(price()).toHaveValue(customPrice);
    fireEvent.change(offer(), { target: { value: "Ersatt offerttext till Alfa" } });
    select(secondUnique.name);
    expectReset();
    expect(offer().value).toContain("Hej Exempelkund!");
    expect(email()).toMatch(/^mailto:second%40fixture\.invalid\?/);
    expect(decodeURIComponent(email() ?? "")).not.toContain("Alfa");
    select(first.name);
    expectReset();
    expect(offer().value).toContain("Hej Testkund!");
  });

  it("skiljer mottagare från olika källor även om deras id är lika", () => {
    admin.leads = [first, second];
    render(show());
    select(first.name);
    customize();
    select(second.name);
    expectReset();
    expect(email()).toMatch(/^mailto:second%40fixture\.invalid\?/);
  });

  it("rensar kundanpassningar när en manuell mottagares namn byts", () => {
    render(show());
    const name = screen.getByLabelText("Kundens namn");
    fireEvent.change(name, { target: { value: "Testnamn Alfa" } });
    customize();
    fireEvent.change(name, { target: { value: "Exempelnamn Beta" } });
    expectReset();
    expect(offer().value).toContain("Hej Exempelnamn!");
  });

  it("kräver ett aktivt mottagarval om den valda kunden försvinner ur listan", () => {
    const view = render(show());
    select(first.name);
    customize();
    admin.leads = [secondUnique];
    view.rerender(show());
    expect(screen.queryByRole("button", { name: "Kopiera" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Öppna i mejlen" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Texten till kunden")).not.toBeInTheDocument();
    select("Någon annan");
    expectReset();
    expect(screen.getByLabelText("Kundens namn")).toHaveValue("");
  });

  it.each([
    ["e-postadress", { email: "updated@fixture.invalid" }],
    ["namn", { name: "Uppdaterad testkund" }],
  ])("spärrar gammal offert när kontaktfältet %s ändras på samma mottagare", (_field, updatedFields) => {
    const updated = { ...first, ...updatedFields };
    const view = render(show());
    select(first.name);
    customize();
    fireEvent.change(offer(), { target: { value: "Ersatt offerttext till Alfa" } });

    admin.leads = [updated, secondUnique];
    view.rerender(show());
    expect(screen.queryByRole("button", { name: "Kopiera" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Öppna i mejlen" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Texten till kunden")).not.toBeInTheDocument();

    select(updated.name);
    expectReset();
    expect(email()?.startsWith(`mailto:${encodeURIComponent(updated.email)}?`)).toBe(true);
    expect(offer().value).not.toContain("Alfa");
  });

  it("behåller spärren om en ändrad mottagare sedan återfår samma adress", () => {
    const view = render(show());
    select(first.name);
    customize();

    admin.leads = [{ ...first, email: "updated@fixture.invalid" }, secondUnique];
    view.rerender(show());
    admin.leads = [first, secondUnique];
    view.rerender(show());
    expect(screen.queryByRole("link", { name: "Öppna i mejlen" })).not.toBeInTheDocument();

    select(first.name);
    expectReset();
  });

  it.each([
    ["saknas", [secondUnique]],
    ["har ändrad adress och status Kund", [{ ...first, email: "updated@fixture.invalid", status: "kund" }, secondUnique]],
    ["har status Förlorad", [{ ...first, status: "forlorad" }, secondUnique]],
  ] as const)("kräver omval när en mottagare först %s och sedan återkommer", (_state, updatedLeads) => {
    const view = render(show());
    select(first.name);
    customize();
    fireEvent.change(offer(), { target: { value: "Ersatt offerttext till Alfa" } });

    admin.leads = [...updatedLeads];
    view.rerender(show());
    expect(screen.queryByRole("link", { name: "Öppna i mejlen" })).not.toBeInTheDocument();

    admin.leads = [first, secondUnique];
    view.rerender(show());
    expect(screen.queryByRole("button", { name: "Kopiera" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Öppna i mejlen" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Texten till kunden")).not.toBeInTheDocument();

    select(first.name);
    expectReset();
    expect(offer().value).not.toContain("Alfa");
    expect(email()).toMatch(/^mailto:first%40fixture\.invalid\?/);
  });

  it("behåller offertens inledning och pris när enbart kundens status ändras", () => {
    const view = render(show());
    select(first.name);
    customize();

    admin.leads = [{ ...first, status: "mote_bokat" }, secondUnique];
    view.rerender(show());
    expect(intro()).toHaveValue(introduction);
    expect(price()).toHaveValue(customPrice);
    expect(offer().value).toContain(introduction);
    expect(email()).toMatch(/^mailto:first%40fixture\.invalid\?/);
  });
});
