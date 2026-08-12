import { dcf20 } from "./models";
import type { Assumptions, Fundamentals } from "./types";

export interface SensitivityCell {
  discountRate: number;
  growth: number;
  valuePerShare: number | null;
  /** valuePerShare / basis. Above 1.0 means the model says it is worth more than the basis. */
  valueToBasis: number | null;
}

export interface SensitivityGrid {
  discountRates: number[];
  growths: number[];
  /** rows[discountRateIndex][growthIndex] */
  rows: SensitivityCell[][];
  basis: number;
}

/** Symmetric ticks around a centre value, e.g. centre 0.09 ± 2 steps of 0.01. */
export function axisAround(centre: number, step: number, stepsEachSide: number): number[] {
  const out: number[] = [];
  for (let i = -stepsEachSide; i <= stepsEachSide; i++) {
    out.push(centre + i * step);
  }
  return out;
}

/**
 * DCF-20 value across discount rate × years 1-5 growth.
 *
 * This grid is the honest centrepiece of the tool. A 20-year discounted cash flow
 * is very nearly a function of these two knobs alone, and neither is observable —
 * they are both opinions. Seeing the value swing across a plausible range of both
 * is worth more than any single point estimate, because it shows whether a
 * conclusion survives a reasonable disagreement or evaporates on contact with one.
 *
 * DCF-20 is used as the base model deliberately: with no terminal value it has no
 * (r − g) denominator, so no cell blows up or flips sign as an artifact.
 */
export function sensitivityGrid(
  f: Fundamentals,
  a: Assumptions,
  discountRates: number[],
  growths: number[],
  basis: number,
): SensitivityGrid {
  const rows = discountRates.map((discountRate) =>
    growths.map((growth): SensitivityCell => {
      const value = dcf20(f, { ...a, discountRate, growthY1to5: growth }).valuePerShare;
      return {
        discountRate,
        growth,
        valuePerShare: value,
        valueToBasis: value === null || basis <= 0 ? null : value / basis,
      };
    }),
  );
  return { discountRates, growths, rows, basis };
}
