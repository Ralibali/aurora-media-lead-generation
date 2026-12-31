import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Download, Printer } from "lucide-react";
import CopyButton from "@/components/admin/CopyButton";
import AdminShell from "./AdminShell";
import PortfolioDashboard from "./PortfolioDashboard";
import { googleRows, reportText } from "@/lib/adminBase";
import { csvCell } from "@/lib/leadPipeline";
import { useAdminBase } from "@/lib/useAdminBase";
import "@/styles/admin-base.css";

export default function Reports() {
  const [days, setDays] = useState<7 | 28 | 90>(7);
  const [details, setDetails] = useState(false);
  const still = useReducedMotion();
  const base = useAdminBase(days);
  const text = reportText(base, days);
  const download = () => {
    const rows = [["Projekt", "Klick", "Klick föregående period", "Visningar", "Position"], ...googleRows(base.views ?? []).map(row => [row.name, row.clicks.current, row.clicks.previous, row.impressions.current, row.position.current?.toFixed(1).replace(".", ",")])];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", rows.map(row => row.map(csvCell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    link.download = `google-klick-${days}-dagar.csv`; link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };
  return <AdminShell title="Rapporter" kicker="Försäljning, kunder och trafik"><div className="ab">
    <div className="ab-segments ab-noprint" role="group" aria-label="Period">{([[7, "Vecka"], [28, "Månad"], [90, "Kvartal"]] as const).map(([value, label]) => <button key={value} aria-pressed={value === days} onClick={() => setDays(value)}>{value === days && <motion.i layoutId="period" transition={still ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }} aria-hidden="true" />}<span>{label}</span></button>)}</div>
    <section className="ab-card" aria-label="Rapport" aria-busy={base.loading}>{base.loading ? <p role="status">Samlar siffrorna…</p> : <pre className="ab-report">{text}</pre>}</section>
    <div className="ab-actions ab-noprint"><CopyButton text={text} disabled={base.loading} /><button className="ab-btn" disabled={base.loading} onClick={() => window.print()}><Printer size={16} />Skriv ut eller spara som PDF</button><button className="ab-btn" disabled={!base.views} onClick={download}><Download size={16} />Google-siffror till Excel</button></div>
    <p className="ab-muted">Google-siffrorna släpar tre dagar. Försäljningen gäller hela månader, inte vald period.</p>
    {details ? <PortfolioDashboard /> : <button className="ab-btn ab-noprint" onClick={() => setDetails(true)}>Visa alla siffror per projekt</button>}
  </div></AdminShell>;
}
