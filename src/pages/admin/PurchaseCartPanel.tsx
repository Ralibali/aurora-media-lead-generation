import { Fragment, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import {
  changePurchaseEntry, currentPurchaseEntry, emptyPurchaseCart, newPurchaseEntry,
  parsePurchaseQuantity, purchaseCsv, purchaseGroups, purchaseMoney, purchaseTaxLabel,
  type PurchaseCart, type PurchaseEntry, type PurchaseItem, type PurchaseTax, type PurchaseUnit,
} from "./purchasingCart";

interface CartProps { cart: PurchaseCart; onChange: (cart: PurchaseCart) => void; }
function replaceEntry(cart: PurchaseCart, item: PurchaseItem, patch: Partial<Omit<PurchaseEntry, "item">>): PurchaseCart {
  const entry = cart.entries[item.sku] ?? newPurchaseEntry(item);
  return { ...cart, entries: { ...cart.entries, [item.sku]: changePurchaseEntry(item, entry, patch) } };
}
function removeEntry(cart: PurchaseCart, sku: string): PurchaseCart {
  const entries = { ...cart.entries };
  delete entries[sku];
  return { ...cart, entries };
}

export function PurchaseChoice({ item, cart, onChange }: CartProps & { item: PurchaseItem }) {
  const selected = !!cart.entries[item.sku];
  return <input className="am-purchase-choice" type="checkbox" aria-label={"Välj " + item.sku + " · " + item.name}
    checked={selected} onChange={(event) => onChange(event.target.checked
      ? { ...cart, entries: { ...cart.entries, [item.sku]: newPurchaseEntry(item) } }
      : removeEntry(cart, item.sku))} />;
}

export function PurchaseQuantity({ item, cart, onChange, basket = false }: CartProps & { item: PurchaseItem; basket?: boolean }) {
  const entry = cart.entries[item.sku];
  if (!entry) return null;
  return <label className="am-purchase-quantity">
    {!basket && <span>Antal säljenheter</span>}
    <input type="number" min="1" max="99999" step="1" inputMode="numeric" value={entry.quantity}
      aria-label={(basket ? "Antal i korgen " : "Antal ") + item.sku}
      aria-invalid={parsePurchaseQuantity(entry.quantity) === null}
      onChange={(event) => onChange(replaceEntry(cart, item, { quantity: event.target.value }))} />
  </label>;
}

export default function PurchaseCartPanel({ items, cart, onChange, channel }: CartProps & { items: PurchaseItem[]; channel: string }) {
  const [notice, setNotice] = useState("");
  const groups = purchaseGroups(items, cart);
  const lines = groups.flatMap((group) => group.lines);
  const invalid = lines.some((line) => line.quantity === null || !line.available);
  const unknown = lines.filter((line) => line.amountMinor === null).length;
  function download() {
    try {
      const csv = purchaseCsv(channel, groups);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url; link.download = "inkopsunderlag-" + channel + ".csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setNotice("Inköpsunderlaget har hämtats. Ingen beställning har lagts.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Inköpsunderlaget kunde inte hämtas."); }
  }
  return <aside id="am-purchase-cart" className="am-purchase-card" aria-label="Inköpskorg" tabIndex={-1}>
    <header className="am-purchase-card-head">
      <h3>Inköpskorg</h3><span>{lines.length} valda</span>
      <button type="button" disabled={!lines.length} onClick={() => { onChange(emptyPurchaseCart()); setNotice("Korgen är rensad för den här butiken."); }}>
        <Trash2 size={14} aria-hidden="true" /> Rensa korgen
      </button>
    </header>
    <div className="am-purchase-toolbar"><small>Leverantör · varumärke · valuta. Olika momsgrunder hålls isär.</small></div>
    <div className="am-purchase-basket-body">
      {!lines.length && <p className="am-purchase-empty">Välj artiklar för att skapa ett inköpsunderlag.</p>}
      {groups.map((group) => <section key={group.key} className="am-purchase-group"
        aria-label={"Inköpsgrupp " + [group.supplier || "Okänd leverantör", group.brand || "Okänt varumärke", group.currency || "Okänd valuta"].join(" · ")}>
        <header className="am-purchase-group-head"><strong>{group.supplier || "Leverantör okänd"}</strong>
          <small>{[group.brand || "Varumärke okänt", group.currency || "Valuta okänd", group.platform].filter(Boolean).join(" · ")}</small>
        </header>
        <div className="am-purchase-minimum">
          <span>Minimiorder enligt underlag</span>
          <strong>{group.minimumMinor !== null && group.currency ? purchaseMoney(group.minimumMinor, group.currency) : "Behöver kontrolleras"}</strong>
          <span className={"am-purchase-flag" + (group.minimumStatus === "met" ? " am-purchase-ok" : "")}>{group.minimumMessage}</span>
        </div>
        <table className="am-purchase-table">
          <thead><tr><th scope="col">Artikel</th><th scope="col">Antal</th><th scope="col">Varubelopp</th></tr></thead>
          <tbody>{group.lines.map((line) => {
            const { item } = line;
            const entry = currentPurchaseEntry(item, cart.entries[item.sku]);
            const update = (patch: Partial<Omit<PurchaseEntry, "item">>) => onChange(replaceEntry(cart, item, patch));
            const canConfirmPrice = item.priceMinor !== null && !!item.currency && entry.priceUnit !== "unknown" && entry.taxBasis !== "unknown";
            return <Fragment key={item.sku}>
              <tr><td><strong>{item.name}</strong><small>{item.sku}{item.variant ? " · " + item.variant : ""}</small>
                <button className="am-purchase-remove" type="button" aria-label={"Ta bort " + item.sku}
                  onClick={() => onChange(removeEntry(cart, item.sku))}>Ta bort</button></td>
                <td>{line.available ? <PurchaseQuantity item={item} cart={cart} onChange={onChange} basket /> : entry.quantity}</td>
                <td>{line.amountMinor !== null && item.currency ? <><b>{purchaseMoney(line.amountMinor, item.currency)}</b><small>{purchaseTaxLabel(line.taxBasis)}</small></>
                  : <span className="am-purchase-flag">Behöver kontrolleras</span>}</td>
              </tr>
              <tr><td colSpan={3} className="am-purchase-detail-cell">
                {line.available && <details className="am-purchase-review">
                  <summary>Kontrollera pris och kolli · {item.sku}</summary>
                  <div className="am-purchase-review-body">
                    <small>Listpris {item.priceMinor !== null && item.currency ? purchaseMoney(item.priceMinor, item.currency) : "saknas med känd valuta"}
                      {item.priceBasis ? " · " + item.priceBasis : " · prisgrund okänd"}. Källdatum: {item.observedOn || "okänt"}.</small>
                    <label className="am-field">Listpriset gäller
                      <select aria-label={"Listpriset gäller " + item.sku} value={entry.priceUnit}
                        onChange={(event) => update({ priceUnit: event.target.value as PurchaseUnit })}>
                        <option value="unknown">Inte kontrollerat</option><option value="unit">En säljenhet</option><option value="case">Ett kolli</option>
                      </select>
                    </label>
                    {item.sourceTax === "unknown" ? <label className="am-field">Listprisets momsgrund
                      <select aria-label={"Listprisets momsgrund " + item.sku} value={entry.taxBasis}
                        onChange={(event) => update({ taxBasis: event.target.value as PurchaseTax })}>
                        <option value="unknown">Inte kontrollerad</option><option value="net">Exklusive moms</option><option value="gross">Inklusive moms</option>
                      </select>
                    </label> : <small>Momsgrund enligt underlaget: {purchaseTaxLabel(item.sourceTax)}.</small>}
                    <label className="am-purchase-check"><input type="checkbox" checked={entry.priceConfirmed} disabled={!canConfirmPrice}
                      aria-label={"Listpris kontrollerat " + item.sku} onChange={(event) => update({ priceConfirmed: event.target.checked })} />
                      Jag har kontrollerat listpris, valuta, prisenhet och momsgrund för den här varianten.
                    </label>
                    {item.caseUnits ? <label className="am-purchase-check"><input type="checkbox" checked={entry.packConfirmed}
                      aria-label={"Kolli kontrollerat " + item.sku} onChange={(event) => update({ packConfirmed: event.target.checked })} />
                      Jag har kontrollerat varianten och {item.caseUnits} säljenheter per kolli.
                    </label> : <small>Kollistorlek saknas. Ange önskat antal utan kolliförslag.</small>}
                    {line.suggestedQuantity !== null && line.suggestedQuantity !== line.quantity && <button type="button"
                      onClick={() => update({ quantity: String(line.suggestedQuantity) })}>
                      Använd {line.suggestedQuantity} säljenheter ({line.suggestedQuantity / item.caseUnits!} kollin)
                    </button>}
                    {!!line.issues.length && <ul className="am-purchase-checks">{line.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
                  </div>
                </details>}
                {!line.available && <p className="am-red">Artikeln finns inte längre i inköpslistan. Ta bort raden och kontrollera sortimentet.</p>}
                {line.quantity === null && <small className="am-red">Ange ett helt antal mellan 1 och 99 999.</small>}
                {line.changed && <small className="am-red">Underlaget har ändrats. Kontrollerna behöver göras på nytt.</small>}
              </td></tr>
            </Fragment>;
          })}</tbody>
        </table>
        <div className="am-purchase-group-foot">
          {!group.amounts.length && <span>Varubeloppet är ännu okänt.</span>}
          {group.amounts.map((amount) => <div key={amount.taxBasis}>
            <span>{amount.count === group.lines.length ? "Varubelopp" : `Känt belopp · ${amount.count} av ${group.lines.length} rader`} {purchaseTaxLabel(amount.taxBasis)}</span>
            <strong>{amount.amountMinor !== null && group.currency ? purchaseMoney(amount.amountMinor, group.currency) : "Kan inte beräknas säkert"}</strong>
          </div>)}
          <small>Frakt och övriga avgifter ingår inte.</small>
        </div>
        {group.minimumMinor !== null && group.currency && group.supplier && group.brand && <details className="am-purchase-review am-purchase-minimum-review">
          <summary>Kontrollera minimiordern</summary>
          <div className="am-purchase-review-body">
            <label className="am-field">Minimiorderns momsgrund
              <select aria-label={"Minimiorderns momsgrund " + group.brand + " " + group.currency}
                value={group.review.taxBasis} onChange={(event) => onChange({ ...cart, minimums: { ...cart.minimums,
                  [group.key]: { source: group.minimumSource, taxBasis: event.target.value as PurchaseTax, confirmed: false },
                } })}>
                <option value="unknown">Inte kontrollerad</option><option value="net">Exklusive moms</option><option value="gross">Inklusive moms</option>
              </select>
            </label>
            <label className="am-purchase-check"><input type="checkbox" checked={group.review.confirmed} disabled={group.review.taxBasis === "unknown"}
              aria-label={"Minimiorder kontrollerad " + group.brand + " " + group.currency}
              onChange={(event) => onChange({ ...cart, minimums: { ...cart.minimums,
                [group.key]: { ...group.review, source: group.minimumSource, confirmed: event.target.checked },
              } })} />
              {group.review.taxBasis === "unknown" ? <>Välj momsgrund innan du bekräftar minimiordern för {group.brand}.</>
                : <>Jag har kontrollerat att {purchaseMoney(group.minimumMinor, group.currency)} {purchaseTaxLabel(group.review.taxBasis)} gäller
                  för alla valda varor från {group.brand} hos {group.supplier}.</>}
            </label>
          </div>
        </details>}
      </section>)}
    </div>
    <footer className="am-purchase-basket-footer">
      <small>{invalid ? "Kontrollera artiklar och antal före export." : unknown ? `${unknown} radbelopp är okända och markeras i filen.` : lines.length ? `${groups.length} grupper · underlag för manuell beställning` : "Inga valda artiklar."}</small>
      <button type="button" className="am-save" disabled={!lines.length || invalid} onClick={download}><Download size={15} aria-hidden="true" /> Exportera CSV</button>
      <small>Korgen finns bara under det här sidbesöket. Hämta filen innan du laddar om eller lämnar admin.</small>
      <div role="status" aria-live="polite">{notice}</div>
    </footer>
  </aside>;
}
