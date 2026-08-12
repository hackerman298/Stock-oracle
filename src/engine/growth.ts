import type { Assumptions, BaseSelection, YearValue } from "./types";

/**
 * Which growth tier applies to a given forecast year. Year 1 is the first
 * projected year, not the trailing year you started from.
 */
export function growthForYear(year: number, a: Assumptions): number {
  if (year <= 5) return a.growthY1to5;
  if (year <= 10) return a.growthY6to10;
  return a.growthY11to20;
}

/**
 * Compound `base` forward for `years` years. Returns the projected value for each
 * year, so result[0] is year 1 — already one year of growth above the base.
 */
export function projectSeries(
  base: number,
  years: number,
  growthFor: (year: number) => number,
): number[] {
  const out: number[] = [];
  let value = base;
  for (let year = 1; year <= years; year++) {
    value = value * (1 + growthFor(year));
    out.push(value);
  }
  return out;
}

/**
 * Pick the starting figure for a projection.
 *
 * This is the most consequential undocumented choice in every valuation tool of
 * this kind, which is why it is a visible input here rather than a hardcoded
 * `latest`. A cyclical or heavy-capex business can post a negative or freak
 * latest-year figure that a 20-year model then compounds into nonsense.
 *
 * History is oldest-first; averages take the most recent N years available.
 */
export function selectBase(
  history: YearValue[],
  selection: BaseSelection,
  manual: number | null,
): number | null {
  if (selection === "manual") return manual;
  if (history.length === 0) return null;

  const sorted = [...history].sort((a, b) => a.year - b.year);
  if (selection === "latest") return sorted[sorted.length - 1]!.value;

  const window = selection === "avg3" ? 3 : 5;
  const slice = sorted.slice(-window);
  const sum = slice.reduce((acc, item) => acc + item.value, 0);
  return sum / slice.length;
}

/** The most recent entry in a history series. */
export function latestOf(history: YearValue[]): number | null {
  if (history.length === 0) return null;
  return [...history].sort((a, b) => a.year - b.year)[history.length - 1]!.value;
}

/**
 * Mean of free cash flow divided by net income across the overlapping years.
 *
 * This is the honesty check on the DNI-20 model. Discounting net income is only
 * defensible as an FCF proxy when the two track each other — that is, when capex
 * is close to depreciation and working capital is not swinging. A ratio far from
 * 1.0 means DNI-20 is measuring something that never reaches shareholders.
 */
export function fcfToNetIncomeRatio(
  fcfHistory: YearValue[],
  netIncomeHistory: YearValue[],
): number | null {
  const incomeByYear = new Map(netIncomeHistory.map((item) => [item.year, item.value]));
  const ratios: number[] = [];
  for (const fcf of fcfHistory) {
    const income = incomeByYear.get(fcf.year);
    // Skip loss years: a ratio against negative earnings is not interpretable.
    if (income === undefined || income <= 0) continue;
    ratios.push(fcf.value / income);
  }
  if (ratios.length === 0) return null;
  return ratios.reduce((a, b) => a + b, 0) / ratios.length;
}
