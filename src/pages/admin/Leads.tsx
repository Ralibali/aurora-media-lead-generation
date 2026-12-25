import { AiPackagePanel } from "./AiPackagePanel";
import { LeadReviewPanel } from "./LeadReviewPanel";
import { createSerialTaskQueue } from "@/lib/serialTaskQueue";
import { LEAD_NOTES_MAX } from "../../../supabase/functions/_shared/leadValidation";
import { useSearchParams } from "react-router-dom";
import AdminShell, { adminFetch } from "./AdminShell";
import { csvCell, needsFollowup, pipelineSummary } from "@/lib/leadPipeline";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  Lock,
  RefreshCw,
  Search,
  X,
  Download,
  Trash2,
  Mail,
  Phone,
  Copy,
  Send,
  ChevronDown,
  AlertCircle,
} from "lucide-react";
import { setSEOMeta } from "@/lib/seoHelpers";
import { getFunctionUrl } from "@/lib/functionUrl";
import { toast } from "sonner";
import "@/styles/verkstad.css";

const FUNCTION_URL = "list-leads";
const RESEND_URL = "resend-ai-map-email";
const NOTES_MAX = LEAD_NOTES_MAX;

function useIsMobile(bp = 720) {
  const [m, setM] = useState(() => (typeof window !== "undefined" ? window.innerWidth < bp : false));
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${bp - 1}px)`);
    const h = (e: MediaQueryListEvent | MediaQueryList) => setM((e as MediaQueryList).matches);
    h(mq);
    mq.addEventListener("change", h as (e: MediaQueryListEvent) => void);
    return () => mq.removeEventListener("change", h as (e: MediaQueryListEvent) => void);
  }, [bp]);
  return m;
}

const isValidEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

type Source = "karta" | "kontakt" | "genomlysning";
type Status = "ny" | "kontaktad" | "mote_bokat" | "offert_skickad" | "kund" | "forlorad";

type Lead = {
  id: string;
  source: Source;
  created_at: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  industry: string | null;
  employee_count: string | null;
  pain_areas: string[] | null;
  message: string | null;
  status: Status;
  notes: string | null;
  followup_at: string | null;
  total_score?: number;
  total_potential?: string;
  process_count?: number;
  drip?: {
    unsubscribed_at: string | null;
    unsubscribed_reason: string | null;
    last_step: string | null;
    next_step: string | null;
    steps_sent: number;
  } | null;
  paket?: string;
  platform?: string | null;
  lead_label?: string | null;
  internal_note?: string | null;
};

type Stats = {
  total: number;
  new_this_week: number;
  unhandled: number;
  meetings_booked: number;
  karta_to_booking_pct: number;
};

type Process = {
  id: string;
  process_name: string;
  weekly_time: string;
  score: number;
  potential: string;
  recommended_solution: string;
};

const STATUS_LABEL: Record<Status, string> = {
  ny: "Ny",
  kontaktad: "Kontaktad",
  mote_bokat: "Möte bokat",
  offert_skickad: "Offert skickad",
  kund: "Kund",
  forlorad: "Förlorad",
};

const SOURCE_LABEL: Record<Source, string> = {
  karta: "KARTA",
  kontakt: "KONTAKT",
  genomlysning: "GENOMLYSNING",
};

const SOURCE_STYLE: Record<Source, { bg: string; color: string }> = {
  karta: { bg: "var(--gran-soft)", color: "var(--gran)" },
  kontakt: { bg: "#EBE9E3", color: "#4A5058" },
  genomlysning: { bg: "rgba(232,80,10,.10)", color: "var(--varsel-hover)" },
};

const svDate = (iso: string) =>
  new Date(iso).toLocaleDateString("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" });

const todayIso = () => new Date().toISOString().slice(0, 10);

const csvEscape = csvCell;

const Leads = () => {
  const [searchParams] = useSearchParams();
  const [queueFilter, setQueueFilter] = useState(searchParams.get("view") || "all");
  const isMobile = useIsMobile();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | Source>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("all");
  const [sort, setSort] = useState<"created_at" | "score" | "followup_at">("created_at");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [datePreset, setDatePreset] = useState<"all" | "today" | "7d" | "30d" | "custom">("all");
  const dateRangeInvalid = !!(dateFrom && dateTo && dateFrom > dateTo);


  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ processes: Process[] } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const detailRequest = useRef(0);
  const enqueueUpdate = useRef(createSerialTaskQueue());


  useEffect(() => {
    setSEOMeta({
      title: "Leads · Aurora Media",
      description: "Intern översikt av kontaktförfrågningar.",
      noindex: true,
    });
  }, []);

  const call = (options: RequestInit & { path?: string } = {}) => {
    const { path, ...init } = options;
    return adminFetch(path ?? FUNCTION_URL, init);
  };

  const fetchLeads = async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await call({ method: "POST", body: JSON.stringify({ action: "list" }) });
      if (!Array.isArray(json.leads)) throw new Error("Ogiltigt svar från servern.");
      setLeads(json.leads);
      setStats(json.stats ?? null);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Kunde inte hämta förfrågningar.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    void fetchLeads();
    // Authentication is handled before mounting by AdminAccess.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDetail = async (lead: Lead) => {
    const request = ++detailRequest.current;
    setDetailLoading(false);
    setOpenId(lead.id);
    setDetail(null);
    if (lead.source !== "karta") return;
    setDetailLoading(true);
    try {
      const json = await call({
        method: "POST",
        body: JSON.stringify({ action: "detail", source: "karta", id: lead.id }),
      });
      if (request === detailRequest.current) setDetail({ processes: json.processes ?? [] });
    } catch (e) {
      if (request === detailRequest.current) toast.error(e instanceof Error ? e.message : "Kunde inte hämta detaljer");
    } finally {
      if (request === detailRequest.current) setDetailLoading(false);
    }
  };

  const patchLead = async (
    lead: Lead,
    patch: { status?: Status; notes?: string | null; followup_at?: string | null }
  ) => {
    try {
      await enqueueUpdate.current(`${lead.source}:${lead.id}`, async () => {
        const json = await call({
          method: "POST",
          body: JSON.stringify({ action: "update", id: lead.id, source: lead.source, ...patch }),
        });
        if (json.ok !== true || json.lead?.id !== lead.id) throw new Error("Servern bekräftade inte ändringen.");
        setLeads((prev) => prev.map((item) => item.id === lead.id && item.source === lead.source ? { ...item, ...json.lead } : item));
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Kunde inte spara");
      throw error;
    }
  };

  const deleteLead = async (lead: Lead) => {
    if (!confirm("Raderar permanent inkl. processer och mejlsekvens. Fortsätta?")) return;
    try {
      await call({
        method: "POST",
        body: JSON.stringify({ action: "delete", id: lead.id, source: lead.source }),
      });
      toast.success("Raderat");
      setOpenId(null);
      setLeads((prev) => prev.filter((l) => l.id !== lead.id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte radera");
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fromTs = dateFrom ? new Date(dateFrom + "T00:00:00").getTime() : null;
    const toTs = dateTo ? new Date(dateTo + "T23:59:59.999").getTime() : null;
    let list = leads.filter((l) => {
      if (queueFilter === "new" && l.status !== "ny") return false;
      if (queueFilter === "followup" && !needsFollowup(l)) return false;
      if (queueFilter === "offers" && l.status !== "offert_skickad") return false;
      if (queueFilter === "customers" && l.status !== "kund") return false;
      if (sourceFilter !== "all" && l.source !== sourceFilter) return false;
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (fromTs != null || toTs != null) {
        const t = new Date(l.created_at).getTime();
        if (fromTs != null && t < fromTs) return false;
        if (toTs != null && t > toTs) return false;
      }
      if (q) {
        const hay = `${l.name ?? ""} ${l.company ?? ""} ${l.email ?? ""} ${l.phone ?? ""} ${l.notes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sort === "score") return (b.total_score ?? -1) - (a.total_score ?? -1);
      if (sort === "followup_at") {
        const av = a.followup_at ? new Date(a.followup_at).getTime() : Infinity;
        const bv = b.followup_at ? new Date(b.followup_at).getTime() : Infinity;
        return av - bv;
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return list;
  }, [leads, query, sourceFilter, statusFilter, sort, dateFrom, dateTo, queueFilter]);

  const applyDatePreset = (preset: "all" | "today" | "7d" | "30d") => {
    setDatePreset(preset);
    const today = new Date();
    const to = today.toISOString().slice(0, 10);
    if (preset === "all") { setDateFrom(""); setDateTo(""); return; }
    if (preset === "today") { setDateFrom(to); setDateTo(to); return; }
    const days = preset === "7d" ? 6 : 29;
    const from = new Date(today.getTime() - days * 86400000).toISOString().slice(0, 10);
    setDateFrom(from);
    setDateTo(to);
  };

  const clearFilters = () => {
    setQueueFilter("all"); setQuery(""); setSourceFilter("all"); setStatusFilter("all");
    setDateFrom(""); setDateTo(""); setDatePreset("all");
  };

  const activeFilterCount =
    (queueFilter !== "all" ? 1 : 0) + (query ? 1 : 0) + (sourceFilter !== "all" ? 1 : 0) + (statusFilter !== "all" ? 1 : 0) + (dateFrom || dateTo ? 1 : 0);

  useEffect(() => {
    const leadId = searchParams.get("lead");
    const lead = leads.find(l => l.id === leadId);
    if (lead && !openId) void openDetail(lead);
    // Open a requested lead once after data arrives, not again when the drawer closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads.length, searchParams]);
  const pipeline = pipelineSummary(leads);
  const openLead = leads.find((l) => l.id === openId) ?? null;



  const exportCsv = () => {
    const header = [
      "datum",
      "namn",
      "företag",
      "mejl",
      "telefon",
      "källa",
      "status",
      "potential",
      "anteckningar",
    ];
    const rows = filtered.map((l) =>
      [
        svDate(l.created_at),
        l.name,
        l.company ?? "",
        l.email,
        l.phone ?? "",
        SOURCE_LABEL[l.source],
        STATUS_LABEL[l.status] ?? l.status,
        l.total_potential ?? "",
        l.notes ?? "",
      ]
        .map(csvEscape)
        .join(";")
    );
    const blob = new Blob(["\uFEFF" + [header.join(";"), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };


  return (
    <AdminShell title="Leads" kicker="Försäljning & uppföljning">
      <div>
        <div>
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
            <div>
              <p className="vk-mono">Admin · leadhantering</p>
              <p style={{ marginTop: 8, fontSize: 16 }}>Svara, boka nästa steg och följ upp i tid.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="vk-btn vk-btn-ghost" onClick={exportCsv}>
                <Download size={14} /> Exportera CSV
              </button>
              <button className="vk-btn vk-btn-ghost" onClick={() => fetchLeads()} disabled={loading}>
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Uppdatera
              </button>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 22 }} aria-label="Snabbfilter för leads">{[["all", "Alla"], ["new", `Obesvarade (${pipeline.unhandled})`], ["followup", `Följ upp idag (${pipeline.followups})`], ["offers", `Offerter (${pipeline.offers})`], ["customers", "Kunder"]].map(([value, label]) => <button key={value} className={`vk-btn ${queueFilter === value ? "vk-btn-primary" : "vk-btn-ghost"}`} aria-pressed={queueFilter === value} onClick={() => setQueueFilter(value)} style={{ fontSize: 12, padding: "9px 14px" }}><span>{label}</span></button>)}</div>
          {/* Stats */}
          {stats && (
            <div
              style={{
                marginTop: 28,
                display: "grid",
                gap: 14,
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              }}
            >
              {[
                { label: "Nya senaste 7 dagarna", val: leads.filter(lead => new Date(lead.created_at).getTime() >= Date.now() - 7 * 86400000).length },
                { label: "Obehandlade", val: pipeline.unhandled },
                { label: "Möten bokade", val: pipeline.meetings },
                { label: "Kunder", val: pipeline.customers },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{
                    background: "#fff",
                    border: "1px solid var(--linje)",
                    borderRadius: 12,
                    padding: "18px 20px",
                  }}
                >
                  <p className="vk-mono" style={{ color: "var(--granbark-mut)" }}>{s.label}</p>
                  <p
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 32,
                      fontWeight: 700,
                      color: "var(--granbark)",
                      margin: "6px 0 0",
                      letterSpacing: "-0.01em",
                    }}
                  >
                    {s.val}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Toolbar */}
          <div
            style={{
              marginTop: 28,
              display: "grid",
              gap: 12,
              gridTemplateColumns: "1fr",
            }}
          >
            <div
              style={{
                display: "grid",
                gap: 10,
                gridTemplateColumns: isMobile ? "1fr" : "minmax(260px, 2fr) repeat(3, minmax(140px, 1fr))",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: "#fff",
                  border: "1px solid var(--linje)",
                  borderRadius: 10,
                  padding: "8px 12px",
                  minWidth: 0,
                }}
              >
                <Search size={15} color="var(--granbark-mut)" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Sök namn, företag eller mejl"
                  aria-label="Sök leads"
                  style={{
                    border: 0,
                    outline: 0,
                    background: "transparent",
                    width: "100%",
                    minWidth: 0,
                    fontFamily: "var(--font-sans)",
                    fontSize: 16,
                    color: "var(--granbark)",
                  }}
                />
                {query && (
                  <button onClick={() => setQuery("")} aria-label="Rensa" style={{ border: 0, background: "transparent", cursor: "pointer" }}>
                    <X size={14} color="var(--granbark-mut)" />
                  </button>
                )}
              </div>

              <Select
                value={sourceFilter}
                onChange={(v) => setSourceFilter(v as typeof sourceFilter)}
                options={[
                  { value: "all", label: "Alla källor" },
                  { value: "karta", label: "AI-karta" },
                  { value: "kontakt", label: "Kontakt" },
                  { value: "genomlysning", label: "Genomlysning" },
                ]}
              />
              <Select
                value={statusFilter}
                onChange={(v) => setStatusFilter(v as typeof statusFilter)}
                options={[
                  { value: "all", label: "Alla statusar" },
                  ...(Object.keys(STATUS_LABEL) as Status[]).map((s) => ({ value: s, label: STATUS_LABEL[s] })),
                ]}
              />
              <Select
                value={sort}
                onChange={(v) => setSort(v as typeof sort)}
                options={[
                  { value: "created_at", label: "Sortera: Datum" },
                  { value: "score", label: "Sortera: Score" },
                  { value: "followup_at", label: "Sortera: Följ upp" },
                ]}
              />
            </div>


            {/* Date range + presets */}
            <div style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {([
                    { key: "all", label: "Alla" },
                    { key: "today", label: "Idag" },
                    { key: "7d", label: "7 dagar" },
                    { key: "30d", label: "30 dagar" },
                  ] as const).map((p) => {
                    const active = datePreset === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => applyDatePreset(p.key)}
                        style={{
                          padding: "8px 14px",
                          borderRadius: 999,
                          border: `1px solid ${active ? "var(--gran)" : "var(--linje)"}`,
                          background: active ? "var(--gran)" : "#fff",
                          color: active ? "#fff" : "var(--granbark)",
                          fontSize: 13,
                          fontFamily: "var(--font-mono)",
                          cursor: "pointer",
                          minHeight: 36,
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
                <div
                  style={{
                    display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap",
                    background: "#fff",
                    border: `1px solid ${dateRangeInvalid ? "var(--varsel)" : "var(--linje)"}`,
                    borderRadius: 10, padding: "8px 10px",
                    width: isMobile ? "100%" : "auto",
                  }}
                >
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className="vk-mono" style={{ color: "var(--granbark-mut)", fontSize: 11 }}>FRÅN</span>
                    <input
                      type="date"
                      value={dateFrom}
                      max={dateTo || undefined}
                      onChange={(e) => { setDateFrom(e.target.value); setDatePreset("custom"); }}
                      style={{ border: 0, outline: 0, background: "transparent", fontFamily: "var(--font-sans)", fontSize: 14, color: "var(--granbark)", minWidth: 120 }}
                    />
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className="vk-mono" style={{ color: "var(--granbark-mut)", fontSize: 11 }}>TILL</span>
                    <input
                      type="date"
                      value={dateTo}
                      min={dateFrom || undefined}
                      onChange={(e) => { setDateTo(e.target.value); setDatePreset("custom"); }}
                      style={{ border: 0, outline: 0, background: "transparent", fontFamily: "var(--font-sans)", fontSize: 14, color: "var(--granbark)", minWidth: 120 }}
                    />
                  </label>
                  {(dateFrom || dateTo) && (
                    <button
                      onClick={() => { setDateFrom(""); setDateTo(""); setDatePreset("all"); }}
                      aria-label="Rensa datum"
                      style={{ border: 0, background: "transparent", cursor: "pointer", display: "flex", padding: 4 }}
                    >
                      <X size={14} color="var(--granbark-mut)" />
                    </button>
                  )}
                </div>
                <div style={{ marginLeft: isMobile ? 0 : "auto", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13, color: "var(--granbark-mut)", fontFamily: "var(--font-mono)" }}>
                    {filtered.length} av {leads.length}
                  </span>
                  {activeFilterCount > 0 && (
                    <button className="vk-btn vk-btn-ghost" onClick={clearFilters} style={{ fontSize: 13 }}>
                      <X size={13} /> Rensa filter ({activeFilterCount})
                    </button>
                  )}
                </div>
              </div>
              {dateRangeInvalid && (
                <p role="alert" style={{ margin: 0, color: "var(--varsel-hover)", fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                  <AlertCircle size={12} /> "Från"-datumet måste vara samma dag eller före "Till"-datumet.
                </p>
              )}
            </div>
          </div>



          {error && (
            <p style={{ color: "var(--varsel-hover)", marginTop: 20, fontSize: 14 }}>{error}</p>
          )}

          {/* List */}
          <div style={{ marginTop: 22, display: "grid", gap: 10 }}>
            {filtered.length === 0 ? (
              <div
                style={{
                  padding: 40,
                  textAlign: "center",
                  background: "#fff",
                  border: "1px dashed var(--linje)",
                  borderRadius: 12,
                  color: "var(--granbark-mut)",
                }}
              >
                Inga leads matchar filtret.
              </div>
            ) : (
              filtered.map((l) => <LeadRow key={l.id} lead={l} onOpen={() => openDetail(l)} onStatus={(s) => { void patchLead(l, { status: s }).catch(() => {}); }} />)
            )}
          </div>
        </div>
      </div>

      {openLead && (
        <DetailDrawer
          key={`${openLead.source}:${openLead.id}`}
          lead={openLead}
          processes={detail?.processes ?? []}
          loading={detailLoading}
          onClose={() => { detailRequest.current++; setOpenId(null); }}
          onPatch={(patch) => patchLead(openLead, patch)}
          onDelete={() => deleteLead(openLead)}
          onResendMap={async () => {
            if (openLead.source !== "karta") return;
            if (!openLead.email || !isValidEmail(openLead.email)) {
              toast.error("Kan inte skicka: mottagarens mejladress är ogiltig.");
              return;
            }
            const top3 = (detail?.processes ?? [])
              .slice()
              .sort((a, b) => b.score - a.score)
              .slice(0, 3)
              .map((p) => ({
                process_name: p.process_name,
                potential: p.potential,
                recommended_solution: p.recommended_solution,
              }));
            try {
              await call({ path: RESEND_URL, method: "POST", body: JSON.stringify({
                email: openLead.email, contact_name: openLead.name,
                company_name: openLead.company ?? "", total_potential: openLead.total_potential ?? "", top3,
              }) });
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Kunde inte skicka kartmejlet.");
              return;
            }
            toast.success("Kartmejlet skickat");
          }}

        />
      )}
    </AdminShell>
  );
};

/* ─────────────── UI-hjälpare ─────────────── */

const Select = ({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) => (
  <div
    style={{
      position: "relative",
      background: "#fff",
      border: "1px solid var(--linje)",
      borderRadius: 10,
      width: "100%",
    }}
  >
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        appearance: "none",
        WebkitAppearance: "none",
        border: 0,
        background: "transparent",
        padding: "10px 34px 10px 14px",
        fontFamily: "var(--font-sans)",
        fontSize: 16,
        color: "var(--granbark)",
        cursor: "pointer",
        width: "100%",
        minHeight: 40,
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>

    <ChevronDown
      size={14}
      color="var(--granbark-mut)"
      style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
    />
  </div>
);

const SourceBadge = ({ source }: { source: Source }) => {
  const s = SOURCE_STYLE[source];
  return (
    <span
      style={{
        display: "inline-block",
        padding: "3px 8px",
        borderRadius: 999,
        background: s.bg,
        color: s.color,
        fontFamily: "var(--font-mono)",
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: ".08em",
      }}
    >
      {SOURCE_LABEL[source]}
    </span>
  );
};

const ScoreBar = ({ score, potential }: { score?: number; potential?: string }) => {
  if (typeof score !== "number") return null;
  const max = 30;
  const pct = Math.min(100, Math.round((score / max) * 100));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 120 }}>
      <div
        style={{
          height: 6,
          width: 80,
          background: "#EBE9E3",
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <div style={{ height: "100%", width: `${pct}%`, background: "var(--gran)" }} />
      </div>
      <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--granbark-mut)" }}>
        {potential ?? score}
      </span>
    </div>
  );
};

const LeadRow = ({
  lead,
  onOpen,
  onStatus,
}: {
  lead: Lead;
  onOpen: () => void;
  onStatus: (s: Status) => void;
}) => {
  const overdue =
    lead.followup_at && new Date(lead.followup_at).getTime() <= Date.now();
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid var(--linje)",
        borderRadius: 12,
        padding: "14px 16px",
        display: "grid",
        gap: 12,
        gridTemplateColumns: "minmax(0, 1fr)",
      }}
    >
      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "1fr",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "grid",
            gap: 12,
            gridTemplateColumns: "minmax(0, 1fr)",
          }}
        >
          <button
            onClick={onOpen}
            style={{
              background: "transparent",
              border: 0,
              padding: 0,
              textAlign: "left",
              cursor: "pointer",
              display: "grid",
              gap: 4,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {overdue && (
                <span
                  aria-label="Uppföljning förfallen"
                  style={{
                    width: 8, height: 8, borderRadius: "50%",
                    background: "var(--varsel)", display: "inline-block",
                  }}
                />
              )}
              <span style={{ fontWeight: 600, fontSize: 15 }}>{lead.name}</span>
              {lead.company && (
                <span style={{ color: "var(--granbark-mut)", fontSize: 14 }}>· {lead.company}</span>
              )}
              <SourceBadge source={lead.source} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", color: "var(--granbark-mut)", fontSize: 13 }}>
              <span className="vk-mono" style={{ fontSize: 11 }}>{svDate(lead.created_at)}</span>
              <span>{lead.email}</span>
              {lead.industry && <span>· {lead.industry}</span>}
              {lead.drip?.last_step && (
                <span className="vk-mono" style={{ fontSize: 10, color: "var(--gran)" }}>
                  Drip: {lead.drip.last_step} skickat{lead.drip.next_step ? ` · nästa ${lead.drip.next_step}` : ""}
                </span>
              )}
            </div>
          </button>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        {lead.source === "karta" && (
          <ScoreBar score={lead.total_score} potential={lead.total_potential} />
        )}
        <StatusSelect value={lead.status} onChange={onStatus} />
        {lead.followup_at && (
          <span
            className="vk-mono"
            style={{
              fontSize: 11,
              color: overdue ? "var(--varsel-hover)" : "var(--granbark-mut)",
            }}
          >
            Följ upp: {svDate(lead.followup_at)}
          </span>
        )}
        <button
          className="vk-btn vk-btn-ghost"
          style={{ padding: "8px 14px", fontSize: 13, marginLeft: "auto" }}
          onClick={onOpen}
        >
          Öppna
        </button>
      </div>
    </div>
  );
};

const StatusSelect = ({ value, onChange }: { value: Status; onChange: (s: Status) => void }) => (
  <Select
    value={value}
    onChange={(v) => onChange(v as Status)}
    options={(Object.keys(STATUS_LABEL) as Status[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
  />
);

/* ─────────────── Detaljpanel ─────────────── */

const DetailDrawer = ({
  lead,
  processes,
  loading,
  onClose,
  onPatch,
  onDelete,
  onResendMap,
}: {
  lead: Lead;
  processes: Process[];
  loading: boolean;
  onClose: () => void;
  onPatch: (patch: { status?: Status; notes?: string | null; followup_at?: string | null }) => Promise<void>;
  onDelete: () => void;
  onResendMap: () => void;
}) => {
  const isMobile = useIsMobile();
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [followup, setFollowup] = useState(lead.followup_at ?? "");
  const [notesSaving, setNotesSaving] = useState(false);
  const [savedNotes, setSavedNotes] = useState(lead.notes ?? "");
  const [showCloseWarning, setShowCloseWarning] = useState(false);
  const [followupSaving, setFollowupSaving] = useState(false);
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const notesOver = notes.length > NOTES_MAX;
  const notesDirty = notes !== savedNotes;
  const followupPast = !!(followup && followup < todayStr);

  useEffect(() => {
    if (!notesDirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [notesDirty]);

  const saveNotes = async (closeAfter = false) => {
    if (notesSaving || notesOver) return;
    const value = notes;
    setNotesSaving(true);
    try {
      await onPatch({ notes: value || null });
      setSavedNotes(value);
      setShowCloseWarning(false);
      toast.success("Anteckning sparad", { duration: 1200 });
      if (closeAfter) onClose();
    } catch { /* Keep the draft visible so the user can retry. */ }
    finally { setNotesSaving(false); }
  };
  const requestClose = () => {
    if (notesSaving) return;
    if (notesDirty) setShowCloseWarning(true);
    else onClose();
  };
  const setFollowupAndSave = async (value: string) => {
    const previous = followup;
    setFollowup(value); setFollowupSaving(true);
    try { await onPatch({ followup_at: value || null }); }
    catch { setFollowup(previous); }
    finally { setFollowupSaving(false); }
  };


  const copyShareLink = () => {
    // Ingen share_token finns i schemat; kopiera lead-id istället som referens.
    navigator.clipboard.writeText(lead.id);
    toast.success("Lead-ID kopierat");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-detail-title"
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); requestClose(); } }}
      style={{
        position: "fixed", inset: 0, zIndex: 60,
        display: "flex", justifyContent: "flex-end",
      }}
    >
      <div
        onClick={requestClose}
        style={{ position: "absolute", inset: 0, background: "rgba(20,23,26,.5)" }}
      />
      <aside
        style={{
          position: "relative",
          width: isMobile ? "100%" : "min(560px, 100%)",
          height: "100%",
          background: "var(--bjork)",
          borderLeft: "1px solid var(--linje)",
          overflowY: "auto",
          padding: isMobile ? "20px 16px 60px" : "28px 28px 60px",
          fontFamily: "var(--font-sans)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <SourceBadge source={lead.source} />
          <button
            onClick={requestClose}
            aria-label="Stäng"
            style={{ background: "transparent", border: 0, cursor: "pointer", padding: 4 }}
          >
            <X size={20} color="var(--granbark)" />
          </button>
        </div>

        <h2 id="lead-detail-title" style={{ marginTop: 16, fontSize: isMobile ? 22 : 28, lineHeight: 1.2, wordBreak: "break-word" }}>{lead.name}</h2>
        {lead.company && (
          <p style={{ margin: "4px 0 0", color: "var(--granbark-mut)" }}>{lead.company}</p>
        )}
        <p className="vk-mono" style={{ marginTop: 8 }}>
          Registrerat {svDate(lead.created_at)}
        </p>

        <div
          style={{
            display: isMobile ? "grid" : "flex",
            gap: 8,
            flexWrap: "wrap",
            marginTop: 18,
            gridTemplateColumns: isMobile ? "1fr" : undefined,
          }}
        >
          <a
            href={`mailto:${lead.email}`}
            className="vk-btn vk-btn-ghost"
            style={{ padding: "12px 14px", fontSize: 13, justifyContent: "flex-start", overflow: "hidden", textOverflow: "ellipsis" }}
          >
            <Mail size={14} /> <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{lead.email}</span>
          </a>
          {lead.phone && (
            <a href={`tel:${lead.phone}`} className="vk-btn vk-btn-ghost" style={{ padding: "12px 14px", fontSize: 13, justifyContent: "flex-start" }}>
              <Phone size={14} /> {lead.phone}
            </a>
          )}
          {lead.source === "karta" && (
            <>
              <button onClick={copyShareLink} className="vk-btn vk-btn-ghost" style={{ padding: "12px 14px", fontSize: 13, justifyContent: "flex-start" }}>
                <Copy size={14} /> Kopiera kartlänk
              </button>
              <button onClick={onResendMap} className="vk-btn vk-btn-ghost" style={{ padding: "12px 14px", fontSize: 13, justifyContent: "flex-start" }}>
                <Send size={14} /> Skicka om kartmejlet
              </button>
            </>
          )}
        </div>

        {/* Status + followup */}
        <div style={{ marginTop: 24, display: "grid", gap: 14, gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr" }}>
          <Field label="Status">
            <StatusSelect value={lead.status} onChange={(s) => { void onPatch({ status: s }).catch(() => {}); }} />
          </Field>
          <Field label="Följ upp">
            <input
              type="date"
              value={followup}
              onChange={(e) => { void setFollowupAndSave(e.target.value); }}
              disabled={followupSaving}
              aria-describedby={followupPast ? "followup-warn" : undefined}
              style={{
                width: "100%",
                padding: "10px 12px",
                background: "#fff",
                border: `1px solid ${followupPast ? "var(--varsel)" : "var(--linje)"}`,
                borderRadius: 10,
                fontFamily: "var(--font-sans)",
                fontSize: 16,
                color: "var(--granbark)",
              }}
            />
            {followupPast && (
              <p id="followup-warn" style={{ margin: "6px 0 0", fontSize: 12, color: "var(--varsel-hover)", display: "flex", alignItems: "center", gap: 6 }}>
                <AlertCircle size={12} /> Datumet ligger i det förflutna.
              </p>
            )}
          </Field>
        </div>



        {/* Fields */}
        <div style={{ marginTop: 24, display: "grid", gap: 12 }}>
          {lead.industry && <Meta label="Bransch" value={lead.industry} />}
          {lead.employee_count && <Meta label="Anställda" value={lead.employee_count} />}
          {lead.pain_areas && lead.pain_areas.length > 0 && (
            <Meta label="Smärtor" value={lead.pain_areas.join(", ")} />
          )}
          {typeof lead.total_score === "number" && (
            <Meta label="AI-potential" value={`${lead.total_potential} · score ${lead.total_score}`} />
          )}
          {lead.paket && <Meta label="Paket" value={lead.paket} />}
          {lead.platform && <Meta label="Plattform" value={lead.platform} />}
          {lead.lead_label && <Meta label="Lead-etikett" value={lead.lead_label} />}
          {lead.internal_note && <Meta label="Internt (formulär)" value={lead.internal_note} />}
          {lead.message && <Meta label="Meddelande" value={lead.message} multiline />}
          {lead.drip && (
            <Meta
              label="Drip-status"
              value={
                lead.drip.unsubscribed_at
                  ? `Avregistrerad (${lead.drip.unsubscribed_reason ?? "—"})`
                  : `${lead.drip.steps_sent} steg skickade${lead.drip.next_step ? ` · nästa ${lead.drip.next_step}` : ""}`
              }
            />
          )}
        </div>

        {!loading && <AiPackagePanel key={lead.id + lead.paket} lead={lead} />}
        {!loading && <LeadReviewPanel lead={lead} processes={processes} />}

        {/* Processer */}
        {lead.source === "karta" && (
          <section style={{ marginTop: 28 }}>
            <p className="vk-mono">Processer</p>
            {loading ? (
              <div style={{ padding: 16, color: "var(--granbark-mut)" }}>
                <Loader2 size={16} className="animate-spin" />
              </div>
            ) : processes.length === 0 ? (
              <p style={{ color: "var(--granbark-mut)", fontSize: 14, marginTop: 8 }}>
                Inga processer registrerade.
              </p>
            ) : (
              <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
                {processes.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      background: "#fff",
                      border: "1px solid var(--linje)",
                      borderRadius: 10,
                      padding: "12px 14px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{p.process_name}</span>
                      <span className="vk-mono" style={{ fontSize: 11, color: "var(--granbark-mut)" }}>
                        {p.weekly_time}
                      </span>
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <ScoreBar score={p.score} potential={p.potential} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {showCloseWarning && <div role="alert" style={{ padding: 18, marginTop: 24, border: "1px solid var(--varsel)", borderRadius: 10, background: "#fff" }}>
          <strong>Du har osparade anteckningar</strong><p style={{ marginBlock: 10 }}>Spara dem innan du stänger, eller välj att kasta ändringarna.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button className="vk-btn vk-btn-primary" disabled={notesSaving || notesOver} onClick={() => void saveNotes(true)}>Spara och stäng</button>
            <button className="vk-btn vk-btn-ghost" disabled={notesSaving} onClick={onClose}>Stäng utan att spara</button>
            <button className="vk-btn vk-btn-ghost" onClick={() => setShowCloseWarning(false)}>Fortsätt redigera</button>
          </div>
        </div>}
        {/* Anteckningar */}
        <section style={{ marginTop: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <p className="vk-mono" style={{ margin: 0 }}>Anteckningar</p>
            <span
              className="vk-mono"
              style={{
                fontSize: 11,
                color: notesOver ? "var(--varsel-hover)" : "var(--granbark-mut)",
              }}
              aria-live="polite"
            >
              {notesSaving ? "Sparar…" : `${notes.length}/${NOTES_MAX}`}
            </span>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nästa steg, behov och vad ni kom överens om…"
            disabled={notesSaving}
            rows={6}
            maxLength={NOTES_MAX + 200}
            aria-invalid={notesOver || undefined}
            aria-describedby={notesOver ? "notes-err" : undefined}
            style={{
              marginTop: 8,
              width: "100%",
              padding: "12px 14px",
              background: "#fff",
              border: `1px solid ${notesOver ? "var(--varsel)" : "var(--linje)"}`,
              borderRadius: 10,
              fontFamily: "var(--font-sans)",
              fontSize: 16,
              color: "var(--granbark)",
              resize: "vertical",
            }}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 10 }}>
            <button className="vk-btn vk-btn-primary" disabled={!notesDirty || notesSaving || notesOver} onClick={() => void saveNotes()}>{notesSaving ? "Sparar…" : "Spara anteckning"}</button>
            <span role="status" style={{ fontSize: 12, color: "var(--granbark-mut)" }}>{notesDirty ? "Osparade ändringar" : "Sparat"}</span>
          </div>
          {notesOver && (
            <p id="notes-err" role="alert" style={{ margin: "6px 0 0", fontSize: 12, color: "var(--varsel-hover)", display: "flex", alignItems: "center", gap: 6 }}>
              <AlertCircle size={12} /> Max {NOTES_MAX} tecken — korta ner texten för att spara.
            </p>
          )}
        </section>


        <div style={{ marginTop: 32, borderTop: "1px solid var(--linje)", paddingTop: 20 }}>
          <button
            onClick={onDelete}
            style={{
              display: "inline-flex", alignItems: "center", gap: 8,
              padding: "10px 16px",
              background: "transparent",
              border: "1px solid var(--varsel)",
              color: "var(--varsel-hover)",
              borderRadius: 999, cursor: "pointer",
              fontFamily: "var(--font-sans)", fontSize: 13, fontWeight: 600,
            }}
          >
            <Trash2 size={14} /> Radera lead
          </button>
          <p style={{ marginTop: 10, fontSize: 12, color: "var(--granbark-mut)", display: "flex", gap: 6, alignItems: "center" }}>
            <AlertCircle size={12} />
            Raderar permanent inkl. processer och mejlsekvens.
          </p>
        </div>
      </aside>
    </div>
  );
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <p className="vk-mono" style={{ marginBottom: 6 }}>{label}</p>
    {children}
  </div>
);

const Meta = ({ label, value, multiline }: { label: string; value: string; multiline?: boolean }) => (
  <div
    style={{
      background: "#fff",
      border: "1px solid var(--linje)",
      borderRadius: 10,
      padding: "10px 14px",
    }}
  >
    <p className="vk-mono" style={{ color: "var(--granbark-mut)", marginBottom: 4 }}>{label}</p>
    <p style={{ margin: 0, fontSize: 14, whiteSpace: multiline ? "pre-wrap" : "normal" }}>{value}</p>
  </div>
);

export default Leads;
