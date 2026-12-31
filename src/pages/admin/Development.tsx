import { useCallback, useEffect, useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { Figure } from "@/components/admin/Figure";
import AdminShell from "./AdminShell";
import { daysLabel, daysSince, groupPulls, type Repo } from "@/lib/adminBase";
import "@/styles/admin-base.css";

const get = async (path: string) => {
  const response = await fetch(`https://api.github.com/${path}`, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15_000) });
  if (response.status === 403 || response.status === 429) throw new Error("GitHub tar emot få frågor i timmen utan inloggning. Vänta en stund.");
  if (!response.ok) throw new Error("GitHub svarade inte som väntat.");
  return response.json();
};

export default function Development() {
  const [repos, setRepos] = useState<Repo[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      // Public data only, so no key is needed and none reaches the browser.
      const [list, pulls] = await Promise.all([get("users/Ralibali/repos?per_page=100&sort=pushed"), get("search/issues?q=user%3ARalibali+is%3Apr+is%3Aopen&per_page=100&sort=updated")]);
      setRepos(groupPulls(list, pulls.items)); setTotal(pulls.total_count);
    } catch (cause) { setError(cause instanceof Error && /^GitHub/.test(cause.message) ? cause.message : "Kunde inte nå GitHub."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const active = repos?.filter(repo => repo.pulls.length || daysSince(repo.pushedAt) <= 30) ?? [];
  const drafts = repos?.flatMap(repo => repo.pulls).filter(pull => pull.draft).length ?? 0;
  const shown = repos?.reduce((sum, repo) => sum + repo.pulls.length, 0) ?? 0;
  return <AdminShell title="Utveckling" kicker="Vad som byggs just nu"><div className="ab">
    {error && <div className="ab-warn" role="alert">{error}</div>}
    <section className="ab-tiles" aria-label="Sammanfattning"><div className="ab-tile"><span>Öppna ändringar</span><strong><Figure value={repos ? total : null} /></strong><small>i alla publika projekt</small></div><div className="ab-tile"><span>Varav utkast</span><strong><Figure value={repos ? drafts : null} /></strong><small>{total > shown ? `av de ${shown} senaste` : "inte klara att slå ihop"}</small></div><div className="ab-tile"><span>Aktiva projekt</span><strong><Figure value={repos ? repos.filter(repo => daysSince(repo.pushedAt) <= 7).length : null} /></strong><small>ändrade senaste veckan</small></div></section>
    <div className="ab-head" style={{ margin: 0 }}><h2>Projekt</h2><button className="ab-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Uppdatera</button></div>
    {!repos && loading && <p className="ab-card" role="status">Hämtar från GitHub…</p>}
    <div className="ab-cols">{active.map(repo => <section className="ab-card" key={repo.name}><div className="ab-head" style={{ marginBottom: 6 }}><h3 style={{ overflowWrap: "anywhere" }}>{repo.name}</h3><a className="ab-btn" href={`${repo.url}/pulls`} target="_blank" rel="noopener noreferrer" aria-label={`Öppna ${repo.name} på GitHub`}><ExternalLink size={15} /></a></div><p className="ab-muted">Senast ändrat {daysSince(repo.pushedAt) === 0 ? "i dag" : `för ${daysSince(repo.pushedAt)} dagar sedan`}</p>
      {repo.pulls.slice(0, 4).map(pull => <div className="ab-pull" key={pull.id}><a href={pull.url} target="_blank" rel="noopener noreferrer">{pull.title}</a><span className="ab-muted">#{pull.number}{pull.draft ? ", utkast" : ""}, orörd {daysLabel(daysSince(pull.updatedAt))}</span></div>)}
      {repo.pulls.length > 4 && <p className="ab-muted" style={{ marginTop: 8 }}>och {repo.pulls.length - 4} till</p>}{!repo.pulls.length && <p style={{ marginTop: 8, fontSize: 14 }}>Inga öppna ändringar.</p>}</section>)}</div>
    <p className="ab-muted">Privata projekt visas inte. {total > 100 && "Listan bygger på de 100 senast ändrade."}</p>
  </div></AdminShell>;
}
