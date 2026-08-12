/**
 * Discounting. Small enough to read in one sitting, which is the point — an
 * off-by-one in the exponent here shifts every output by roughly the discount
 * rate and is invisible in the UI. See engine.test.ts for the golden numbers
 * that pin it down.
 */

/** Present value of 1 dollar received at the end of year `year`. Year 1 → 1/(1+r). */
export function discountFactor(rate: number, year: number): number {
  return 1 / Math.pow(1 + rate, year);
}

/**
 * Present value of a stream where cashflows[0] arrives at the end of year 1.
 * End-of-year convention throughout — no mid-year adjustment.
 */
export function presentValue(cashflows: number[], rate: number): number {
  return cashflows.reduce(
    (sum, cashflow, index) => sum + cashflow * discountFactor(rate, index + 1),
    0,
  );
}

/**
 * Share count in a future year, given a constant annual change.
 * Dilution is a real transfer away from existing holders: a company issuing 2% a
 * year for 20 years hands about a third of the business to somebody else.
 */
export function sharesInYear(shares: number, annualDilution: number, year: number): number {
  return shares * Math.pow(1 + annualDilution, year);
}

/**
 * Convert a stream of company-level cash flows into per-share cash flows,
 * accounting for the share count changing over the forecast.
 */
export function perShareStream(
  cashflows: number[],
  shares: number,
  annualDilution: number,
): number[] {
  return cashflows.map((cashflow, index) => cashflow / sharesInYear(shares, annualDilution, index + 1));
}

/**
 * Gordon Growth terminal value, measured at the end of year n.
 *
 * Returns null when the discount rate does not exceed terminal growth — the
 * formula divides by (r − g) and produces a negative or explosive number that
 * looks like a valuation but is an artifact. Callers must surface the null
 * rather than substituting a fallback.
 */
export function terminalValue(
  finalYearCashflow: number,
  discountRate: number,
  terminalGrowth: number,
): number | null {
  if (discountRate <= terminalGrowth) return null;
  return (finalYearCashflow * (1 + terminalGrowth)) / (discountRate - terminalGrowth);
}
