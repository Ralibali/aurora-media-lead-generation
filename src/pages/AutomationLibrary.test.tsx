import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContactModalProvider } from "@/components/ContactModal";
import { trackEvent } from "@/lib/analytics";
import examples from "@/data/automationExamples.json";
import AutomationLibrary from "./AutomationLibrary";

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const show = (path = "") => {
  render(<HelmetProvider><MemoryRouter initialEntries={["/ai-bibliotek" + path]}>
    <ContactModalProvider><Routes>
      <Route path="/ai-bibliotek/:slug?" element={<AutomationLibrary />} />
    </Routes></ContactModalProvider>
  </MemoryRouter></HelmetProvider>);
  return within(screen.getByRole("main"));
};

describe("AI-biblioteket", () => {
  it("har unika, konkreta exempel med egna beslutsgränser och giltiga sökvägar", () => {
    expect(examples.length).toBeGreaterThanOrEqual(30);
    expect(new Set(examples.map(row => row.sector)).size).toBeGreaterThanOrEqual(6);
    for (const key of ["slug", "title", "prompt", "summary", "output"] as const) {
      expect(new Set(examples.map(row => row[key])).size).toBe(examples.length);
    }
    for (const row of examples) {
      expect(row.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(row.steps).toHaveLength(3);
      for (const value of [...row.steps, row.metric, row.stop, row.input, row.output, row.prompt]) {
        expect(value.trim().length).toBeGreaterThan(10);
      }
    }
  });

  it("filtrerar på både bransch och text och kan återställa en tom sökning", () => {
    const main = show();
    const search = main.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "OFAKTURERADE" } });
    expect(main.getByRole("link", { name: /Hitta ofakturerade körningar/ })).toHaveAttribute("href", "/ai-bibliotek/ofakturerade-korningar");
    fireEvent.click(main.getByRole("button", { name: "Boende" }));
    expect(main.queryByRole("link", { name: /Hitta ofakturerade körningar/ })).toBeNull();
    fireEvent.change(search, { target: { value: "xyz987xyz" } });
    fireEvent.click(main.getByRole("button", { name: "Visa alla exempel" }));
    expect(search).toHaveValue("");
    expect(main.getAllByRole("listitem")).toHaveLength(examples.length);
  });

  it("visar bara exempeldata, kontrollerar kalkylen och skiljer offert från köp", async () => {
    const main = show("/ofakturerade-korningar");
    fireEvent.click(main.getByRole("button", { name: "Visa resultat" }));
    expect(main.getByText(examples[0].output)).toBeInTheDocument();
    const input = (label: string, value: string) => fireEvent.change(main.getByLabelText(label), { target: { value } });
    input("Antal per månad", "30");
    input("Sparade minuter per gång", "10");
    input("Timkostnad i kronor", "500");
    expect(main.getByRole("status")).toHaveTextContent(/5 tim.*2\s?500 kr/);
    const url = new URL(main.getByRole("link", { name: /Jämför.*Updro/ }).getAttribute("href")!);
    expect(url.origin + url.pathname).toBe("https://updro.se/publicera");
    expect(url.searchParams.get("kategori")).toBe("AI-utveckling");
    expect(url.searchParams.get("beskrivning")).toContain(examples[0].title);
    expect(url.search).not.toContain("500");
    for (const n of ["-1", "", "1.5", "999999999"]) {
      input("Antal per månad", n);
      expect(main.getByRole("status")).not.toHaveTextContent(/kr/);
    }
    input("Antal per månad", "0");
    expect(main.getByRole("status")).toHaveTextContent(/0 tim.*0 kr/);
    fireEvent.click(main.getByRole("button", { name: "Be om offert" }));
    const dialog = await screen.findByRole("dialog", { name: "Starta ett projekt" });
    expect(dialog.querySelector("textarea")?.value).toContain(examples[0].title);
    expect(vi.mocked(trackEvent).mock.calls.some(([event]) => event === "lead_conversion")).toBe(false);
  });

  it("visar en felsida för en okänd automation", () => {
    const main = show("/okand");
    expect(main.getByText(/404/)).toBeInTheDocument();
    expect(main.queryByRole("button", { name: "Be om offert" })).toBeNull();
  });
});
