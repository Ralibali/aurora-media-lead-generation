import { describe, expect, it } from "vitest";
import { calculateRoi, readRoiInputs, roiDefaults, roiParams } from "./roiCalculation";

const fromQuery = (query: string) => readRoiInputs(new URLSearchParams(query));

describe("AI ROI-kalkylator", () => {
  it("räknar antalet hela månader tills investeringen är täckt", () => {
    const result = calculateRoi(roiDefaults);
    expect(result).toMatchObject({ savedHours: 690, annualTimeValue: 310500, monthlyNet: 25875, threeYearNet: 871500, firstWholeMonth: 3 });
    expect(result.paybackMonths).toBeCloseTo(2.31884, 4);
    expect(result.monthlyNet * 2 - roiDefaults.projectCost).toBe(-8250);
  });

  it("drar av drift varje månad och behåller en exakt brytpunkt", () => {
    const result = calculateRoi({ ...roiDefaults, monthlyOperatingCost: 5875 });
    expect(result).toMatchObject({ monthlyNet: 20000, paybackMonths: 3, firstWholeMonth: 3, threeYearNet: 660000 });
  });

  it.each([[25875, 0, -60000], [30000, -4125, -208500]])("hanterar månadskostnad %s utan återbetalning", (monthlyOperatingCost, monthlyNet, threeYearNet) => {
    expect(calculateRoi({ ...roiDefaults, monthlyOperatingCost })).toMatchObject({ monthlyNet, threeYearNet, paybackMonths: null, firstWholeMonth: null });
  });

  it("återställer delade värden inklusive noll, och läser äldre länkar utan drift", () => {
    const model = { ...roiDefaults, hoursPerWeek: 0, automationPct: 0, monthlyOperatingCost: 1200 };
    expect(readRoiInputs(roiParams(model))).toEqual(model);
    expect(calculateRoi(model).monthlyNet).toBe(-1200);
    expect(fromQuery('e=8&h=10&c=420&a=60&p=89000&s=offensiv')).toMatchObject({ employees: 8, monthlyOperatingCost: 0, scenario: 'offensiv' });
    expect(fromQuery('e=-9&a=110&d=-100&s=toString')).toEqual(roiDefaults);
  });
});
