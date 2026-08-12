import { dcf20 } from "./models";
import type { Assumptions, Fundamentals } from "./types";

const GROWTH_FLOOR = -0.9;
const GROWTH_CEILING = 1.5;
const ITERATIONS = 120;

export interface ReverseResult {
  /** The Y1-5 growth rate that makes DCF-20 equal the target price. */
  impliedGrowth: number | null;
  reason?: string;
}

/**
 * Reverse DCF: instead of asking what the stock is worth, ask what the market is
 * already assuming.
 *
 * Solves for the years 1-5 growth rate that makes DCF-20 equal `targetPrice`,
 * holding the later tiers and the discount rate fixed. The output — "at this
 * price, you are being asked to believe X% growth for five years" — is the one
 * number here that does not require you to trust the model, because it only
 * inverts it.
 *
 * Bisection rather than Newton's method: value is monotonically increasing in
 * growth, so bisection cannot diverge or land on a spurious root. It is slower and
 * that is irrelevant at this size.
 */
export function reverseDcf(
  f: Fundamentals,
  a: Assumptions,
  targetPrice: number,
): ReverseResult {
  const valueAt = (growth: number): number | null =>
    dcf20(f, { ...a, growthY1to5: growth }).valuePerShare;

  const atFloor = valueAt(GROWTH_FLOOR);
  const atCeiling = valueAt(GROWTH_CEILING);

  if (atFloor === null || atCeiling === null) {
    return {
      impliedGrowth: null,
      reason: "DCF-20 cannot be computed with these inputs, so there is nothing to invert.",
    };
  }
  if (atCeiling < targetPrice) {
    return {
      impliedGrowth: null,
      reason:
        `Even ${(GROWTH_CEILING * 100).toFixed(0)}% growth for five years does not justify ` +
        `$${targetPrice.toFixed(2)} at a ${(a.discountRate * 100).toFixed(2)}% discount rate.`,
    };
  }
  if (atFloor > targetPrice) {
    return {
      impliedGrowth: null,
      reason:
        `The price is below what a ${(GROWTH_FLOOR * 100).toFixed(0)}% collapse in cash flow ` +
        `would justify. The market is pricing in something this model does not capture.`,
    };
  }

  let low = GROWTH_FLOOR;
  let high = GROWTH_CEILING;
  for (let i = 0; i < ITERATIONS; i++) {
    const mid = (low + high) / 2;
    const value = valueAt(mid);
    if (value === null) return { impliedGrowth: null, reason: "Model failed mid-solve." };
    if (value < targetPrice) low = mid;
    else high = mid;
  }
  return { impliedGrowth: (low + high) / 2 };
}

export interface ReverseCurvePoint {
  discountRate: number;
  impliedGrowth: number | null;
}

/**
 * Implied growth is conditional on the discount rate you assumed, so a single
 * number overstates what you know. This sweeps the rate and returns the curve.
 */
export function reverseDcfCurve(
  f: Fundamentals,
  a: Assumptions,
  targetPrice: number,
  discountRates: number[],
): ReverseCurvePoint[] {
  return discountRates.map((discountRate) => ({
    discountRate,
    impliedGrowth: reverseDcf(f, { ...a, discountRate }, targetPrice).impliedGrowth,
  }));
}
