import { useState } from "react";
import { Copy, Download, Printer } from "lucide-react";
import { toast } from "sonner";
import AdminShell from "./AdminShell";
import PortfolioDashboard from "./PortfolioDashboard";
import { googleRows, reportText } from "@/lib/adminBase";
import { csvCell } from "@/lib/leadPipeline";
import { useAdminBase } from "@/lib/useAdminBase";
import "@/styles/admin-base.css";

export default function Reports() {
  const [days, setDays] = useState<7 | 28 | 90>(7);
  const [details, setDetails] = useState(false);
  const base = useAdminBase(days);
  const text = reportText(base, days);
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success("Kopierat"); } catch { toast.error("Kunde inte kopiera. Markera texten i stället."); } };
  const download = () => {
    const rows = [["Projekt", "Klick", "Klick föregående period", "Visningar", "Position"], ...googleRows(base.views ?? []).map(row => [row.name, row.clicks.current, row.clicks.previous, row.impressions.current, row.position.current?.toFixed(1).replace(".", ",")])];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", rows.map(row => row.map(csvCell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    link.download = `google-klick-${days}-dagar.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };
  return <AdminShell title="Rapporter" kicker="Försäljning, kunder och trafik"><div className="ab">
    <div className="ab-actions ab-noprint" role="group" aria-label="Period">{([[7, "Vecka"], [28, "Månad"], [90, "Kvartal"]] as const).map(([value, label]) => <button key={value} className={`ab-btn ${value === days ? "ab-btn-main" : ""}`} aria-pressed={value === days} onClick={() => setDays(value)}>{label}</button>)}</div>
    <section className="ab-card" aria-label="Rapport" aria-busy={base.loading}>{base.loading ? <p role="status">Samlar siffrorna…</p> : <pre className="ab-report">{text}</pre>}</section>
    <div className="ab-actions ab-noprint"><button className="ab-btn ab-btn-main" disabled={base.loading} onClick={() => void copy()}><Copy size={16} />Kopiera</button><button className="ab-btn" disabled={base.loading} onClick={() => window.print()}><Printer size={16} />Skriv ut eller spara som PDF</button><button className="ab-btn" disabled={!base.views} onClick={download}><Download size={16} />Google-siffror till Excel</button></div>
    <p className="ab-muted">Google-siffrorna släpar tre dagar. Försäljningen gäller hela månader, inte vald period.</p>
    {details ? <PortfolioDashboard /> : <button className="ab-btn ab-noprint" onClick={() => setDetails(true)}>Visa alla siffror per projekt</button>}
  </div></AdminShell>;
}
