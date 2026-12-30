import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "./adminClient";
import type { BaseData, BaseLead, SalesSummary } from "./adminBase";
import type { PortfolioResponse } from "./portfolioDashboard";
import { projectViews, refreshTasks } from "./portfolioPresentation";
import { isSupportResponse, type SupportListResponse } from "./supportHub";

type Source = "leads" | "support" | "portfolio" | "sales";
export type SourceErrors = Partial<Record<Source, string>>;
const post = (path: string, body: unknown) => adminFetch(path, { method: "POST", body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
const isPortfolio = (value: PortfolioResponse) => Array.isArray(value?.projects) && Array.isArray(value.snapshots) && Array.isArray(value.checks) && Array.isArray(value.sourceStates) && !!value.connections;

/** Each source loads and fails on its own, so one broken service never empties the whole base. */
export function useAdminBase(rangeDays: 7 | 28 | 90 = 28) {
  const [leads, setLeads] = useState<BaseLead[] | null>(null);
  const [support, setSupport] = useState<SupportListResponse | null>(null);
  const [newMail, setNewMail] = useState<number | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioResponse | null>(null);
  const [sales, setSales] = useState<SalesSummary | null>(null);
  const [errors, setErrors] = useState<SourceErrors>({});
  const [pending, setPending] = useState(4);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick(value => value + 1), []);

  useEffect(() => {
    let live = true;
    setErrors({}); setPending(4);
    const load = async (source: Source, work: () => Promise<void>) => {
      try { await work(); }
      catch (cause) { if (live) setErrors(previous => ({ ...previous, [source]: cause instanceof Error ? cause.message : "Kunde inte hämtas." })); }
      finally { if (live) setPending(value => value - 1); }
    };
    void load("leads", async () => {
      const data = await post("list-leads", { action: "list" });
      if (!Array.isArray(data.leads)) throw new Error("Förfrågningarna gav ett oväntat svar.");
      if (live) setLeads(data.leads);
    });
    void load("support", async () => {
      const [data, mail] = await Promise.all([post("admin-support", { action: "list", limit: 1 }), post("admin-support", { action: "list", limit: 1, kind: "email" })]);
      if (!isSupportResponse(data) || !isSupportResponse(mail)) throw new Error("Ärendena gav ett oväntat svar.");
      if (live) { setSupport(data); setNewMail(mail.counts.new); }
    });
    void load("sales", async () => {
      const data = await post("admin-sales", {});
      if (!Array.isArray(data.months) || !data.subscriptions) throw new Error("Stripe gav ett oväntat svar.");
      if (live) setSales(data);
    });
    void load("portfolio", async () => {
      const data = await post("admin-portfolio", { action: "overview", rangeDays }) as PortfolioResponse;
      if (!isPortfolio(data)) throw new Error("Projekten gav ett oväntat svar.");
      if (!live) return;
      setPortfolio(data);
      // Old site checks say nothing about now. Refresh them after the page is readable.
      const stale = refreshTasks(projectViews(data, rangeDays), data.connections, true).filter(task => task.source !== "ga4");
      const next = async (): Promise<void> => {
        const task = stale.shift();
        if (!task || !live) return;
        try {
          const fresh = await post("admin-portfolio", { action: "refresh", ...task, rangeDays }) as PortfolioResponse;
          if (live && isPortfolio(fresh)) setPortfolio(fresh);
        } catch { /* the saved value stays, with its own time stamp */ }
        return next();
      };
      void Promise.all([next(), next()]);
    });
    return () => { live = false; };
  }, [rangeDays, tick]);

  const data: BaseData = { leads, support, sales, newMail, views: portfolio ? projectViews(portfolio, rangeDays) : null };
  return { ...data, errors, loading: pending > 0, reload, setLeads };
}
