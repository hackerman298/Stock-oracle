import type { BlendResult, ModelId, ModelResult, Verdict } from "./types";

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * Blend the model bank into one number.
 *
 * A flat median across all six models has a structural flaw: three of them are
 * variants of the same cash-flow forecast and three are variants of the same
 * mean-reversion assumption. They are not six independent opinions, so a flat
 * median mostly reports which family has more members enabled.
 *
 * `familyBlend` takes the median within each family first, then averages the two
 * family medians — so the cash-flow view and the multiples view each get one vote
 * regardless of how many models are switched on. `flatMedian` is kept alongside it
 * so the difference between the two is visible rather than hidden.
 */
export function blend(results: ModelResult[], enabled: Set<ModelId>): BlendResult {
  const usable = results.filter(
    (r) => enabled.has(r.id) && r.valuePerShare !== null && Number.isFinite(r.valuePerShare),
  );

  const valuesIn = (family: "cashflow" | "multiple") =>
    usable.filter((r) => r.family === family).map((r) => r.valuePerShare as number);

  const cashflowMedian = median(valuesIn("cashflow"));
  const multipleMedian = median(valuesIn("multiple"));

  const familyMedians = [cashflowMedian, multipleMedian].filter(
    (v): v is number => v !== null,
  );

  return {
    familyBlend: familyMedians.length === 0 ? null : median(familyMedians),
    flatMedian: median(usable.map((r) => r.valuePerShare as number)),
    cashflowMedian,
    multipleMedian,
    usedModelIds: usable.map((r) => r.id),
  };
}

/**
 * Judge a price against a fair value.
 *
 * `basis` is deliberately a parameter rather than the market price. If you were
 * assigned stock through a put, your real cost is the strike minus the premium you
 * collected, and that is the number the margin of safety should be measured from.
 * Same when you are deciding which strike is a sane place to be assigned.
 */
export function verdict(fairValue: number, basis: number): Verdict {
  return {
    basis,
    fairValue,
    marginOfSafety: (fairValue - basis) / fairValue,
    priceToFairValue: basis / fairValue,
  };
}

/** Effective cost basis after option premium. Strike minus premium received. */
export function effectiveBasis(strike: number, premiumPerShare: number): number {
  return strike - premiumPerShare;
}
