export type PurchaseCurrency = "SEK" | "EUR" | "DKK";
export type PurchaseTax = "net" | "gross" | "unknown";
export type PurchaseUnit = "unit" | "case" | "unknown";

export interface PurchaseProduct {
  sku: string; name: string; variant: string; supplier: string; mode: string; draftRef?: string;
}
export interface PurchaseSource {
  external_id: string;
  metadata: {
    channel?: string; supplier: string; platform: string; brand?: string | null;
    supplier_sku?: string; internal_source_url: string | null; status: string;
    possible_cross_listing?: unknown; procurement_priority?: number;
    wholesale_snapshot: {
      currency?: string; price_basis?: string; displayed_price: number | null;
      brand_order_minimum: number | null; sales_units_per_case_if_known: number | null;
      observed_on: string;
    };
  };
}
export interface PurchaseItem {
  sku: string; name: string; variant: string; supplier: string; platform: string;
  brand: string; supplierSku: string; sourceId: string; url: string;
  currency: PurchaseCurrency | null; priceMinor: number | null; priceBasis: string;
  sourceTax: PurchaseTax; caseUnits: number | null; minimumMinor: number | null;
  observedOn: string; notes: string[];
}
export interface PurchaseEntry {
  item: PurchaseItem;
  quantity: string;
  priceUnit: PurchaseUnit;
  taxBasis: PurchaseTax;
  priceConfirmed: boolean;
  packConfirmed: boolean;
}
export interface MinimumReview {
  source: string;
  taxBasis: PurchaseTax;
  confirmed: boolean;
}
export interface PurchaseCart {
  entries: Record<string, PurchaseEntry>;
  minimums: Record<string, MinimumReview>;
}
export interface PurchaseLine {
  item: PurchaseItem; entry: PurchaseEntry; available: boolean; changed: boolean;
  quantity: number | null; suggestedQuantity: number | null;
  amountMinor: number | null; taxBasis: PurchaseTax; issues: string[];
}
export interface PurchaseGroup {
  key: string; supplier: string; platform: string; brand: string;
  currency: PurchaseCurrency | null; lines: PurchaseLine[];
  amounts: { taxBasis: "net" | "gross"; amountMinor: number | null; count: number }[];
  minimumMinor: number | null; minimumSource: string; review: MinimumReview;
  minimumStatus: "unknown" | "met" | "below";
  remainingMinor: number | null; minimumMessage: string;
}

const positiveInteger = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0 && (value as number) <= 99_999;
const safeAmount = (value: number) => Number.isSafeInteger(value) && value >= 0;
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
function minorUnits(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const minor = Math.round(value * 100);
  // Do not silently round a price whose source has more than two decimals.
  return safeAmount(minor) && minor / 100 === value ? minor : null;
}

export function supplierProductUrl(source?: PurchaseSource): string {
  const url = source?.metadata.internal_source_url;
  if (!url) return "";
  const platform = source.metadata.platform;
  if (platform === "America A/S" && /^https:\/\/america-thisted\.dk\/shop\/\d+-[a-z0-9-]+\/\d+-[a-z0-9-]+\/$/.test(url)) return url;
  if (platform === "HEKA" && /^https:\/\/www\.heka-brutgeraete\.de\/en\/products\/[a-z0-9-]+\?variant=\d+$/.test(url)) return url;
  if (platform === "Faire" && /^https:\/\/www\.faire\.com\/sv\/product\/p_[a-zA-Z0-9_-]+$/.test(url)) return url;
  if (platform === "Ankorstore" && /^https:\/\/www\.ankorstore\.com\/brand\/[a-zA-Z0-9_%-]+\/[a-zA-Z0-9_%-]+-\d+$/.test(url)) return url;
  return "";
}

function sourceTax(basis: string): PurchaseTax {
  // Only unambiguous source labels are recognised. Other prose stays unknown.
  const label = basis.trim().toLocaleLowerCase("sv-SE").replace(/\s+/g, " ");
  if (/^(publikt |listpris |grossistpris )?(exkl\.?|exklusive) moms$/.test(label)) return "net";
  if (/^(publikt |listpris |grossistpris )?(inkl\.?|inklusive) moms$/.test(label)) return "gross";
  return "unknown";
}

export function purchaseItem(product: PurchaseProduct, source: PurchaseSource | undefined, channel: string): PurchaseItem {
  const matched = source && source.external_id === product.draftRef
    && (!source.metadata.channel || source.metadata.channel === channel) ? source : undefined;
  const metadata = matched?.metadata;
  const snapshot = metadata?.wholesale_snapshot;
  const currency = snapshot && ["SEK", "EUR", "DKK"].includes(snapshot.currency ?? "")
    ? snapshot.currency as PurchaseCurrency : null;
  const basis = text(snapshot?.price_basis);
  const notes: string[] = [];
  if (!matched) notes.push("Kopplat grossistunderlag saknas för den här butiken.");
  if (metadata?.status === "research") notes.push("Leverantörens villkor behöver utredas.");
  if (metadata?.possible_cross_listing) notes.push("Möjlig dubblett: kontrollera variant och säljenhet.");
  if (metadata?.procurement_priority === 4) notes.push("Avvakta: leverantörens tillgänglighet behöver kontrolleras.");
  return {
    sku: product.sku, name: product.name, variant: product.variant,
    supplier: text(metadata?.supplier) || text(product.supplier), platform: text(metadata?.platform),
    brand: text(metadata?.brand), supplierSku: text(metadata?.supplier_sku),
    sourceId: matched?.external_id ?? "", url: supplierProductUrl(matched), currency,
    priceMinor: minorUnits(snapshot?.displayed_price), priceBasis: basis, sourceTax: sourceTax(basis),
    caseUnits: positiveInteger(snapshot?.sales_units_per_case_if_known) ? snapshot.sales_units_per_case_if_known : null,
    minimumMinor: minorUnits(snapshot?.brand_order_minimum), observedOn: text(snapshot?.observed_on), notes,
  };
}

const signature = (item: PurchaseItem) => JSON.stringify(item);
export const emptyPurchaseCart = (): PurchaseCart => ({ entries: {}, minimums: {} });
export function newPurchaseEntry(item: PurchaseItem, quantity = "1"): PurchaseEntry {
  return { item, quantity, priceUnit: "unknown", taxBasis: item.sourceTax, priceConfirmed: false, packConfirmed: false };
}
export function currentPurchaseEntry(item: PurchaseItem, entry: PurchaseEntry): PurchaseEntry {
  return signature(item) === signature(entry.item) ? entry : newPurchaseEntry(item, entry.quantity);
}
export function changePurchaseEntry(item: PurchaseItem, entry: PurchaseEntry, patch: Partial<Omit<PurchaseEntry, "item">>): PurchaseEntry {
  const current = currentPurchaseEntry(item, entry);
  const changedBasis = (patch.priceUnit !== undefined && patch.priceUnit !== current.priceUnit)
    || (patch.taxBasis !== undefined && patch.taxBasis !== current.taxBasis);
  return { ...current, ...patch, priceConfirmed: changedBasis ? false : patch.priceConfirmed ?? current.priceConfirmed, item };
}

export const purchaseTaxLabel = (basis: PurchaseTax) => basis === "net" ? "exkl. moms" : basis === "gross" ? "inkl. moms" : "Momsgrund okänd";
export const purchaseMoney = (minor: number, currency: PurchaseCurrency) =>
  new Intl.NumberFormat("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(minor / 100) + " " + currency;
export const parsePurchaseQuantity = (value: string): number | null =>
  /^[1-9]\d{0,4}$/.test(value) ? Number(value) : null;

function purchaseLine(item: PurchaseItem | undefined, stored: PurchaseEntry): PurchaseLine {
  const available = !!item;
  const changed = available && signature(item) !== signature(stored.item);
  const current = item ?? stored.item;
  const entry = available ? currentPurchaseEntry(current, stored) : newPurchaseEntry(current, stored.quantity);
  const quantity = parsePurchaseQuantity(entry.quantity);
  const issues = [...current.notes];
  if (!available) issues.push("Artikeln finns inte längre i inköpslistan. Ta bort raden och kontrollera sortimentet.");
  if (changed) issues.push("Underlaget har ändrats. Kontrollera uppgifterna på nytt.");
  if (quantity === null) issues.push("Ange ett helt antal mellan 1 och 99 999.");
  if (!current.currency) issues.push("Valuta saknas eller stöds inte. Ingen omräkning görs.");
  if (current.priceMinor === null) issues.push("Ett giltigt listpris saknas.");
  if (!current.url) issues.push("Verifierad direktlänk saknas.");
  if (!current.caseUnits) issues.push("Kollistorlek okänd. Inget kolliförslag kan räknas ut.");
  else if (!entry.packConfirmed) issues.push("Kontrollera variant och antal säljenheter per kolli för ett kolliförslag.");
  if (entry.priceUnit === "unknown") issues.push("Kontrollera om listpriset gäller en säljenhet eller ett kolli.");
  if (entry.taxBasis === "unknown") issues.push("Listprisets momsgrund behöver kontrolleras.");
  const contradictsSource = current.sourceTax !== "unknown" && entry.taxBasis !== current.sourceTax;
  if (contradictsSource) issues.push("Vald momsgrund stämmer inte med listprisets underlag.");
  if (!entry.priceConfirmed) issues.push("Listpriset är inte kontrollerat för den här varianten.");
  const suggested = available && entry.packConfirmed && current.caseUnits && quantity
    ? Math.ceil(quantity / current.caseUnits) * current.caseUnits : null;
  const suggestedQuantity = suggested && positiveInteger(suggested) ? suggested : null;
  let amountMinor: number | null = null;
  if (available && quantity !== null && current.currency && current.priceMinor !== null
    && entry.priceConfirmed && entry.taxBasis !== "unknown" && !contradictsSource) {
    if (entry.priceUnit === "unit") amountMinor = current.priceMinor * quantity;
    if (entry.priceUnit === "case") {
      if (current.caseUnits && entry.packConfirmed && quantity % current.caseUnits === 0) {
        amountMinor = current.priceMinor * (quantity / current.caseUnits);
      } else issues.push("Kollipris kräver kontrollerat kolli och ett antal som motsvarar hela kollin.");
    }
  }
  if (amountMinor !== null && !safeAmount(amountMinor)) {
    amountMinor = null; issues.push("Beloppet är för stort för en säker beräkning.");
  }
  return { item: current, entry, available, changed, quantity, suggestedQuantity, amountMinor, taxBasis: entry.taxBasis, issues };
}

export function purchaseGroups(items: PurchaseItem[], cart: PurchaseCart): PurchaseGroup[] {
  const bySku = new Map(items.map((item) => [item.sku, item]));
  const grouped = new Map<string, PurchaseLine[]>();
  for (const [sku, entry] of Object.entries(cart.entries)) {
    const line = purchaseLine(bySku.get(sku), entry);
    const item = line.item;
    // Unknown suppliers never become one supplier by sharing an empty label.
    const key = JSON.stringify([item.supplier || "?" + sku, item.platform, item.brand, item.currency]);
    grouped.set(key, [...(grouped.get(key) ?? []), line]);
  }
  return [...grouped].map(([key, lines]): PurchaseGroup => {
    const first = lines[0].item;
    const amounts = (["net", "gross"] as const).map((taxBasis) => {
      const known = lines.filter((line) => line.taxBasis === taxBasis && line.amountMinor !== null);
      const sum = known.reduce((total, line) => total + line.amountMinor!, 0);
      return { taxBasis, amountMinor: known.length && safeAmount(sum) ? sum : null, count: known.length };
    }).filter((amount) => amount.count > 0);
    const values = [...new Set(lines.map((line) => line.item.minimumMinor).filter((value) => value !== null))];
    const minimumMinor = values.length === 1 ? values[0] : null;
    const minimumSource = JSON.stringify([key, lines.map((line) => signature(line.item)).sort()]);
    const stored = cart.minimums[key];
    const review = stored?.source === minimumSource ? stored : { source: minimumSource, taxBasis: "unknown" as const, confirmed: false };
    let minimumMessage = "Minimiordern behöver kontrolleras mot leverantörens aktuella villkor.";
    let minimumStatus: PurchaseGroup["minimumStatus"] = "unknown";
    let remainingMinor: number | null = null;
    if (!first.brand || !first.supplier) minimumMessage = "Leverantör och varumärke måste vara kända för att jämföra minimiorder.";
    else if (!first.currency) minimumMessage = "Minimiorderns valuta är okänd.";
    else if (values.length > 1) minimumMessage = "Underlaget anger olika minimiorder för samma grupp. Begär besked från leverantören.";
    else if (minimumMinor === null) minimumMessage = "Känd minimiorder saknas i underlaget.";
    else if (!review.confirmed || review.taxBasis === "unknown") minimumMessage = "Kontrollera minimiorderns momsgrund och att den gäller hela den här gruppen.";
    else if (lines.some((line) => line.amountMinor === null)) minimumMessage = "Alla radbelopp måste vara kända innan minimiordern kan jämföras.";
    else if (lines.some((line) => line.taxBasis !== review.taxBasis)) minimumMessage = "Listpriser och minimiorder har olika momsgrund. Beloppen kan inte jämföras.";
    else {
      const sum = lines.reduce((total, line) => total + line.amountMinor!, 0);
      if (!safeAmount(sum)) minimumMessage = "Beloppet är för stort för en säker jämförelse.";
      else {
        remainingMinor = Math.max(0, minimumMinor - sum);
        minimumStatus = remainingMinor === 0 ? "met" : "below";
        minimumMessage = remainingMinor === 0 ? "Det kontrollerade varubeloppet når minimiordern."
          : purchaseMoney(remainingMinor, first.currency) + " kvar till minimiorder.";
      }
    }
    return { key, supplier: first.supplier, platform: first.platform, brand: first.brand,
      currency: first.currency, lines, amounts, minimumMinor, minimumSource, review,
      minimumStatus, remainingMinor, minimumMessage };
  }).sort((a, b) => a.supplier.localeCompare(b.supplier, "sv") || a.brand.localeCompare(b.brand, "sv")
    || (a.currency ?? "").localeCompare(b.currency ?? ""));
}

export function purchaseCsvCell(value: string | number): string {
  const original = String(value);
  // Quoting handles delimiters. A leading apostrophe also stops spreadsheet
  // formulas after whitespace, control characters or invisible format marks.
  const guarded = /^[\s\p{Cc}\p{Cf}]*[=+@-]/u.test(original) || /^[\t\r\n]/.test(original)
    ? "'" + original : original;
  return '"' + guarded.replace(/"/g, '""') + '"';
}
const decimal = (minor: number | null) => minor === null ? "Okänt" : (minor / 100).toFixed(2).replace(".", ",");
export function purchaseCsv(channel: string, groups: PurchaseGroup[]): string {
  const lines = groups.flatMap((group) => group.lines);
  if (!lines.length || lines.some((line) => line.quantity === null || !line.available)) {
    throw new Error("Välj aktuella artiklar och giltiga antal innan du hämtar inköpsunderlaget.");
  }
  const rows: (string | number)[][] = [[
    "Butik", "Leverantör", "Plattform", "Varumärke", "Valuta", "Vårt artikelnummer", "Leverantörens artikelnummer",
    "Vara", "Variant", "Valt antal säljenheter", "Säljenheter per kolli", "Kolli kontrollerat", "Föreslaget antal hela kollin",
    "Listpris", "Prisgrund enligt källa", "Kontrollerad prisenhet", "Kontrollerad momsgrund", "Listpris kontrollerat",
    "Kontrollerat radbelopp före frakt", "Minimiorder enligt källa", "Minimiorderns kontrollerade momsgrund",
    "Jämförelse med minimiorder", "Källdatum", "Direktlänk", "Att kontrollera",
  ]];
  for (const group of groups) for (const line of group.lines) {
    const { item, entry } = line;
    rows.push([
      channel, item.supplier || "Okänd", item.platform || "Okänd", item.brand || "Okänt", item.currency ?? "Okänd",
      item.sku, item.supplierSku || "Okänt", item.name, item.variant, line.quantity!, item.caseUnits ?? "Okänt",
      entry.packConfirmed ? "Ja" : "Nej", line.suggestedQuantity === null || !item.caseUnits ? "Okänt" : line.suggestedQuantity / item.caseUnits,
      decimal(item.priceMinor), item.priceBasis || "Okänd", entry.priceConfirmed ? entry.priceUnit === "unit" ? "Per säljenhet" : entry.priceUnit === "case" ? "Per kolli" : "Okänd" : "Okänd",
      entry.priceConfirmed ? purchaseTaxLabel(entry.taxBasis) : "Okänd", entry.priceConfirmed ? "Ja" : "Nej",
      decimal(line.amountMinor), decimal(item.minimumMinor), group.review.confirmed ? purchaseTaxLabel(group.review.taxBasis) : "Okänd",
      group.minimumMessage, item.observedOn || "Okänt", item.url || "Saknas",
      [...line.issues, "Frakt, tillgänglighet och leverantörsvillkor behöver bekräftas. Ingen beställning är lagd."].join(" "),
    ]);
  }
  return "\uFEFF" + rows.map((row) => row.map(purchaseCsvCell).join(";")).join("\r\n");
}
