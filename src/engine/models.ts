import { perShareStream, presentValue, terminalValue } from "./discount";
import { fcfToNetIncomeRatio, growthForYear, latestOf, projectSeries, selectBase } from "./growth";
import type { Assumptions, Fundamentals, ModelResult } from "./types";

export const FORECAST_YEARS = 20;

/** Percent helper for the formula strings shown in the UI. */
const pct = (rate: number) => `${(rate * 100).toFixed(2)}%`;

/**
 * Net cash expressed per share, added only when the user opts in.
 * Off by default — see the note on Assumptions.addNetCash.
 */
function netCashPerShare(f: Fundamentals, a: Assumptions): number {
  return a.addNetCash ? f.netCash / f.dilutedShares : 0;
}

/**
 * The shared skeleton of DCF-20 and DNI-20: compound a base figure through the
 * three growth tiers for 20 years, convert to per-share, discount at the cost of
 * equity, sum. No terminal value — which is a real assumption, not a conservative
 * default: it says the business is worth nothing in year 21.
 */
function discountedTwentyYear(
  base: number,
  f: Fundamentals,
  a: Assumptions,
): number {
  const projected = projectSeries(base, FORECAST_YEARS, (year) => growthForYear(year, a));
  const perShare = perShareStream(projected, f.dilutedShares, a.annualDilution);
  return presentValue(perShare, a.discountRate) + netCashPerShare(f, a);
}

export function dcf20(f: Fundamentals, a: Assumptions): ModelResult {
  const base = selectBase(f.fcfHistory, a.fcfBase, a.fcfBaseManual);
  const formula =
    `20 years of levered FCF grown ${pct(a.growthY1to5)} / ${pct(a.growthY6to10)} / ` +
    `${pct(a.growthY11to20)}, discounted at ${pct(a.discountRate)}. No terminal value.`;

  if (base === null) {
    return {
      id: "dcf20", label: "DCF-20", family: "cashflow", valuePerShare: null, formula,
      warning: "No free cash flow history to start from.",
    };
  }
  if (base <= 0) {
    return {
      id: "dcf20", label: "DCF-20", family: "cashflow", valuePerShare: null, formula,
      warning:
        `Base FCF is ${base < 0 ? "negative" : "zero"} (${base.toLocaleString()}). Compounding it ` +
        `for 20 years produces a meaningless number. Switch the FCF base to a longer ` +
        `average or a normalized figure.`,
    };
  }

  return {
    id: "dcf20", label: "DCF-20", family: "cashflow",
    valuePerShare: discountedTwentyYear(base, f, a),
    formula,
  };
}

export function dni20(f: Fundamentals, a: Assumptions): ModelResult {
  const base = selectBase(f.netIncomeHistory, a.incomeBase, a.incomeBaseManual);
  const formula =
    `20 years of net income grown ${pct(a.growthY1to5)} / ${pct(a.growthY6to10)} / ` +
    `${pct(a.growthY11to20)}, discounted at ${pct(a.discountRate)}. No terminal value.`;

  // Standing caveat: net income is not cash available to shareholders. It adds back
  // nothing for reinvestment and includes non-cash charges. This model is only a
  // proxy for FCF, and only when the two track each other.
  const ratio = fcfToNetIncomeRatio(f.fcfHistory, f.netIncomeHistory);
  const proxyWarning =
    ratio === null
      ? "Net income is not cash to shareholders. No profitable years available to check it against FCF."
      : Math.abs(ratio - 1) > 0.35
        ? `Net income is not cash to shareholders. FCF has averaged ${(ratio * 100).toFixed(0)}% ` +
          `of net income here, so this model is measuring earnings that never arrive as cash.`
        : `Net income is not cash to shareholders, but FCF has averaged ${(ratio * 100).toFixed(0)}% ` +
          `of it here, so it is behaving as a reasonable proxy.`;

  if (base === null) {
    return {
      id: "dni20", label: "DNI-20", family: "cashflow", valuePerShare: null, formula,
      warning: "No net income history to start from.",
    };
  }
  if (base <= 0) {
    return {
      id: "dni20", label: "DNI-20", family: "cashflow", valuePerShare: null, formula,
      warning: `Base net income is ${base < 0 ? "negative" : "zero"}. Nothing to compound.`,
    };
  }

  return {
    id: "dni20", label: "DNI-20", family: "cashflow",
    valuePerShare: discountedTwentyYear(base, f, a),
    formula, warning: proxyWarning,
  };
}

/**
 * Shorter explicit forecast plus a Gordon Growth tail.
 *
 * Worth knowing: this is not "DCF-20 plus a terminal value". It runs a shorter
 * window (default 10 years) and caps it with perpetual growth. Against a 20-year
 * explicit forecast at high growth rates it usually comes in LOWER, because the
 * perpetuity grows at the terminal rate rather than the tiered rates. That is the
 * likely explanation for StockOracle's Netflix terminal figure landing below its
 * DCF-20 figure.
 */
export function terminalFcf(f: Fundamentals, a: Assumptions): ModelResult {
  const base = selectBase(f.fcfHistory, a.fcfBase, a.fcfBaseManual);
  const n = a.terminalHorizonYears;
  const formula =
    `${n} years of levered FCF on the same growth tiers, then a perpetuity growing at ` +
    `${pct(a.terminalGrowth)}, all discounted at ${pct(a.discountRate)}.`;

  const fail = (warning: string): ModelResult => ({
    id: "terminalFcf", label: "Terminal FCF", family: "cashflow",
    valuePerShare: null, formula, warning,
  });

  if (base === null) return fail("No free cash flow history to start from.");
  if (base <= 0) return fail("Base FCF is not positive. Normalize the FCF base first.");
  if (a.discountRate <= a.terminalGrowth) {
    return fail(
      `Discount rate (${pct(a.discountRate)}) must exceed terminal growth ` +
      `(${pct(a.terminalGrowth)}). Otherwise the perpetuity is infinite.`,
    );
  }

  const projected = projectSeries(base, n, (year) => growthForYear(year, a));
  const perShare = perShareStream(projected, f.dilutedShares, a.annualDilution);
  const explicitPv = presentValue(perShare, a.discountRate);

  const finalPerShare = perShare[perShare.length - 1];
  if (finalPerShare === undefined) return fail("Forecast horizon must be at least 1 year.");

  const tv = terminalValue(finalPerShare, a.discountRate, a.terminalGrowth);
  if (tv === null) return fail("Terminal value undefined at these rates.");

  const tvPresentValue = tv / Math.pow(1 + a.discountRate, n);
  const value = explicitPv + tvPresentValue + netCashPerShare(f, a);

  const tvShare = tvPresentValue / (explicitPv + tvPresentValue);
  const warning =
    tvShare > 0.75
      ? `${(tvShare * 100).toFixed(0)}% of this value is the terminal perpetuity, so the ` +
        `answer is mostly an assumption about year ${n + 1} onward rather than a forecast.`
      : undefined;

  return { id: "terminalFcf", label: "Terminal FCF", family: "cashflow", valuePerShare: value, formula, warning };
}

/**
 * Historical mean multiples.
 *
 * The assumption is mean reversion: that the market will pay what it has paid
 * before. It breaks precisely when it matters most — a company whose business has
 * changed carries a mean multiple earned by a business that no longer exists.
 */
function meanMultipleModel(
  id: "meanPE" | "meanPS" | "meanPB",
  label: string,
  multiple: number | null,
  perShareMetric: number | null,
  metricName: string,
  f: Fundamentals,
): ModelResult {
  const formula =
    multiple === null || perShareMetric === null
      ? `Historical mean ${label.replace("Mean ", "")} × ${metricName}.`
      : `${multiple.toFixed(2)} × ${metricName} of $${perShareMetric.toFixed(2)}.`;

  const base: Omit<ModelResult, "valuePerShare"> = { id, label, family: "multiple", formula };

  if (multiple === null) {
    return { ...base, valuePerShare: null, warning: `No historical mean multiple supplied.` };
  }
  if (perShareMetric === null) {
    return { ...base, valuePerShare: null, warning: `No ${metricName} available.` };
  }
  if (perShareMetric <= 0) {
    return {
      ...base, valuePerShare: null,
      warning: `${metricName} is not positive, so this multiple is undefined.`,
    };
  }

  const lookback = f.multipleLookbackYears;
  return {
    ...base,
    valuePerShare: multiple * perShareMetric,
    warning:
      `Assumes the market returns to its ${lookback ? `${lookback}-year ` : ""}average multiple. ` +
      `Check that the business today still resembles the one that earned it.`,
  };
}

export function meanPE(f: Fundamentals, a: Assumptions): ModelResult {
  // Uses the same normalized income base as DNI-20, so a single freak year does
  // not drive the multiple models either.
  const income = selectBase(f.netIncomeHistory, a.incomeBase, a.incomeBaseManual);
  const eps = income === null ? null : income / f.dilutedShares;
  return meanMultipleModel("meanPE", "Mean P/E", f.meanPE, eps, "EPS", f);
}

export function meanPS(f: Fundamentals, _a: Assumptions): ModelResult {
  const revenue = latestOf(f.revenueHistory);
  const salesPerShare = revenue === null ? null : revenue / f.dilutedShares;
  return meanMultipleModel("meanPS", "Mean P/S", f.meanPS, salesPerShare, "revenue per share", f);
}

export function meanPB(f: Fundamentals, _a: Assumptions): ModelResult {
  const bookPerShare = f.bookValueEquity / f.dilutedShares;
  return meanMultipleModel("meanPB", "Mean P/B", f.meanPB, bookPerShare, "book value per share", f);
}

/** Every model, in display order. */
export function runAllModels(f: Fundamentals, a: Assumptions): ModelResult[] {
  return [
    dcf20(f, a),
    terminalFcf(f, a),
    dni20(f, a),
    meanPE(f, a),
    meanPS(f, a),
    meanPB(f, a),
  ];
}
