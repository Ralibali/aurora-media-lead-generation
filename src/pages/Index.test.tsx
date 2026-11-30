import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { describe, expect, it, vi } from "vitest";
import { organizationSchema, organizationSchemaEn } from "@/lib/seoHelpers";
import Index from "./Index";
const { open } = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("@/components/ContactModal", () => ({ useContactModal: () => ({ open }) }));
vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
describe("homepage business journey", () => {
  it("uses email and city as public contact details in the footer and both company profiles", () => {
    render(<MemoryRouter><HelmetProvider><Index /></HelmetProvider></MemoryRouter>);
    const footer = screen.getByRole("contentinfo");
    expect(footer.querySelector('a[href="mailto:info@auroramedia.se"]')).toBeInTheDocument();
    expect(footer.querySelector('a[href^="tel:" i]')).toBeNull();
    expect(footer).not.toHaveTextContent(/postadress|besöksadress|\b\d{3}\s\d{2}\b|\+46\s*\d|\b0\d{1,3}[-\s]\d{2}/i);
    for (const profile of [organizationSchema, organizationSchemaEn]) {
      expect(profile.location).toEqual({ "@type": "City", name: "Linköping" });
      expect(profile).not.toHaveProperty("address");
      expect(profile).not.toHaveProperty("telephone");
    }
  });

  it("links its real case to the documented Stayboost workflow and carries the chosen need into contact", () => {
    render(<MemoryRouter><HelmetProvider><Index /></HelmetProvider></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Från bokning till gästupplevelse/ })).toHaveAttribute("href", "/arbete/bergs-slussar-stayboost");
    fireEvent.click(screen.getByRole("button", { name: "Kundkontakt" }));
    expect(screen.getByRole("heading", { name: "Ge kunden ett tydligt nästa steg." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Det här vill vi lösa" }));
    expect(open).toHaveBeenCalledWith({ internalNote: "Kundportal, bokning och AI-assistent" });
  });
});
