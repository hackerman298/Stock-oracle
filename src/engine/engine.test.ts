import { describe, expect, it } from "vitest";
import {
  blend,
  dcf20,
  discountFactor,
  effectiveBasis,
  growthForYear,
  meanPE,
  median,
  presentValue,
  projectSeries,
  reverseDcf,
  selectBase,
  sensitivityGrid,
  terminalFcf,
  terminalValue,
  verdict,
} from "./index";
import type { Assumptions, Fundamentals, ModelId, ModelResult } from "./types";

/**
 * A deliberately trivial company: one share, $100 of everything. It makes the
 * arithmetic checkable by hand, which is the entire point of these tests. The
 * failure mode they exist to catch — discounting year 1 at t=0 instead of t=1 —
 * shifts every valuation by roughly the discount rate and is completely invisible
 * in the UI.
 */
const company: Fundamentals = {
  ticker: "TEST",
  name: "Test Co",
  currentPrice: 100,
  dilutedShares: 1,
  fcfHistory: [
    { year: 2020, value: 60 },
    { year: 2021, value: 70 },
    { year: 2022, value: 80 },
    { year: 2023, value: 90 },
    { year: 2024, value: 100 },
  ],
  netIncomeHistory: [
    { year: 2020, value: 60 },
    { year: 2021, value: 70 },
    { year: 2022, value: 80 },
    { year: 2023, value: 90 },
    { year: 2024, value: 100 },
  ],
  revenueHistory: [{ year: 2024, value: 500 }],
  bookValueEquity: 400,
  netCash: 50,
  meanPE: 20,
  meanPS: 3,
  meanPB: 5,
  multipleLookbackYears: 10,
  asOf: "2024-12-31",
  verified: true,
};

const flat: Assumptions = {
  growthY1to5: 0,
  growthY6to10: 0,
  growthY11to20: 0,
  discountRate: 0.1,
  terminalGrowth: 0.02,
  terminalHorizonYears: 10,
  fcfBase: "latest",
  fcfBaseManual: null,
  incomeBase: "latest",
  incomeBaseManual: null,
  annualDilution: 0,
  addNetCash: false,
};

describe("discounting — the golden numbers", () => {
  it("discounts the first cash flow a full year, not zero years", () => {
    // If this returns 1.0 the exponent is off by one and every model is ~10% high.
    expect(discountFactor(0.1, 1)).toBeCloseTo(0.9090909, 7);
    expect(presentValue([100], 0.1)).toBeCloseTo(90.909091, 6);
  });

  it("prices a flat 20-year $100 stream at 10% as the textbook annuity", () => {
    // (1 − 1.1^−20) / 0.1 = 8.5135637 → $851.36. Hand-computable, hardcoded on purpose.
    const stream = Array<number>(20).fill(100);
    expect(presentValue(stream, 0.1)).toBeCloseTo(851.356372, 5);
  });

  it("runs that same annuity end to end through DCF-20", () => {
    const result = dcf20(company, flat);
    expect(result.valuePerShare).toBeCloseTo(851.356372, 5);
  });

  it("prices a Gordon Growth perpetuity", () => {
    expect(terminalValue(100, 0.1, 0.02)).toBeCloseTo(1275, 9);
  });

  it("refuses a perpetuity when growth meets or beats the discount rate", () => {
    expect(terminalValue(100, 0.02, 0.02)).toBeNull();
    expect(terminalValue(100, 0.02, 0.05)).toBeNull();
    const result = terminalFcf(company, { ...flat, discountRate: 0.03, terminalGrowth: 0.04 });
    expect(result.valuePerShare).toBeNull();
    expect(result.warning).toMatch(/must exceed terminal growth/);
  });
});

describe("growth tiers", () => {
  it("puts each year in the right tier, with the boundaries where they are labelled", () => {
    const tiered: Assumptions = { ...flat, growthY1to5: 0.12, growthY6to10: 0.08, growthY11to20: 0.04 };
    expect(growthForYear(1, tiered)).toBe(0.12);
    expect(growthForYear(5, tiered)).toBe(0.12);
    expect(growthForYear(6, tiered)).toBe(0.08);
    expect(growthForYear(10, tiered)).toBe(0.08);
    expect(growthForYear(11, tiered)).toBe(0.04);
    expect(growthForYear(20, tiered)).toBe(0.04);
  });

  it("compounds year 1 once — the base year is not in the output", () => {
    const projected = projectSeries(100, 3, () => 0.1);
    expect(projected).toHaveLength(3);
    expect(projected[0]).toBeCloseTo(110, 9);
    expect(projected[2]).toBeCloseTo(133.1, 9);
  });

  it("chains the tiers across the full 20 years", () => {
    const tiered: Assumptions = { ...flat, growthY1to5: 0.12, growthY6to10: 0.08, growthY11to20: 0.04 };
    const projected = projectSeries(100, 20, (year) => growthForYear(year, tiered));
    expect(projected[4]).toBeCloseTo(100 * 1.12 ** 5, 6);
    expect(projected[9]).toBeCloseTo(100 * 1.12 ** 5 * 1.08 ** 5, 6);
    expect(projected[19]).toBeCloseTo(100 * 1.12 ** 5 * 1.08 ** 5 * 1.04 ** 10, 6);
  });
});

describe("base selection", () => {
  it("averages the most recent N years", () => {
    expect(selectBase(company.fcfHistory, "latest", null)).toBe(100);
    expect(selectBase(company.fcfHistory, "avg3", null)).toBeCloseTo(90, 9);
    expect(selectBase(company.fcfHistory, "avg5", null)).toBeCloseTo(80, 9);
    expect(selectBase(company.fcfHistory, "manual", 42)).toBe(42);
  });

  it("is order-independent — history need not arrive sorted", () => {
    const shuffled = [...company.fcfHistory].reverse();
    expect(selectBase(shuffled, "latest", null)).toBe(100);
    expect(selectBase(shuffled, "avg3", null)).toBeCloseTo(90, 9);
  });
});

describe("dilution", () => {
  it("reduces per-share value by compounding the share count against the discount", () => {
    const diluted = dcf20(company, { ...flat, annualDilution: 0.02 });
    // Issuing shares at rate d is arithmetically identical to discounting at
    // (1+r)(1+d) − 1, so the closed form is an independent check on the code path.
    const effectiveRate = 1.1 * 1.02 - 1;
    const expected = (1 - (1 + effectiveRate) ** -20) / effectiveRate * 100;
    expect(diluted.valuePerShare).toBeCloseTo(expected, 6);
    expect(diluted.valuePerShare!).toBeLessThan(851.356372);
  });

  it("treats buybacks as the mirror image", () => {
    const buyback = dcf20(company, { ...flat, annualDilution: -0.02 });
    expect(buyback.valuePerShare!).toBeGreaterThan(851.356372);
  });
});

describe("net cash", () => {
  it("is excluded by default and added only on request", () => {
    expect(dcf20(company, flat).valuePerShare).toBeCloseTo(851.356372, 5);
    expect(dcf20(company, { ...flat, addNetCash: true }).valuePerShare).toBeCloseTo(901.356372, 5);
  });
});

describe("refusing to produce a number", () => {
  it("returns null rather than a negative valuation when the base FCF is negative", () => {
    const lossMaking: Fundamentals = {
      ...company,
      fcfHistory: [{ year: 2024, value: -15 }],
    };
    const result = dcf20(lossMaking, flat);
    expect(result.valuePerShare).toBeNull();
    expect(result.warning).toMatch(/negative/i);
  });

  it("returns null for P/E on negative earnings", () => {
    const lossMaking: Fundamentals = {
      ...company,
      netIncomeHistory: [{ year: 2024, value: -18 }],
    };
    const result = meanPE(lossMaking, flat);
    expect(result.valuePerShare).toBeNull();
    expect(result.warning).toMatch(/not positive/i);
  });
});

describe("blending", () => {
  const make = (id: ModelId, family: "cashflow" | "multiple", value: number): ModelResult => ({
    id, family, label: id, valuePerShare: value, formula: "",
  });

  it("takes the median", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it("gives each family one vote, so the flat median and family blend diverge", () => {
    const results = [
      make("dcf20", "cashflow", 100),
      make("terminalFcf", "cashflow", 110),
      make("dni20", "cashflow", 120),
      make("meanPE", "multiple", 200),
      make("meanPS", "multiple", 300),
    ];
    const all = new Set<ModelId>(["dcf20", "terminalFcf", "dni20", "meanPE", "meanPS"]);
    const out = blend(results, all);

    expect(out.cashflowMedian).toBe(110);
    expect(out.multipleMedian).toBe(250);
    expect(out.familyBlend).toBe(180); // median of [110, 250]
    expect(out.flatMedian).toBe(120);  // outvoted 3-2 by the cash-flow family
  });

  it("ignores disabled models and models that returned null", () => {
    const results = [
      make("dcf20", "cashflow", 100),
      { ...make("dni20", "cashflow", 0), valuePerShare: null },
      make("meanPE", "multiple", 300),
    ];
    const out = blend(results, new Set<ModelId>(["dcf20", "dni20"]));
    expect(out.usedModelIds).toEqual(["dcf20"]);
    expect(out.familyBlend).toBe(100);
  });
});

describe("verdict and cost basis", () => {
  it("computes margin of safety against an arbitrary basis", () => {
    const v = verdict(100, 80);
    expect(v.marginOfSafety).toBeCloseTo(0.2, 9);
    expect(v.priceToFairValue).toBeCloseTo(0.8, 9);
  });

  it("goes negative when the basis is above fair value", () => {
    expect(verdict(100, 125).marginOfSafety).toBeCloseTo(-0.25, 9);
  });

  it("nets option premium out of an assignment strike", () => {
    // Assigned at $119 having collected $4.20 → the real cost is $114.80.
    expect(effectiveBasis(119, 4.2)).toBeCloseTo(114.8, 9);
  });
});

describe("reverse DCF", () => {
  const tiered: Assumptions = { ...flat, growthY1to5: 0.12, growthY6to10: 0.08, growthY11to20: 0.04 };

  it("round-trips: solving for the price the model produced returns the growth that produced it", () => {
    const forward = dcf20(company, tiered).valuePerShare!;
    const back = reverseDcf(company, tiered, forward);
    expect(back.impliedGrowth).toBeCloseTo(0.12, 6);
  });

  it("implies higher growth at a higher price", () => {
    const low = reverseDcf(company, tiered, 800).impliedGrowth!;
    const high = reverseDcf(company, tiered, 1200).impliedGrowth!;
    expect(high).toBeGreaterThan(low);
  });

  it("says so instead of guessing when no growth rate reaches the price", () => {
    const out = reverseDcf(company, tiered, 1_000_000);
    expect(out.impliedGrowth).toBeNull();
    expect(out.reason).toMatch(/does not justify/);
  });
});

describe("sensitivity grid", () => {
  const tiered: Assumptions = { ...flat, growthY1to5: 0.12, growthY6to10: 0.08, growthY11to20: 0.04 };

  it("falls as the discount rate rises and climbs as growth rises", () => {
    const grid = sensitivityGrid(company, tiered, [0.08, 0.09, 0.1], [0.1, 0.12, 0.14], 100);
    const row = grid.rows[0]!;
    expect(row[0]!.valuePerShare!).toBeLessThan(row[2]!.valuePerShare!);

    const cheapMoney = grid.rows[0]![1]!.valuePerShare!;
    const dearMoney = grid.rows[2]![1]!.valuePerShare!;
    expect(dearMoney).toBeLessThan(cheapMoney);
  });

  it("reports each cell against the basis, not just in dollars", () => {
    const grid = sensitivityGrid(company, tiered, [0.09], [0.12], 100);
    const cell = grid.rows[0]![0]!;
    expect(cell.valueToBasis).toBeCloseTo(cell.valuePerShare! / 100, 9);
  });
});
