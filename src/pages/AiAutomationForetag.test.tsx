import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContactModalProvider } from "@/components/ContactModal";
import { trackEvent } from "@/lib/analytics";
import AiAutomationForetag from "./AiAutomationForetag";

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderGuide() {
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={["/ai-automation-foretag"]}>
        <ContactModalProvider><AiAutomationForetag /></ContactModalProvider>
      </MemoryRouter>
    </HelmetProvider>,
  );
  return within(screen.getByRole("main"));
}

describe("AI-automation för företag", () => {
  it("links from the Excel decision guide to both relevant examples", () => {
    const main = renderGuide();
    expect(main.getByRole("heading", { name: /ersätta Excel/, level: 2 })).toBeInTheDocument();
    expect(main.getByRole("link", { name: /Fortnox-integration för order/ })).toHaveAttribute("href", "/fortnox-integration");
    expect(main.getByRole("link", { name: /körorder i Aurora Transport/ })).toHaveAttribute("href", "/arbete/aurora-transport");
  });

  it.each(["AI Start", "Automation Sprint", "AI Growth System"])("keeps the selected %s visible in the enquiry", async (name) => {
    const main = renderGuide();
    fireEvent.click(main.getByRole("button", { name: "Välj upplägg för " + name }));
    const dialog = within(await screen.findByRole("dialog", { name: "Starta ett projekt" }));
    expect(dialog.getByText("Sida: /ai-automation-foretag · Upplägg: " + name)).toBeInTheDocument();
    expect(trackEvent).toHaveBeenCalledWith("kontakt_open", { paket: "AI-automation", has_context: true });
    expect(vi.mocked(trackEvent).mock.calls.some(([event]) => event === "lead_conversion")).toBe(false);
  });
});
