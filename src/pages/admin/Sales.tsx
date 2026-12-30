import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, ExternalLink, Mail } from "lucide-react";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import { adminFetch } from "@/lib/adminClient";
import { daysLabel, daysSince, isOwnLead, kronor, LEAD_STEPS, offerText, type BaseLead, type Offer, type SalesSummary } from "@/lib/adminBase";
import { useAdminBase } from "@/lib/useAdminBase";
import { PACKAGES } from "@/data/offers";
import { AURORA_PRODUCTS } from "@/data/products";
import { aiPackages } from "../../../supabase/functions/_shared/aiPackages";
import "@/styles/admin-base.css";

const OFFERS: Offer[] = [
  ...PACKAGES.map(item => ({ id: item.slug, name: item.name, price: item.priceFrom, monthly: false, from: true, scope: `${item.desc}\n${item.features.map(feature => `- ${feature}`).join("\n")}\nBeräknad tid: ${item.time.toLowerCase()}.` })),
  ...aiPackages.map(item => ({ id: item.id, name: item.name, price: item.price, monthly: item.monthly, from: false, scope: item.setup ? `${item.scope}\nUppstart: ${item.setup} kr exkl. moms, en gång.` : item.scope })),
];
const price = (offer: Offer) => `${offer.from ? "från " : ""}${new Intl.NumberFormat("sv-SE").format(offer.price)} kr${offer.monthly ? "/mån" : ""}`;

function Money({ sales, error, loading }: { sales: SalesSummary | null; error?: string; loading: boolean }) {
  if (!sales) return <section className="ab-card"><h2>Försäljning</h2><p className="ab-muted" style={{ marginTop: 8 }}>{loading ? "Hämtar från Stripe…" : `Siffrorna från Stripe visas när kopplingen är igång. ${error ?? ""}`}</p><a className="ab-btn" style={{ marginTop: 12 }} href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">Öppna Stripe <ExternalLink size={15} /></a></section>;
  const top = Math.max(...sales.months.map(row => row.net), 1), year = sales.months.reduce((sum, row) => sum + row.net, 0);
  const groups = new Map<string, number>();
  for (const month of sales.months) for (const [name, value] of Object.entries(month.groups)) groups.set(name, (groups.get(name) ?? 0) + (value ?? 0));
  const label = (month: string) => new Intl.DateTimeFormat("sv-SE", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`)).slice(0, 3);
  return <section className="ab-card" aria-labelledby="ab-money">
    <div className="ab-head"><h2 id="ab-money">Försäljning, 12 månader</h2><strong style={{ fontSize: 22 }}>{kronor(year)}</strong></div>
    <p className="ab-muted">Betalt via Stripe inkl. moms, efter återbetalningar och före Stripes avgifter. Fakturor som betalas på annat sätt ingår inte.</p>
    <div className="ab-bars" role="img" aria-label={sales.months.map(row => `${label(row.month)} ${kronor(row.net)}`).join(", ")}>{sales.months.map(row => <div className="ab-bar" key={row.month} title={`${row.month}: ${kronor(row.net)}`}><i style={{ height: `${Math.max(0, row.net) / top * 100}%` }} />{label(row.month)}</div>)}</div>
    <div className="ab-cols" style={{ marginTop: 18 }}>
      <div><h3>Varifrån</h3>{[...groups].sort((a, b) => b[1] - a[1]).map(([name, value]) => <div className="ab-row" key={name}><span>{name}</span><strong>{kronor(value)}</strong></div>)}</div>
      <div><h3>Abonnemang</h3><div className="ab-row"><span>{sales.subscriptions.active} aktiva</span><strong>{kronor(sales.subscriptions.mrr)}/mån</strong></div>{sales.subscriptions.products.map(row => <div className="ab-row" key={row.name + row.mrr}><span>{row.name} ({row.active})</span><span>{kronor(row.mrr)}/mån</span></div>)}{sales.subscriptions.ending > 0 && <p className="ab-muted">{sales.subscriptions.ending} avslutas när perioden är slut.</p>}</div>
      <div><h3>Senaste betalningarna</h3>{sales.recent.slice(0, 5).map((row, index) => <div className="ab-row" key={index}><span>{row.date}<span className="ab-muted" style={{ display: "block" }}>{row.group}</span></span><strong>{kronor(row.amount)}</strong></div>)}</div>
    </div>
    {(sales.failed30d > 0 || sales.truncated || sales.otherCurrencies > 0) && <p className="ab-warn" style={{ marginTop: 14 }}>{sales.failed30d > 0 && `${sales.failed30d} betalningar misslyckades de senaste 30 dagarna. `}{sales.truncated && "Alla betalningar rymdes inte, summan är för låg. "}{sales.otherCurrencies > 0 && `${sales.otherCurrencies} betalningar i annan valuta ingår inte.`}</p>}
  </section>;
}

export default function Sales() {
  const { leads, sales, errors, loading, reload, setLeads } = useAdminBase();
  const [offerId, setOfferId] = useState(OFFERS[0].id);
  const [leadId, setLeadId] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [custom, setCustom] = useState<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState("");
  const offer = OFFERS.find(item => item.id === offerId) ?? OFFERS[0];
  const real = useMemo(() => leads?.filter(lead => !isOwnLead(lead)) ?? [], [leads]);
  const lead = real.find(item => item.id === leadId);
  const amount = custom ?? offer.price;
  const text = draft ?? offerText(offer, { name, price: amount, note });
  const choose = (id: string) => { setOfferId(id); setCustom(null); setDraft(null); document.getElementById("offert")?.scrollIntoView({ behavior: "smooth" }); };
  const pickLead = (id: string) => { setLeadId(id); setName(real.find(item => item.id === id)?.name ?? ""); setDraft(null); };

  const move = async (item: BaseLead, status: string, followup?: string) => {
    setSaving(item.id);
    try {
      const result = await adminFetch("list-leads", { method: "POST", body: JSON.stringify({ action: "update", id: item.id, source: item.source, status, ...(followup ? { followup_at: followup } : {}) }) });
      if (result.ok !== true) throw new Error("Servern bekräftade inte ändringen.");
      setLeads(previous => previous?.map(row => row.id === item.id && row.source === item.source ? { ...row, ...result.lead } : row) ?? null);
      toast.success("Sparat");
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Kunde inte spara."); }
    finally { setSaving(""); }
  };
  const sent = () => { if (lead) void move(lead, "offert_skickad", new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)); };
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success("Kopierat"); } catch { toast.error("Kunde inte kopiera. Markera texten i rutan."); } };

  return <AdminShell title="Sälj" kicker="Kunder, offerter och intäkter"><div className="ab">
    <section aria-labelledby="ab-pipe"><div className="ab-head"><h2 id="ab-pipe">Dina kunder, steg för steg</h2><Link className="ab-btn" to="/admin/leads">Alla uppgifter</Link></div>
      {errors.leads ? <div className="ab-warn" role="alert">{errors.leads} <button className="ab-btn" onClick={reload}>Försök igen</button></div> : !leads ? <p className="ab-card">Hämtar förfrågningar…</p> : <>
        <div className="ab-steps" tabIndex={0} role="region" aria-label="Kundresan">{LEAD_STEPS.map(([status, label]) => { const rows = real.filter(item => item.status === status); return <div className="ab-step" key={status}><h3>{label} ({rows.length})</h3>{rows.slice(0, 8).map(item => <div className="ab-lead" key={`${item.source}:${item.id}`}><Link to={`/admin/leads?lead=${item.id}`}>{item.company || item.name}</Link><span className="ab-muted">Kom {daysSince(item.created_at) === 0 ? "i dag" : `för ${daysSince(item.created_at)} dagar sedan`}</span><select aria-label={`Steg för ${item.company || item.name}`} value={item.status} disabled={saving === item.id} onChange={event => void move(item, event.target.value)}>{LEAD_STEPS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></div>)}{rows.length > 8 && <Link to="/admin/leads" className="ab-muted">Visa {rows.length - 8} till</Link>}</div>; })}</div>
        {leads.length > real.length && <p className="ab-muted">Egna testanmälningar som inte visas: {leads.length - real.length}</p>}</>}
    </section>
    <section id="offert" className="ab-card" aria-labelledby="ab-offer"><h2 id="ab-offer">Skriv en offert</h2><p className="ab-muted" style={{ margin: "4px 0 16px" }}>Inget skickas härifrån. Du läser igenom och skickar själv.</p>
      <div className="ab-cols"><div style={{ display: "grid", gap: 14 }}>
        <label className="ab-field">Vad säljer du?<select value={offerId} onChange={event => { setOfferId(event.target.value); setCustom(null); setDraft(null); }}>{OFFERS.map(item => <option key={item.id} value={item.id}>{item.name}, {price(item)}</option>)}</select></label>
        <label className="ab-field">Till vem?<select value={leadId} onChange={event => pickLead(event.target.value)}><option value="">Någon annan</option>{real.filter(item => !["kund", "forlorad"].includes(item.status)).map(item => <option key={`${item.source}:${item.id}`} value={item.id}>{item.company ? `${item.company}, ${item.name}` : item.name}</option>)}</select></label>
        {!lead && <label className="ab-field">Kundens namn<input value={name} onChange={event => { setName(event.target.value); setDraft(null); }} /></label>}
        <label className="ab-field">Pris i kronor, exkl. moms<input type="number" min={0} inputMode="numeric" value={amount} onChange={event => { setCustom(Math.max(0, Number(event.target.value))); setDraft(null); }} /></label>
        <label className="ab-field">Egen inledning<textarea rows={3} value={note} placeholder="Tack för samtalet i dag…" onChange={event => { setNote(event.target.value); setDraft(null); }} /></label>
      </div><div style={{ display: "grid", gap: 12 }}>
        <label className="ab-field">Texten till kunden<textarea rows={17} value={text} onChange={event => setDraft(event.target.value)} /></label>
        <div className="ab-actions"><button className="ab-btn ab-btn-main" onClick={() => void copy()}><Copy size={16} />Kopiera</button><a className="ab-btn" href={`mailto:${lead ? encodeURIComponent(lead.email) : ""}?subject=${encodeURIComponent(`Offert: ${offer.name}`)}&body=${encodeURIComponent(text)}`}><Mail size={16} />Öppna i mejlen</a>{lead && lead.status !== "offert_skickad" && <button className="ab-btn" disabled={!!saving} onClick={sent}>Jag har skickat den</button>}</div>
        {lead && <p className="ab-muted">”Jag har skickat den” flyttar {lead.company || lead.name} till Offert skickad och påminner dig om fem dagar.</p>}
      </div></div>
    </section>
    <Money sales={sales} error={errors.sales} loading={loading} />
    <section aria-labelledby="ab-catalog"><div className="ab-head"><h2 id="ab-catalog">Allt du säljer</h2></div>
      <h3 style={{ marginBottom: 10 }}>Tjänster och paket</h3><div className="ab-offers">{OFFERS.map(item => <button className="ab-offer" key={item.id} aria-pressed={item.id === offerId} onClick={() => choose(item.id)}><strong>{item.name}</strong><span>{price(item)}</span><span className="ab-muted">Skriv offert</span></button>)}</div>
      <h3 style={{ margin: "22px 0 10px" }}>Egna produkter</h3><div className="ab-offers">{AURORA_PRODUCTS.map(item => <a className="ab-offer" key={item.name} href={item.href} target="_blank" rel="noopener noreferrer"><strong>{item.name}</strong><span className="ab-muted">{item.tagline}</span></a>)}<Link className="ab-offer" to="/admin/butiker"><strong>Butiker</strong><span className="ab-muted">Varor i Hönsgården, Odlingsdagboken och AgilityManager. Kräver personligt konto.</span></Link></div>
    </section>
  </div></AdminShell>;
}
