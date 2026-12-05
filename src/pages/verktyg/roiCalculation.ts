import { SCENARIO_FACTOR, type Scenario } from "./VerktygShell";

export const roiDefaults = {
  employees: 5,
  hoursPerWeek: 6,
  hourlyCost: 450,
  automationPct: 50,
  projectCost: 60000,
  monthlyOperatingCost: 0,
  scenario: "realistisk" as Scenario,
};

export type RoiInputs = typeof roiDefaults;

export function readRoiInputs(params: URLSearchParams): RoiInputs {
  function numberParam(key: string, fallback: number, min: number, max: number) {
    const raw = params.get(key)?.trim();
    if (!raw) return fallback;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
  }

  const scenario = params.get("s");
  return {
    employees: numberParam("e", roiDefaults.employees, 1, 100),
    hoursPerWeek: numberParam("h", roiDefaults.hoursPerWeek, 0, 40),
    hourlyCost: numberParam("c", roiDefaults.hourlyCost, 200, 1500),
    automationPct: numberParam("a", roiDefaults.automationPct, 0, 100),
    projectCost: numberParam("p", roiDefaults.projectCost, 10000, 500000),
    monthlyOperatingCost: numberParam("d", 0, 0, Number.MAX_SAFE_INTEGER / 100),
    scenario: scenario === "offensiv" || scenario === "konservativ" ? scenario : "realistisk",
  };
}

export function roiParams(input: RoiInputs) {
  return new URLSearchParams({
    e: String(input.employees), h: String(input.hoursPerWeek), c: String(input.hourlyCost),
    a: String(input.automationPct), p: String(input.projectCost), d: String(input.monthlyOperatingCost),
    s: input.scenario,
  });
}

export function calculateRoi(input: RoiInputs) {
  const percentTenths = Math.min(1000, Math.round(input.automationPct * SCENARIO_FACTOR[input.scenario] * 10));
  const effectiveAuto = percentTenths / 10;
  const weightedHours = input.employees * input.hoursPerWeek * 46 * percentTenths;
  const savedHours = weightedHours / 1000;
  const annualTimeValue = weightedHours * input.hourlyCost / 1000;
  const annualNet = annualTimeValue - 12 * input.monthlyOperatingCost;
  const monthlyNet = annualNet / 12;
  const paybackMonths = annualNet > 0 ? input.projectCost * 12 / annualNet : null;
  const firstWholeMonth = paybackMonths === null ? null : Math.ceil(paybackMonths);
  const threeYearNet = 3 * annualNet - input.projectCost;
  return { effectiveAuto, savedHours, annualTimeValue, monthlyNet, paybackMonths, firstWholeMonth, threeYearNet };
}
