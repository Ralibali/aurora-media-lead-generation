import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import NextTask from "@/components/admin/NextTask";
import { Figure, Kronor } from "@/components/admin/Figure";
import { ChevronRight, FileText, GitPullRequest, Radar, RefreshCw, Tags } from "lucide-react";
import AdminShell from "./AdminShell";
import { buildTasks, isOwnLead } from "@/lib/adminBase";
import { changeLabel, healthPresentation, metric, numberLabel, sumMetric, timeLabel } from "@/lib/portfolioPresentation";
import { useAdminBase } from "@/lib/useAdminBase";
import "@/styles/admin-base.css";

const names = { leads: "Förfrågningar", support: "Ärenden", portfolio: "Projekt" } as const;

export default function AdminDashboard() {
  const { leads, support, views, sales, newMail, errors, loading, reload } = useAdminBase();
  const [all, setAll] = useState(false);
  const tasks = useMemo(() => buildTasks({ leads, support, views, newMail }), [leads, support, views, newMail]);
  const waiting = leads?.filter(lead => lead.status === "ny" && !isOwnLead(lead)).length;
  const clicks = views ? sumMetric(views, "gsc", "clicks") : null;
  const sites = views?.filter(view => view.project.stage === "live" && view.project.url) ?? [];
  const answering = sites.filter(view => ["good", "neutral"].includes(healthPresentation(view).tone) && view.check?.status === "healthy").length;
  const month = sales?.months[sales.months.length - 1];
  const failed = (Object.keys(names) as (keyof typeof names)[]).filter(key => errors[key]);
  return <AdminShell title="Idag" kicker={new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Stockholm" }).format(new Date())}>
    <div className="ab">
      {failed.length > 0 && <div className="ab-warn" role="alert">Kunde inte hämta: {failed.map(key => names[key].toLowerCase()).join(", ")}. Listan kan sakna saker. <button className="ab-btn" onClick={reload}>Försök igen</button></div>}
      <NextTask tasks={tasks.slice(0, 6)} empty={loading ? "Hämtar dina uppgifter…" : failed.length ? "Inga uppgifter i de källor som svarade." : "Inget väntar på dig just nu."} />
      <section aria-label="Läget just nu" className="ab-tiles">
        <Link className="ab-tile" to="/admin/salj"><span>Försäljning i månaden</span><strong>{month ? <Kronor ore={month.net} /> : "–"}</strong><small>{month ? `${month.count} betalningar` : loading ? "Hämtar…" : "Stripe-kopplingen är inte igång"}</small></Link>
        <Link className="ab-tile" to="/admin/leads?view=new"><span>Väntar på svar</span><strong><Figure value={waiting} /></strong><small>förfrågningar från kunder</small></Link>
        <Link className="ab-tile" to="/admin/mejl"><span>Nya mejl</span><strong><Figure value={newMail} /></strong><small>till info@auroramedia.se</small></Link>
        <Link className="ab-tile" to="/admin/arenden?status=new"><span>Nya ärenden</span><strong><Figure value={support ? support.counts.new - (newMail ?? 0) : null} /></strong><small>support och feedback</small></Link>
        <Link className="ab-tile" to="/admin/rapporter"><span>Klick från Google</span><strong><Figure value={clicks?.value} /></strong><small>28 dagar, {clicks?.covered ?? 0} projekt</small></Link>
        <Link className="ab-tile" to="/admin/projekt"><span>Sajter som svarar</span><strong>{views ? `${answering}/${sites.length}` : "–"}</strong><small>av de publicerade</small></Link>
      </section>
      {tasks.length > 0 && <section aria-labelledby="ab-first">
        <div className="ab-head"><h2 id="ab-first">Allt som väntar</h2><button className="ab-btn" onClick={reload} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Uppdatera</button></div>
        <ul className="ab-tasks">{(all ? tasks : tasks.slice(0, 6)).map(task => <li key={task.id}><Link className="ab-task" to={task.to}><i className={`ab-dot ab-dot-${task.tone}`} aria-hidden="true" /><span><strong>{task.title}</strong><span className="ab-muted">{task.detail}</span></span><ChevronRight size={18} aria-hidden="true" /></Link></li>)}</ul>
        {tasks.length > 6 && <button className="ab-btn" style={{ marginTop: 12 }} aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Visa färre" : `Visa alla ${tasks.length}`}</button>}
      </section>}
      <nav className="ab-actions" aria-label="Snabbval">
        <Link className="ab-btn ab-btn-main" to="/admin/salj#offert"><Tags size={17} />Skriv en offert</Link>
        <Link className="ab-btn" to="/admin/prospektering"><Radar size={17} />Hitta kunder</Link>
        <Link className="ab-btn" to="/admin/rapporter"><FileText size={17} />Hämta rapport</Link>
        <Link className="ab-btn" to="/admin/utveckling"><GitPullRequest size={17} />Se utveckling</Link>
      </nav>
      {sites.length > 0 && <section className="ab-card" aria-labelledby="ab-projects">
        <div className="ab-head"><h2 id="ab-projects">Dina sajter</h2><Link className="ab-btn" to="/admin/projekt">Alla projekt</Link></div>
        {[...sites].sort((a, b) => (metric(b.gsc, "clicks").current ?? -1) - (metric(a.gsc, "clicks").current ?? -1)).slice(0, 12).map(view => {
          const health = healthPresentation(view), pair = metric(view.gsc, "clicks"), change = changeLabel(pair);
          return <div className="ab-row" key={view.project.id}><span><i className={`ab-dot ab-dot-${health.tone}`} style={{ display: "inline-block", marginRight: 9 }} aria-hidden="true" /><strong>{view.project.name}</strong><span className="ab-muted" style={{ display: "block" }} title={view.check ? timeLabel(view.check.checkedAt) : undefined}>{health.label}</span></span><span>{pair.current === null ? <span className="ab-muted">Ingen Google-data</span> : <>{numberLabel(pair.current)} klick<span style={{ display: "block", fontSize: 13 }} className={change.direction === "up" ? "ab-up" : change.direction === "down" ? "ab-down" : "ab-muted"}>{change.label}</span></>}</span></div>;
        })}
      </section>}
    </div>
  </AdminShell>;
}
