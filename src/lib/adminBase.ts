import type { PipelineLead } from "./leadPipeline";
import { needsFollowup } from "./leadPipeline";
import { changeLabel, healthPresentation, metric, numberLabel, sumMetric, type ProjectView } from "./portfolioPresentation";
import type { SupportListResponse } from "./supportHub";
import type { SalesSummary } from "../../supabase/functions/admin-sales/summary";
export type { SalesSummary } from "../../supabase/functions/admin-sales/summary";

export type BaseLead = PipelineLead & { message?: string | null; paket?: string; notes?: string | null; phone?: string | null };
export type Task = { id: string; rank: number; tone: "danger" | "warning" | "neutral"; title: string; detail: string; to: string };
export type BaseData = { leads: BaseLead[] | null; support: SupportListResponse | null; views: ProjectView[] | null; sales: SalesSummary | null; newMail?: number | null };

export const LEAD_STEPS = [
  ["ny", "Nya"], ["kontaktad", "Kontaktade"], ["mote_bokat", "Möte bokat"], ["offert_skickad", "Offert skickad"], ["kund", "Kunder"], ["forlorad", "Förlorade"],
] as const;
/** The owner's own test submissions must not count as customers waiting for a reply. */
export const isOwnLead = (lead: { email: string }) => /@auroramedia\.se$|@example\.(test|com)$/i.test(lead.email.trim());
const DAY = 86_400_000;
export const daysSince = (value: string, now = Date.now()) => Math.max(0, Math.floor((now - Date.parse(value)) / DAY));
export const daysLabel = (days: number) => days === 0 ? "i dag" : days === 1 ? "sedan i går" : `i ${days} dagar`;
export const kronor = (ore: number) => new Intl.NumberFormat("sv-SE", { style: "currency", currency: "SEK", maximumFractionDigits: 0 }).format(ore / 100);

export function buildTasks({ leads, support, views, newMail }: Omit<BaseData, "sales">, now = Date.now()): Task[] {
  const tasks: Task[] = [];
  for (const lead of leads ?? []) {
    if (isOwnLead(lead)) continue;
    const who = lead.company || lead.name;
    if (needsFollowup(lead, new Date(now))) tasks.push({ id: `follow:${lead.id}`, rank: 90, tone: "warning", title: `Följ upp ${who}`, detail: `Du planerade uppföljning ${lead.followup_at?.slice(0, 10)}.`, to: `/admin/leads?lead=${lead.id}` });
    else if (lead.status === "ny") {
      const days = daysSince(lead.created_at, now);
      // The newest enquiries are the ones most likely to still be open.
      tasks.push({ id: `lead:${lead.id}`, rank: 80 - Math.min(days, 300) / 10, tone: days > 2 ? "warning" : "neutral", title: `Svara ${who}`, detail: `Har väntat ${daysLabel(days)}.`, to: `/admin/leads?lead=${lead.id}` });
    }
  }
  if (newMail) tasks.push({ id: "mail:new", rank: 70, tone: "neutral", title: newMail === 1 ? "Läs 1 nytt mejl" : `Läs ${newMail} nya mejl`, detail: "Till info@auroramedia.se.", to: "/admin/mejl" });
  if (support) {
    const newCases = support.counts.new - (newMail ?? 0);
    if (support.counts.overdue) tasks.push({ id: "support:overdue", rank: 85, tone: "warning", title: `${support.counts.overdue} ärenden har passerat sitt datum`, detail: "Öppna och välj nästa steg.", to: "/admin/arenden" });
    if (newCases > 0) tasks.push({ id: "support:new", rank: 65, tone: "neutral", title: `Läs ${newCases} nya ärenden`, detail: "Support och feedback från dina produkter.", to: "/admin/arenden?status=new" });
    for (const source of support.sources) if (source.active && source.connection_state === "error") tasks.push({ id: `source:${source.id}`, rank: 60, tone: "warning", title: `${source.label} hämtas inte`, detail: "Nya ärenden därifrån kan saknas.", to: "/admin/arenden#kallor" });
  }
  for (const view of views ?? []) {
    const health = healthPresentation(view, now);
    if (health.tone === "danger") tasks.push({ id: `down:${view.project.id}`, rank: 100, tone: "danger", title: `${view.project.name} svarar inte`, detail: health.detail, to: "/admin/projekt" });
    const plan = view.project.management;
    if (plan?.followupDate && Date.parse(plan.followupDate) <= now) tasks.push({ id: `plan:${view.project.id}`, rank: 75, tone: "neutral", title: `${view.project.name}: ${plan.nextAction || "följ upp planen"}`, detail: `Planerat ${plan.followupDate.slice(0, 10)}.`, to: "/admin/projekt" });
    const clicks = metric(view.gsc, "clicks"), change = changeLabel(clicks);
    if (change.percent !== null && change.percent <= -20 && (clicks.previous ?? 0) >= 40) tasks.push({ id: `gsc:${view.project.id}`, rank: 40 + Math.min((clicks.previous ?? 0) - (clicks.current ?? 0), 1000) / 100, tone: "warning", title: `${view.project.name} tappar i Google`, detail: `${numberLabel(clicks.current)} klick mot ${numberLabel(clicks.previous)} (${change.label}).`, to: "/admin/rapporter" });
  }
  return tasks.sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title, "sv"));
}

export function googleRows(views: ProjectView[]) {
  return views.filter(view => metric(view.gsc, "clicks").current !== null)
    .map(view => ({ name: view.project.name, clicks: metric(view.gsc, "clicks"), impressions: metric(view.gsc, "impressions"), position: metric(view.gsc, "position") }))
    .sort((a, b) => (b.clicks.current ?? 0) - (a.clicks.current ?? 0));
}

/** Plain text, so the report can go into a mail or a note. Missing sources are named, never shown as zero. */
export function reportText({ leads, support, views, sales, newMail }: BaseData, days: number, now = Date.now()): string {
  const date = new Intl.DateTimeFormat("sv-SE", { dateStyle: "long", timeZone: "Europe/Stockholm" }).format(now);
  const lines = [`Rapport Aurora Media, ${date}`, `Period: ${days} dagar`, "", "FÖRSÄLJNING"];
  if (sales) {
    const current = sales.months[sales.months.length - 1], previous = sales.months[sales.months.length - 2];
    lines.push(`Den här månaden: ${kronor(current.net)} (${current.count} betalningar)`, `Förra månaden: ${kronor(previous.net)}`, `Abonnemang: ${sales.subscriptions.active} aktiva, ${kronor(sales.subscriptions.mrr)} per månad`);
  } else lines.push("Siffror från Stripe saknas.");
  lines.push("", "FÖRFRÅGNINGAR");
  if (leads) {
    const real = leads.filter(lead => !isOwnLead(lead));
    lines.push(`Nya under perioden: ${real.filter(lead => now - Date.parse(lead.created_at) <= days * DAY).length}`, `Utan svar: ${real.filter(lead => lead.status === "ny").length}`, `Offerter ute: ${real.filter(lead => lead.status === "offert_skickad").length}`, `Kunder: ${real.filter(lead => lead.status === "kund").length}`);
  } else lines.push("Förfrågningarna kunde inte hämtas.");
  lines.push("", "ÄRENDEN", support ? `${support.counts.new} nya, ${support.counts.in_progress} pågår, ${support.counts.waiting} väntar` : "Ärendena kunde inte hämtas.");
  lines.push("", "KLICK FRÅN GOOGLE");
  if (views) {
    const total = sumMetric(views, "gsc", "clicks");
    lines.push(`Totalt: ${numberLabel(total.value)} (${total.covered} projekt med samma period)`);
    for (const row of googleRows(views)) lines.push(`${row.name}: ${numberLabel(row.clicks.current)} klick (${changeLabel(row.clicks).label})`);
  } else lines.push("Projekten kunde inte hämtas.");
  const tasks = buildTasks({ leads, support, views, newMail }, now).slice(0, 8);
  lines.push("", "GÖR FÖRST", ...(tasks.length ? tasks.map((task, index) => `${index + 1}. ${task.title}. ${task.detail}`) : ["Inget väntar i de källor som svarade."]));
  return lines.join("\n");
}

export type Offer = { id: string; name: string; price: number; monthly: boolean; from: boolean; scope: string };
export function offerText(offer: Offer, input: { name: string; price: number; note: string }) {
  const price = `${new Intl.NumberFormat("sv-SE").format(input.price)} kr${offer.monthly ? " per månad" : ""} exkl. moms`;
  const greeting = input.name.trim() ? `Hej ${input.name.trim().split(/\s+/)[0]}!` : "Hej!";
  return [greeting, "", ...(input.note.trim() ? [input.note.trim(), ""] : []), `Mitt förslag är ${offer.name}.`, "", offer.scope, "", `Pris: ${price}.`, "", "Svara på det här mejlet om du vill gå vidare eller har frågor. Vi bestämmer innehåll och leveranstid skriftligt innan jag börjar.", "", "Vänliga hälsningar", "Christoffer Holstenson", "Aurora Media AB"].join("\n");
}

export type PullRequest = { id: number; repo: string; number: number; title: string; url: string; draft: boolean; updatedAt: string };
export type Repo = { name: string; url: string; pushedAt: string; pulls: PullRequest[] };
type RawPull = { id: number; number: number; title: string; html_url: string; draft?: boolean; updated_at: string; repository_url: string };
type RawRepo = { name: string; html_url: string; pushed_at: string; archived: boolean };
export function groupPulls(repos: RawRepo[], pulls: RawPull[]): Repo[] {
  return repos.filter(repo => !repo.archived).map(repo => ({
    name: repo.name, url: repo.html_url, pushedAt: repo.pushed_at,
    pulls: pulls.filter(pull => pull.repository_url.endsWith(`/${repo.name}`)).map(pull => ({ id: pull.id, repo: repo.name, number: pull.number, title: pull.title, url: pull.html_url, draft: !!pull.draft, updatedAt: pull.updated_at })),
  })).sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
}
