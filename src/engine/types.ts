/**
 * Units contract for the whole engine. Break these and every number downstream is wrong.
 *
 *   - Money is ABSOLUTE dollars. Not millions, not billions. 53_100_000_000, not 53_100.
 *   - Rates are DECIMALS. 0.09 means 9%. Never 9.
 *   - Anything denominated per-share has a name ending in `PerShare`.
 *   - Free cash flow is LEVERED: cash from operations minus capital expenditures.
 *     It is already net of interest paid, so it belongs to equity holders, and the
 *     matching discount rate is COST OF EQUITY — not WACC. See README, "Levered vs
 *     unlevered", for why mixing these double-counts the debt.
 */

export type YearValue = {
  /** Fiscal year, e.g. 2024. */
  year: number;
  value: number;
};

export interface Fundamentals {
  ticker: string;
  name: string;
  /** Most recent market price per share. The default comparison basis. */
  currentPrice: number;
  /** Diluted weighted-average shares outstanding, latest reported period. */
  dilutedShares: number;
  /** Levered FCF = cash from operations − capital expenditures, oldest year first. */
  fcfHistory: YearValue[];
  netIncomeHistory: YearValue[];
  revenueHistory: YearValue[];
  /** Total common shareholders' equity from the latest balance sheet. */
  bookValueEquity: number;
  /** Cash + short-term investments − total debt. Negative means net debt. */
  netCash: number;
  /** The stock's own historical average multiples. null when not meaningful. */
  meanPE: number | null;
  meanPS: number | null;
  meanPB: number | null;
  /** How many years the mean multiples average over. Shown in the UI as context. */
  multipleLookbackYears: number | null;
  /** ISO date the figures were pulled or entered. */
  asOf: string;
  /**
   * False until a human has checked these numbers against filings. The UI shows a
   * banner while this is false — placeholder data producing confident-looking
   * output is the main way a tool like this misleads you.
   */
  verified: boolean;
  notes?: string;
}

/** Which historical figure seeds the projection. */
export type BaseSelection = "latest" | "avg3" | "avg5" | "manual";

export interface Assumptions {
  /** Tiered growth. Years 1-5, 6-10, 11-20. Decimals. */
  growthY1to5: number;
  growthY6to10: number;
  growthY11to20: number;
  /** Cost of equity, because the cash flows are levered. */
  discountRate: number;
  /** Perpetual growth after the explicit window, terminal model only. */
  terminalGrowth: number;
  /** Explicit forecast years before the terminal value kicks in. */
  terminalHorizonYears: number;
  fcfBase: BaseSelection;
  fcfBaseManual: number | null;
  incomeBase: BaseSelection;
  incomeBaseManual: number | null;
  /** Annual change in share count. 0.02 = 2% dilution a year. Negative = buybacks. */
  annualDilution: number;
  /**
   * Add net cash as a non-operating asset. Off by default: levered FCF already
   * reflects the debt service, and interest income on the cash is already inside
   * net income, so adding the full balance double-counts to some degree.
   */
  addNetCash: boolean;
}

export type ModelId = "dcf20" | "dni20" | "terminalFcf" | "meanPE" | "meanPS" | "meanPB";

/**
 * Cash-flow models share one forecast and one discount rate, so they move together.
 * Multiple models share a mean-reversion assumption, so they move together too.
 * The blend uses these families to stop the median becoming a headcount vote
 * between two correlated groups.
 */
export type ModelFamily = "cashflow" | "multiple";

export interface ModelResult {
  id: ModelId;
  label: string;
  family: ModelFamily;
  /** null when the model cannot produce a defensible number for these inputs. */
  valuePerShare: number | null;
  /** Plain-English formula, shown in the UI so nothing is a black box. */
  formula: string;
  /** Why the value is null, or why to distrust it even though it computed. */
  warning?: string;
}

export interface BlendResult {
  /** Median of the two family medians. The headline number. */
  familyBlend: number | null;
  /** Flat median across every enabled model, for comparison. */
  flatMedian: number | null;
  cashflowMedian: number | null;
  multipleMedian: number | null;
  usedModelIds: ModelId[];
}

export interface Verdict {
  /** The price this is judged against — market price, or your own cost basis. */
  basis: number;
  fairValue: number;
  /** (fairValue − basis) / fairValue. Positive means the basis is below fair value. */
  marginOfSafety: number;
  /** basis / fairValue. Below 1.0 means you are paying less than fair value. */
  priceToFairValue: number;
}
