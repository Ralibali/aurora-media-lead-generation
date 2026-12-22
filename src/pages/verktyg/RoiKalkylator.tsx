import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useContactModal } from "@/components/ContactModal";
import { trackEvent } from "@/lib/analytics";
import {
  ToolShell,
  toolByslug,
  Metric,
  ProgressBar,
  ScenarioSwitcher,
  CopyButton,
  SliderField,
  PresetChips,
  PdfButton,
  AreaChartPanel,
  fmtKr,
  NumberField,
  type ChartPoint,
} from "./VerktygShell";

import { SITE_URL } from "@/components/SEO";
import { calculateRoi, readRoiInputs, roiDefaults, roiParams, type RoiInputs } from "./roiCalculation";

const fmt = fmtKr;

const PRESETS = [
  { label: "Litet kontor", values: { e: 5, h: 6, c: 450, a: 50, p: 60000 } },
  { label: "E-handel", values: { e: 8, h: 10, c: 420, a: 60, p: 89000 } },
  { label: "Tillverkning", values: { e: 20, h: 8, c: 480, a: 40, p: 120000 } },
  { label: "Redovisning", values: { e: 12, h: 12, c: 520, a: 65, p: 89000 } },
];

const RoiKalkylator = () => {
  const meta = toolByslug("ai-roi-kalkylator");
  const { open } = useContactModal();
  const [params, setParams] = useSearchParams();

  // Public HTML contains the default example. Apply a shared scenario after hydration.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const input = hydrated ? readRoiInputs(params) : roiDefaults;
  const { employees, hoursPerWeek, hourlyCost, automationPct, projectCost, monthlyOperatingCost, scenario } = input;

  function update(changes: Partial<RoiInputs>) {
    const next = new URLSearchParams(params);
    roiParams({ ...input, ...changes }).forEach((value, key) => next.set(key, value));
    setParams(next, { replace: true, preventScrollReset: true });
  }

  const result = calculateRoi(input);
  const cashflow: ChartPoint[] = useMemo(() => {
    const points: ChartPoint[] = [];
    for (let month = 0; month <= 36; month++) {
      points.push({
        name: month === 0 ? "Start" : `Mån ${month}`,
        netto: Math.round(result.monthlyNet * month - projectCost),
        sparat: Math.round(result.annualTimeValue * month / 12),
      });
    }
    return points;
  }, [result.monthlyNet, result.annualTimeValue, projectCost]);

  const payback = result.paybackMonths === null ? "Uppnås inte"
    : result.paybackMonths < 0.1 ? "< 0,1 mån"
    : `${result.paybackMonths.toLocaleString("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mån`;
  const breakEvenLabel = result.firstWholeMonth === null
    ? "Ingen återbetalning med dessa antaganden"
    : `Investeringen är täckt vid slutet av månad ${result.firstWholeMonth}`;

  useEffect(() => {
    trackEvent("verktyg_roi_live", { scenario, employees, automationPct });
  }, [scenario, employees, automationPct]);

  const summary = [
    `AI ROI-kalkylator – Aurora Media`,
    `Scenario: ${scenario} (auto. ${result.effectiveAuto.toFixed(0)} %)`,
    `Anställda: ${employees} · Timmar/vecka: ${hoursPerWeek} · Timkostnad: ${fmt(hourlyCost)} kr`,
    `Projektkostnad: ${fmt(projectCost)} kr`,
    `Drift per månad: ${fmt(monthlyOperatingCost)} kr`,
    ``,
    `Frigjord tid per år: ${fmt(result.savedHours)} h`,
    `Tidsvärde per år: ${fmt(result.annualTimeValue)} kr`,
    `Tidsvärde efter drift per månad: ${fmt(result.monthlyNet)} kr`,
    `Återbetalningstid: ${payback}`,
    breakEvenLabel,
    `Nettovärde efter tre år: ${fmt(result.threeYearNet)} kr`,
  ].join("\n");

  return (
    <ToolShell meta={meta} ctaHref="/ai-automation-foretag" ctaLabel="Läs mer om AI-automation">
      <div className="vk-tool-grid">
        <div className="vk-panel-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
            <span className="vk-mono">Antaganden</span>
            <ScenarioSwitcher value={scenario} onChange={(scenario) => update({ scenario })} event="verktyg_roi_scenario" />
          </div>

          <PresetChips
            presets={PRESETS}
            event="verktyg_roi_preset"
            onPick={(v) => update({
              employees: Number(v.e), hoursPerWeek: Number(v.h), hourlyCost: Number(v.c),
              automationPct: Number(v.a), projectCost: Number(v.p),
            })}
          />

          <SliderField label="Anställda som berörs" value={employees} onChange={(employees) => update({ employees })} min={1} max={100} />
          <SliderField label="Timmar / vecka på repetitivt arbete" value={hoursPerWeek} onChange={(hoursPerWeek) => update({ hoursPerWeek })} min={0} max={40} suffix="h" hint="per person" />
          <SliderField label="Snitt-timkostnad" value={hourlyCost} onChange={(hourlyCost) => update({ hourlyCost })} min={200} max={1500} step={10} suffix="kr" hint="inkl. sociala avgifter" />
          <SliderField label="Automatiseringsgrad" value={automationPct} onChange={(automationPct) => update({ automationPct })} min={0} max={100} suffix="%" hint="justeras av scenariot" />
          <SliderField label="Uppskattad projektkostnad" value={projectCost} onChange={(projectCost) => update({ projectCost })} min={10000} max={500000} step={1000} suffix="kr" />
          <NumberField label="Drift per månad" suffix="kr" hint="Till exempel AI-anrop och licenser" value={monthlyOperatingCost}
            onChange={(value) => update({ monthlyOperatingCost: Math.max(0, Math.round(value)) })} />
        </div>

        <div className="vk-panel-card muted" aria-live="polite">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
            <span className="vk-mono">Resultat (live)</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <CopyButton text={summary} event="verktyg_roi_copy" />
              <PdfButton
                title="AI ROI-kalkyl"
                subtitle={`Scenario: ${scenario} · ${employees} anställda · ${hoursPerWeek} h/vecka repetitivt arbete`}
                lines={summary.split("\n").slice(2)}
                filename="aurora-roi-kalkyl.pdf"
                event="verktyg_roi_pdf"
              />
            </div>
          </div>

          <div className="vk-metrics">
            <Metric label="Tidsvärde per år" value={`${fmt(result.annualTimeValue)} kr`} hero span2 />
            <Metric label="Tidsvärde efter drift per månad" value={`${fmt(result.monthlyNet)} kr`} />
            <Metric label="Frigjord tid per år" value={`${fmt(result.savedHours)} h`} />
            <Metric
              label="Återbetalningstid"
              value={payback}
            />
            <Metric label="Nettovärde efter tre år" value={`${fmt(result.threeYearNet)} kr`} />
          </div>

          <AreaChartPanel
            title="Kumulativt värde, 36 månader"
            data={cashflow}
            breakEvenLabel={breakEvenLabel}
            series={[
              { key: "sparat", label: "Värde av frigjord tid", color: "#0F5132" },
              { key: "netto", label: "Efter drift och investering", color: "#E8500A" },
            ]}
          />

          <div style={{ marginTop: 24 }}>
            <div className="vk-mono" style={{ marginBottom: 8, display: "flex", justifyContent: "space-between" }}>
              <span>Andel automatiserad tid</span>
              <span>{result.effectiveAuto.toFixed(0)} %</span>
            </div>
            <ProgressBar value={result.effectiveAuto} max={100} />
          </div>

          <div style={{ marginTop: 16 }}>
            <div className="vk-mono" style={{ marginBottom: 8, display: "flex", justifyContent: "space-between" }}>
              <span>Återbetalningstid mot mål (24 mån)</span>
              <span>
                {payback}
              </span>
            </div>
            <ProgressBar value={Math.min(24, result.paybackMonths ?? 24)} max={24} warn={(result.paybackMonths ?? Infinity) > 18} />
          </div>

          <div style={{ marginTop: 28, display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              className="vk-btn vk-btn-primary"
              onClick={() => {
                trackEvent("verktyg_roi_cta_click", { scenario });
                open("AI-automation", { internalNote: summary });
              }}
            >
              Boka genomgång →
            </button>
            <CopyButton
              text={`${SITE_URL}/verktyg/ai-roi-kalkylator?${roiParams(input)}`}
              label="Dela länk"
              event="verktyg_roi_share"
            />
          </div>
        </div>
      </div>
    </ToolShell>
  );
};

export default RoiKalkylator;
