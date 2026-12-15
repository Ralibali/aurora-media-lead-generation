import { describe, expect, it } from "vitest";
import {
  changePurchaseEntry, emptyPurchaseCart, newPurchaseEntry, parsePurchaseQuantity,
  purchaseCsv, purchaseCsvCell, purchaseGroups, purchaseItem, supplierProductUrl,
  type PurchaseCart, type PurchaseItem, type PurchaseSource,
} from "./purchasingCart";

const product = { sku: "TEST-1", name: "Provvara", variant: "Standard", supplier: "Provleverantör", mode: "stock", draftRef: "draft-1" };
function source(): PurchaseSource {
  return { external_id: "draft-1", metadata: {
    channel: "hons", supplier: "Provleverantör", platform: "Faire", brand: "Provmärke", supplier_sku: "SUP-1",
    internal_source_url: "https://www.faire.com/sv/product/p_fixture", status: "pending_source_check",
    wholesale_snapshot: { currency: "EUR", price_basis: "Publikt exkl. moms", displayed_price: 10.25,
      brand_order_minimum: 100, sales_units_per_case_if_known: 6, observed_on: "2026-12-15" },
  } };
}
const item = () => purchaseItem(product, source(), "hons");
function selected(items: PurchaseItem[], quantity = "12", confirmed = true): PurchaseCart {
  const cart = emptyPurchaseCart();
  for (const value of items) cart.entries[value.sku] = {
    ...newPurchaseEntry(value, quantity), priceUnit: "unit", taxBasis: value.sourceTax,
    priceConfirmed: confirmed, packConfirmed: confirmed,
  };
  return cart;
}
function confirmMinimum(items: PurchaseItem[], cart: PurchaseCart, taxBasis: "net" | "gross" = "net") {
  for (const group of purchaseGroups(items, cart)) {
    cart.minimums[group.key] = { source: group.minimumSource, taxBasis, confirmed: true };
  }
  return purchaseGroups(items, cart);
}

describe("purchase quantities and source evidence", () => {
  it.each(["", "0", "-1", "1.5", "1e2", " 2", "02", "100000", "Infinity", "=1+1"])("does not coerce invalid quantity %s", (quantity) => {
    expect(parsePurchaseQuantity(quantity)).toBeNull();
  });
  it("keeps units explicit and accepts bounded whole quantities", () => {
    expect(parsePurchaseQuantity("1")).toBe(1);
    expect(parsePurchaseQuantity("99999")).toBe(99999);
  });
  it("does not infer currency, tax or valid monetary precision from incomplete source data", () => {
    const raw = source();
    delete raw.metadata.wholesale_snapshot.currency;
    raw.metadata.wholesale_snapshot.price_basis = "Kanske exkl. moms, fråga leverantören";
    raw.metadata.wholesale_snapshot.displayed_price = 12.345;
    const value = purchaseItem(product, raw, "hons");
    expect(value).toMatchObject({ currency: null, sourceTax: "unknown", priceMinor: null });
    expect(purchaseGroups([value], selected([value]))[0].lines[0].amountMinor).toBeNull();
  });
  it("rejects unrelated and cross-channel source records", () => {
    const raw = source();
    raw.metadata.channel = "odling";
    expect(purchaseItem(product, raw, "hons")).toMatchObject({ sourceId: "", currency: null, url: "", caseUnits: null });
    raw.metadata.channel = "hons";
    raw.external_id = "other";
    expect(purchaseItem(product, raw, "hons").priceMinor).toBeNull();
  });
  it("keeps manually created articles selectable when they have no linked supplier source", () => {
    const value = purchaseItem({ ...product, draftRef: undefined }, undefined, "hons");
    expect(value).toMatchObject({ sku: "TEST-1", supplier: "Provleverantör", sourceId: "", currency: null });
    expect(purchaseGroups([value], selected([value]))[0].lines[0].amountMinor).toBeNull();
  });
  it.each(["https://www.faire.com.invalid/sv/product/p_fixture", "javascript:alert(1)", "https://user@www.faire.com/sv/product/p_fixture"])("does not export an unapproved supplier URL: %s", (url) => {
    const raw = source(); raw.metadata.internal_source_url = url;
    expect(supplierProductUrl(raw)).toBe("");
  });
  it("suggests full cases only after an operator checks the known variant and pack", () => {
    const value = item();
    const cart = selected([value], "7", false);
    let line = purchaseGroups([value], cart)[0].lines[0];
    expect(line.suggestedQuantity).toBeNull();
    expect(line.amountMinor).toBeNull();
    cart.entries[value.sku].packConfirmed = true;
    line = purchaseGroups([value], cart)[0].lines[0];
    expect(line.suggestedQuantity).toBe(12);
    expect(line.quantity).toBe(7); // A suggestion never changes the chosen amount.
    expect(line.amountMinor).toBeNull();
  });
  it.each([null, 0, -2, 1.5, 100000])("does not round to an unknown or invalid pack size %s", (pack) => {
    const raw = source(); raw.metadata.wholesale_snapshot.sales_units_per_case_if_known = pack;
    const value = purchaseItem(product, raw, "hons");
    expect(purchaseGroups([value], selected([value], "7"))[0].lines[0].suggestedQuantity).toBeNull();
  });
  it("counts prices per case without charging the case price for every sales unit", () => {
    const value = item(); const cart = selected([value], "12");
    cart.entries[value.sku].priceUnit = "case";
    expect(purchaseGroups([value], cart)[0].lines[0].amountMinor).toBe(2050);
    cart.entries[value.sku].quantity = "7";
    expect(purchaseGroups([value], cart)[0].lines[0].amountMinor).toBeNull();
    cart.entries[value.sku].quantity = "12";
    cart.entries[value.sku].packConfirmed = false;
    expect(purchaseGroups([value], cart)[0].lines[0].amountMinor).toBeNull();
  });
  it("requires price verification and never contradicts an explicit source tax basis", () => {
    const value = item(); const cart = selected([value]);
    expect(purchaseGroups([value], cart)[0].lines[0].amountMinor).toBe(12300);
    cart.entries[value.sku].taxBasis = "gross";
    expect(purchaseGroups([value], cart)[0].lines[0].amountMinor).toBeNull();
    cart.entries[value.sku].taxBasis = "net";
    cart.entries[value.sku].priceConfirmed = false;
    expect(purchaseGroups([value], cart)[0].lines[0].amountMinor).toBeNull();
  });
  it("clears price verification when the operator changes the price unit", () => {
    const value = item(); const entry = selected([value]).entries[value.sku];
    expect(changePurchaseEntry(value, entry, { priceUnit: "case" }).priceConfirmed).toBe(false);
    expect(changePurchaseEntry(value, entry, { quantity: "18" }).priceConfirmed).toBe(true);
  });
  it("invalidates evidence when catalogue or supplier data changes and preserves the chosen quantity", () => {
    const value = item(); const cart = selected([value], "7");
    const changed = { ...value, priceMinor: 1200 };
    const line = purchaseGroups([changed], cart)[0].lines[0];
    expect(line).toMatchObject({ changed: true, quantity: 7, amountMinor: null, suggestedQuantity: null });
    expect(line.entry.priceConfirmed).toBe(false);
    expect(line.issues.join(" ")).toContain("Underlaget har ändrats");
  });
  it("retains a missing selected article as an error instead of silently omitting it from export", () => {
    const cart = selected([item()]); const groups = purchaseGroups([], cart);
    expect(groups[0].lines[0]).toMatchObject({ available: false, amountMinor: null });
    expect(() => purchaseCsv("hons", groups)).toThrow("aktuella artiklar");
  });
});

describe("supplier, brand, currency and minimum-order grouping", () => {
  it("keeps suppliers, platforms, brands and currencies in separate groups", () => {
    const base = item();
    const items = [base,
      { ...base, sku: "DKK", currency: "DKK" as const },
      { ...base, sku: "SEK", currency: "SEK" as const },
      { ...base, sku: "UNKNOWN", currency: null },
      { ...base, sku: "BRAND", brand: "Annat märke" },
      { ...base, sku: "VENDOR", supplier: "Annan leverantör" },
      { ...base, sku: "PLATFORM", platform: "Ankorstore" },
    ];
    expect(purchaseGroups(items, selected(items))).toHaveLength(7);
  });
  it("compares a checked minimum against complete amounts with the same tax basis", () => {
    const value = item(); const cart = selected([value], "6");
    expect(purchaseGroups([value], cart)[0].minimumStatus).toBe("unknown");
    expect(confirmMinimum([value], cart)[0]).toMatchObject({ minimumStatus: "below", remainingMinor: 3850 });
    cart.entries[value.sku].quantity = "12";
    expect(purchaseGroups([value], cart)[0]).toMatchObject({ minimumStatus: "met", remainingMinor: 0 });
  });
  it("does not convert a net amount to match a gross minimum", () => {
    const value = item(); const cart = selected([value]);
    expect(confirmMinimum([value], cart, "gross")[0]).toMatchObject({ minimumStatus: "unknown", remainingMinor: null });
  });
  it("shows mixed net and gross amounts separately and never claims the minimum is met", () => {
    const net = item(); const gross = { ...net, sku: "GROSS", sourceTax: "gross" as const, priceBasis: "Publikt inkl. moms" };
    const items = [net, gross];
    const group = confirmMinimum(items, selected(items))[0];
    expect(group.amounts).toEqual([
      { taxBasis: "net", amountMinor: 12300, count: 1 },
      { taxBasis: "gross", amountMinor: 12300, count: 1 },
    ]);
    expect(group.minimumStatus).toBe("unknown");
  });
  it("keeps a partial known subtotal distinct from the unknown total", () => {
    const known = item(); const unknown = { ...known, sku: "UNKNOWN", priceMinor: null };
    const items = [known, unknown];
    const group = confirmMinimum(items, selected(items))[0];
    expect(group.amounts).toEqual([{ taxBasis: "net", amountMinor: 12300, count: 1 }]);
    expect(group.lines).toHaveLength(2);
    expect(group.minimumStatus).toBe("unknown");
  });
  it("does not choose between conflicting minimums or compare an unknown brand", () => {
    const first = item(); const second = { ...first, sku: "SECOND", minimumMinor: 15000 };
    expect(confirmMinimum([first, second], selected([first, second]))[0]).toMatchObject({ minimumMinor: null, minimumStatus: "unknown" });
    const noBrand = { ...first, brand: "" };
    expect(confirmMinimum([noBrand], selected([noBrand]))[0].minimumStatus).toBe("unknown");
  });
  it("requires new minimum verification after the underlying source changes", () => {
    const value = item(); const cart = selected([value]);
    expect(confirmMinimum([value], cart)[0].minimumStatus).toBe("met");
    const changed = { ...value, observedOn: "2026-12-16" };
    const group = purchaseGroups([changed], cart)[0];
    expect(group.review.confirmed).toBe(false);
    expect(group.minimumStatus).toBe("unknown");
  });
  it("does not overflow integer money calculations", () => {
    const value = { ...item(), priceMinor: Number.MAX_SAFE_INTEGER };
    expect(purchaseGroups([value], selected([value]))[0].lines[0].amountMinor).toBeNull();
  });
});

describe("purchase CSV", () => {
  it.each(["=1+1", "+SUM(A1:A2)", "-2+3", "@SUM(A1:A2)", " \t=HYPERLINK(1)", "\u200B=1+1", "\uFEFF@SUM(1)", "\r=1+1"])("keeps formula text inert: %s", (value) => {
    expect(purchaseCsvCell(value)).toBe('"\'' + value.replace(/"/g, '""') + '"');
  });
  it("quotes delimiters and embedded lines without changing ordinary article numbers", () => {
    expect(purchaseCsvCell('Vara; "stor"\nrad 2')).toBe('"Vara; ""stor""\nrad 2"');
    expect(purchaseCsvCell("SUP-123")).toBe('"SUP-123"');
  });
  it("exports only selected quantities with explicit unknowns, source links and checks", () => {
    const value = item(); const cart = selected([value], "7", false);
    const csv = purchaseCsv("hons", purchaseGroups([value], cart));
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"TEST-1";"SUP-1";"Provvara";"Standard";"7"');
    expect(csv).toContain('"EUR"');
    expect(csv).toContain('"Okänt"');
    expect(csv).toContain('"https://www.faire.com/sv/product/p_fixture"');
    expect(csv).toContain("Ingen beställning är lagd");
    expect(csv).not.toContain('"71,75"'); // Unverified price is not a calculated line total.
    expect(cart.entries[value.sku].quantity).toBe("7");
  });
  it("does not export an empty cart or an invalid quantity", () => {
    expect(() => purchaseCsv("hons", [])).toThrow();
    const value = item(); const cart = selected([value], "0");
    expect(() => purchaseCsv("hons", purchaseGroups([value], cart))).toThrow();
  });
});
