import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, ExternalLink, RefreshCw, Reply, Search, Undo2 } from "lucide-react";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import SupportMailbox from "./SupportMailbox";
import { adminFetch } from "@/lib/adminClient";
import { isSupportResponse, supportDate, type SupportCase, type SupportListResponse } from "@/lib/supportHub";
import "@/styles/support-hub.css";
import "@/styles/admin-base.css";

const post = (body: object, signal?: AbortSignal) => adminFetch("admin-support", { method: "POST", body: JSON.stringify(body), signal });
const TABS = [["", "Alla"], ["new", "Nya"], ["resolved", "Klara"]] as const;
export const replyLink = (mail: Pick<SupportCase, "title" | "body" | "requester_email" | "source_created_at">) => {
  const subject = /^(re|sv):/i.test(mail.title) ? mail.title : `Re: ${mail.title}`;
  // Mail apps cut long links, so the quote stays short.
  const quote = mail.body.slice(0, 900).split("\n").map(line => `> ${line}`).join("\n");
  return `mailto:${encodeURIComponent(mail.requester_email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`\n\n${supportDate(mail.source_created_at)} skrev ${mail.requester_email ?? "avsändaren"}:\n${quote}`)}`;
};

export default function Mail() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") === "new" || params.get("status") === "resolved" ? params.get("status")! : "";
  const openId = params.get("mejl") ?? "";
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<SupportListResponse | null>(null);
  const [mail, setMail] = useState<SupportCase | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const pane = useRef<HTMLElement>(null);
  const go = (patch: Record<string, string>) => setParams(previous => { const next = new URLSearchParams(previous); for (const [key, value] of Object.entries(patch)) if (value) next.set(key, value); else next.delete(key); return next; });
  const filters = { action: "list", kind: "email", limit: 50, ...(status ? { owner_status: status } : {}), ...(query ? { query } : {}) };
  const key = JSON.stringify(filters);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    post(JSON.parse(key), controller.signal).then(result => {
      if (!isSupportResponse(result)) throw new Error("Mejlen gav ett oväntat svar.");
      if (!controller.signal.aborted) setData(result);
    }).catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Mejlen kunde inte hämtas."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [key, tick]);

  useEffect(() => {
    setMail(null);
    if (!openId) return;
    const controller = new AbortController();
    post({ action: "detail", id: openId }, controller.signal).then(result => {
      if (result.case?.id !== openId) throw new Error("Mejlet finns inte.");
      if (!controller.signal.aborted) { setMail(result.case); pane.current?.focus(); }
    }).catch(cause => { if (!controller.signal.aborted) toast.error(cause instanceof Error ? cause.message : "Mejlet kunde inte öppnas."); });
    return () => controller.abort();
  }, [openId]);

  const more = async () => {
    setBusy(true);
    try {
      const result = await post({ ...filters, cursor: data!.next_cursor });
      if (!isSupportResponse(result)) throw new Error("Mejlen gav ett oväntat svar.");
      setData(previous => previous && { ...result, cases: [...previous.cases, ...result.cases.filter((row: SupportCase) => !previous.cases.some(item => item.id === row.id))] });
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Kunde inte hämta fler."); }
    finally { setBusy(false); }
  };
  const mark = async (owner_status: "new" | "resolved") => {
    if (!mail) return;
    setBusy(true);
    try {
      const result = await post({ action: "update", id: mail.id, expected_version: mail.version, patch: { owner_status } });
      if (result.case?.id !== mail.id) throw new Error("Servern bekräftade inte ändringen.");
      toast.success(owner_status === "resolved" ? "Klart" : "Tillbaka bland nya");
      setMail(result.case); setTick(value => value + 1);
      if (owner_status === "resolved") go({ mejl: "" });
    } catch (cause) { toast.error(cause instanceof Error ? cause.message : "Kunde inte spara."); }
    finally { setBusy(false); }
  };
  const connected = data?.sources.some(source => source.source_key.endsWith("info@auroramedia.se:inbox"));
  const connection = <SupportMailbox onSynced={() => setTick(value => value + 1)} />;

  return <AdminShell title="Mejl" kicker="info@auroramedia.se"><div className="ab">
    {error && <div className="ab-warn" role="alert">{error} <button className="ab-btn" onClick={() => setTick(value => value + 1)}>Försök igen</button></div>}
    {data && !connected && <div className="sh-hub">{connection}</div>}
    {connected && <>
      <div className={`ab-mail-tools ${openId ? "ab-mail-hide" : ""}`}>
        <div className="ab-actions" role="group" aria-label="Visa">{TABS.map(([value, label]) => <button key={value} className={`ab-btn ${status === value ? "ab-btn-main" : ""}`} aria-pressed={status === value} onClick={() => go({ status: value, mejl: "" })}>{label}</button>)}<button className="ab-btn" aria-label="Uppdatera" disabled={loading} onClick={() => setTick(value => value + 1)}><RefreshCw size={16} className={loading ? "animate-spin" : ""} /></button></div>
        <form className="ab-mail-search" onSubmit={event => { event.preventDefault(); setQuery(search.trim()); }}><input type="search" aria-label="Sök i mejlen" placeholder="Sök avsändare eller ord" maxLength={200} value={search} onChange={event => { setSearch(event.target.value); if (!event.target.value) setQuery(""); }} /><button className="ab-btn" aria-label="Sök"><Search size={17} /></button></form>
      </div>
      <div className="ab-mail">
        <ul className={`ab-mail-list ${openId ? "ab-mail-hide" : ""}`} aria-label="Inkorg">
          {data!.cases.map(row => <li key={row.id}><button aria-current={row.id === openId || undefined} className={row.owner_status === "new" ? "ab-mail-new" : ""} onClick={() => go({ mejl: row.id })}><span><strong>{row.requester_name || row.requester_email || "Okänd avsändare"}</strong><small>{supportDate(row.source_created_at)}</small></span><b>{row.title}</b><span className="ab-muted">{row.body.replace(/\s+/g, " ").slice(0, 110)}</span></button></li>)}
          {!data!.cases.length && <li className="ab-card">{loading ? "Hämtar mejl…" : query ? "Inget mejl matchar sökningen." : status ? "Inga mejl här." : "Inga mejl är hämtade än. Första hämtningen tar några minuter."}</li>}
          {data!.next_cursor && <li><button className="ab-btn" disabled={busy} onClick={() => void more()}>Visa fler</button></li>}
        </ul>
        {openId && <article className="ab-card ab-mail-pane" ref={pane} tabIndex={-1} aria-label="Mejl">
          <button className="ab-btn ab-mail-back" onClick={() => go({ mejl: "" })}><ArrowLeft size={16} />Inkorgen</button>
          {!mail ? <p role="status">Öppnar mejlet…</p> : <>
            <h2>{mail.title}</h2><p><strong>{mail.requester_name || "Okänd avsändare"}</strong>{mail.requester_email && <span className="ab-muted"> {mail.requester_email}</span>}<span className="ab-muted" style={{ display: "block" }}>{supportDate(mail.source_created_at)}</span></p>
            <div className="ab-mail-body">{mail.body}</div>
            <div className="ab-actions">{mail.requester_email && <a className="ab-btn ab-btn-main" href={replyLink(mail)}><Reply size={16} />Svara i din mejlapp</a>}{mail.owner_status === "resolved" ? <button className="ab-btn" disabled={busy} onClick={() => void mark("new")}><Undo2 size={16} />Inte klar</button> : <button className="ab-btn" disabled={busy} onClick={() => void mark("resolved")}><Check size={16} />Klar</button>}<a className="ab-btn" href="https://webmail.auroramedia.se/" target="_blank" rel="noopener noreferrer">Webbmejlen <ExternalLink size={15} /></a></div>
          </>}
        </article>}
      </div>
      <p className="ab-muted">Nya mejl hämtas var femte minut. Bilagor öppnar du i webbmejlen. Inget ändras i din riktiga inkorg.</p>
      <details className="sh-hub"><summary style={{ cursor: "pointer", minHeight: 44 }}>Inställningar för mejlen</summary>{connection}</details>
    </>}
    {!data && loading && <p className="ab-card" role="status">Hämtar mejl…</p>}
  </div></AdminShell>;
}
