import example from "../../data/EXAMPLE.json";
import intc from "../../data/INTC.json";
import type { Assumptions, Fundamentals, ModelId } from "../engine/types";

/**
 * Sample sheets. This is the exact JSON shape a future `npm run fetch TICKER`
 * would write, so the manual path and the automated path stay interchangeable.
 *
 * Two of them, deliberately. EXMPL is a healthy fictional business where every
 * model returns a number — it shows what the tool looks like working. INTC is
 * loss-making with deeply negative free cash flow, which is the more instructive
 * case: it shows the cash-flow models refusing to produce a figure rather than
 * compounding a negative base into confident nonsense.
 */
export const SAMPLES: Fundamentals[] = [example as Fundamentals, intc as Fundamentals];
export const SAMPLE: Fundamentals = SAMPLES[0]!;

/** An empty sheet, for entering a company by hand. */
export const BLANK: Fundamentals = {
  ticker: "",
  name: "",
  currentPrice: 0,
  dilutedShares: 0,
  fcfHistory: [],
  netIncomeHistory: [],
  revenueHistory: [],
  bookValueEquity: 0,
  netCash: 0,
  meanPE: null,
  meanPS: null,
  meanPB: null,
  multipleLookbackYears: null,
  asOf: new Date().toISOString().slice(0, 10),
  verified: false,
};

/**
 * Starting assumptions, roughly the tiering StockOracle appears to use.
 *
 * The discount rate default of 9% is a plain long-run equity cost of capital, not
 * a CAPM output. It is a knob, not a fact — which is what the sensitivity grid is
 * there to make obvious.
 */
export const DEFAULT_ASSUMPTIONS: Assumptions = {
  growthY1to5: 0.12,
  growthY6to10: 0.08,
  growthY11to20: 0.04,
  discountRate: 0.09,
  terminalGrowth: 0.025,
  terminalHorizonYears: 10,
  fcfBase: "avg5",
  fcfBaseManual: null,
  incomeBase: "avg5",
  incomeBaseManual: null,
  annualDilution: 0,
  addNetCash: false,
};

/**
 * DNI-20 starts switched off. It is in the bank for parity with StockOracle, but
 * discounting net income is not a cash-flow valuation and it should not silently
 * pull the blended number around. Switch it on deliberately, after checking the
 * FCF / net income ratio the results table reports.
 */
export const DEFAULT_ENABLED: ModelId[] = ["dcf20", "terminalFcf", "meanPE", "meanPS", "meanPB"];
