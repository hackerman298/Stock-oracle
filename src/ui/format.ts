export const money = (value: number, digits = 2): string =>
  `$${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

/** Compact form for big absolute figures: 53,100,000,000 → $53.1B */
export function compactMoney(value: number): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  return `${sign}$${abs.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export const percent = (rate: number, digits = 2): string => `${(rate * 100).toFixed(digits)}%`;

export const signedPercent = (rate: number, digits = 1): string =>
  `${rate >= 0 ? "+" : ""}${(rate * 100).toFixed(digits)}%`;

/**
 * Seven-step diverging scale keyed to fair value ÷ basis.
 * Blue = the model says it is worth more than you are paying. Red = less.
 * Steps are the validated ramp arms in styles.css; the band edges live here.
 */
export function ratioStep(ratio: number): string {
  if (ratio >= 1.5) return "cell-blue-3";
  if (ratio >= 1.15) return "cell-blue-2";
  if (ratio >= 1.02) return "cell-blue-1";
  if (ratio >= 0.98) return "cell-neutral";
  if (ratio >= 0.85) return "cell-red-1";
  if (ratio >= 0.5) return "cell-red-2";
  return "cell-red-3";
}

export const RATIO_LEGEND: { label: string; className: string }[] = [
  { label: "≥ 1.50", className: "cell-blue-3" },
  { label: "1.15", className: "cell-blue-2" },
  { label: "1.02", className: "cell-blue-1" },
  { label: "1.00", className: "cell-neutral" },
  { label: "0.98", className: "cell-red-1" },
  { label: "0.85", className: "cell-red-2" },
  { label: "< 0.50", className: "cell-red-3" },
];
