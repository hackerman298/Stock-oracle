import { useEffect, useMemo, useState } from "react";
import {
  axisAround, blend, effectiveBasis, reverseDcf, reverseDcfCurve,
  runAllModels, sensitivityGrid, verdict,
} from "./engine";
import type { Assumptions, BaseSelection, Fundamentals, ModelId } from "./engine/types";
import { BLANK, DEFAULT_ASSUMPTIONS, DEFAULT_ENABLED, SAMPLE, SAMPLES } from "./data/defaults";
import { CompanyPanel } from "./ui/CompanyPanel";
import { NumberInput, PercentInput } from "./ui/Inputs";
import { ModelChart } from "./ui/ModelChart";
import { ResultsTable } from "./ui/ResultsTable";
import { ReversePanel } from "./ui/ReversePanel";
import { SensitivityPanel } from "./ui/SensitivityPanel";
import { compactMoney, money, percent, signedPercent } from "./ui/format";

const BASE_OPTIONS: { value: BaseSelection; label: string }[] = [
  { value: "latest", label: "Latest year" },
  { value: "avg3", label: "3-year average" },
  { value: "avg5", label: "5-year average" },
  { value: "manual", label: "Manual" },
];

type BasisMode = "market" | "assignment";

export default function App() {
  const [fundamentals, setFundamentals] = useState<Fundamentals>(SAMPLE);
  const [assumptions, setAssumptions] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const [enabled, setEnabled] = useState<Set<ModelId>>(new Set(DEFAULT_ENABLED));
  const [basisMode, setBasisMode] = useState<BasisMode>("market");
  const [strike, setStrike] = useState(119);
  const [premium, setPremium] = useState(0);
  const [theme, setTheme] = useState<"system" | "dark" | "light">("system");

  const set = (partial: Partial<Assumptions>) => setAssumptions((prev) => ({ ...prev, ...partial }));

  const basis =
    basisMode === "assignment" ? effectiveBasis(strike, premium) : fundamentals.currentPrice;
  const basisLabel = basisMode === "assignment" ? "Effective basis" : "Market price";

  const results = useMemo(() => runAllModels(fundamentals, assumptions), [fundamentals, assumptions]);
  const blended = useMemo(() => blend(results, enabled), [results, enabled]);

  const grid = useMemo(
    () =>
      sensitivityGrid(
        fundamentals,
        assumptions,
        axisAround(assumptions.discountRate, 0.01, 2),
        axisAround(assumptions.growthY1to5, 0.025, 2),
        basis,
      ),
    [fundamentals, assumptions, basis],
  );

  const reverse = useMemo(
    () => reverseDcf(fundamentals, assumptions, basis),
    [fundamentals, assumptions, basis],
  );
  const reverseCurve = useMemo(
    () => reverseDcfCurve(fundamentals, assumptions, basis, axisAround(assumptions.discountRate, 0.01, 2)),
    [fundamentals, assumptions, basis],
  );

  const call = blended.familyBlend === null ? null : verdict(blended.familyBlend, basis);

  const toggle = (id: ModelId) =>
    setEnabled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <div className="app">
      <div className="topbar">
        <div>
          <h1>{fundamentals.ticker || "—"} · intrinsic value</h1>
          <p className="sub">
            {fundamentals.name || "Unnamed company"} · figures as of {fundamentals.asOf}
          </p>
        </div>
        <div className="btn-row">
          {(["system", "light", "dark"] as const).map((option) => (
            <button key={option} className={theme === option ? "active" : ""} onClick={() => setTheme(option)}>
              {option}
            </button>
          ))}
        </div>
      </div>

      {!fundamentals.verified ? (
        <div className="banner">
          <span className="banner-icon" aria-hidden>▲</span>
          <div>
            <strong>These figures have not been checked against filings.</strong>
            <p className="sub" style={{ marginTop: 2 }}>
              {fundamentals.notes ??
                "Enter verified fundamentals before treating any number here as a valuation."}
            </p>
          </div>
        </div>
      ) : null}

      {/* ── Headline ─────────────────────────────────────────────────────── */}
      <div className="card">
        <div className="hero">
          <div>
            <div className="hero-label">Blended fair value</div>
            <div className="hero-figure">
              {blended.familyBlend === null ? "—" : money(blended.familyBlend)}
            </div>
          </div>
          <div>
            <div className="hero-label">Margin of safety</div>
            <div className={`stat-value ${call && call.marginOfSafety >= 0 ? "delta-good" : "delta-bad"}`}>
              {call === null ? "—" : signedPercent(call.marginOfSafety)}
            </div>
          </div>
          <div>
            <div className="hero-label">Price ÷ fair value</div>
            <div className="stat-value">{call === null ? "—" : `${call.priceToFairValue.toFixed(2)}×`}</div>
          </div>
          <div>
            <div className="hero-label">{basisLabel}</div>
            <div className="stat-value">{money(basis)}</div>
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--gridline)", marginTop: 18, paddingTop: 16 }}>
          <div className="spread" style={{ marginBottom: 12 }}>
            <h2>Judge it against</h2>
            <div className="btn-row">
              <button className={basisMode === "market" ? "active" : ""} onClick={() => setBasisMode("market")}>
                Market price
              </button>
              <button
                className={basisMode === "assignment" ? "active" : ""}
                onClick={() => setBasisMode("assignment")}
              >
                If assigned
              </button>
            </div>
          </div>
          {basisMode === "assignment" ? (
            <>
              <div className="grid grid-3">
                <NumberInput label="Strike" step={0.5} value={strike} onChange={setStrike} />
                <NumberInput
                  label="Premium collected / share"
                  step={0.05}
                  value={premium}
                  onChange={setPremium}
                />
                <div className="field">
                  <label>Effective cost basis</label>
                  <div className="stat-value" style={{ fontSize: 20 }}>{money(basis)}</div>
                  <span className="hint">strike − premium</span>
                </div>
              </div>
              <p className="note" style={{ marginTop: 12 }}>
                Assignment is only a problem if the business is not worth owning at what it
                actually cost you. Everything below is now measured from {money(basis)} rather
                than the market price — the margin of safety, the sensitivity colours, and the
                growth the price implies.
              </p>
            </>
          ) : (
            <p className="note">
              Measured against the last price, {money(fundamentals.currentPrice)}. Switch to
              <strong> If assigned</strong> to judge a put strike or a covered-call position
              from your real cost basis instead.
            </p>
          )}
        </div>
      </div>

      {/* ── Model bank ───────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-head">
          <h2>The model bank</h2>
          <p className="sub">
            Each model's value per share. Untick one to drop it from the blend.
          </p>
        </div>
        <ModelChart
          results={results}
          enabled={enabled}
          basis={basis}
          blended={blended.familyBlend}
          basisLabel={basisLabel}
        />
        <div style={{ marginTop: 18 }}>
          <ResultsTable
            results={results}
            enabled={enabled}
            onToggle={toggle}
            basis={basis}
            basisLabel={basisLabel}
          />
        </div>
        <p className="note" style={{ marginTop: 14 }}>
          Blend: median of the cash-flow family ({blended.cashflowMedian === null ? "—" : money(blended.cashflowMedian)})
          and the multiple family ({blended.multipleMedian === null ? "—" : money(blended.multipleMedian)}),
          averaged. A flat median across every enabled model would give{" "}
          {blended.flatMedian === null ? "—" : money(blended.flatMedian)} — it differs because the
          cash-flow models are variants of one forecast rather than independent opinions, so a
          flat median lets the larger family outvote the smaller one.
        </p>
      </div>

      {/* ── Assumptions ──────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-head">
          <h2>Assumptions</h2>
          <p className="sub">Every model above reads from these. Nothing is fixed.</p>
        </div>
        <div className="grid grid-4">
          <PercentInput
            label="Growth, years 1-5"
            value={assumptions.growthY1to5}
            onChange={(growthY1to5) => set({ growthY1to5 })}
            hint="Usually seeded from analyst consensus"
          />
          <PercentInput
            label="Growth, years 6-10"
            value={assumptions.growthY6to10}
            onChange={(growthY6to10) => set({ growthY6to10 })}
          />
          <PercentInput
            label="Growth, years 11-20"
            value={assumptions.growthY11to20}
            onChange={(growthY11to20) => set({ growthY11to20 })}
          />
          <PercentInput
            label="Discount rate"
            value={assumptions.discountRate}
            onChange={(discountRate) => set({ discountRate })}
            hint="Cost of equity — the cash flows are levered"
          />
          <PercentInput
            label="Terminal growth"
            value={assumptions.terminalGrowth}
            onChange={(terminalGrowth) => set({ terminalGrowth })}
            hint="Terminal FCF model only"
          />
          <NumberInput
            label="Terminal horizon (years)"
            value={assumptions.terminalHorizonYears}
            onChange={(terminalHorizonYears) => set({ terminalHorizonYears })}
            hint="Explicit years before the perpetuity"
          />
          <PercentInput
            label="Annual dilution"
            value={assumptions.annualDilution}
            onChange={(annualDilution) => set({ annualDilution })}
            step={0.25}
            hint="Share count change per year. Negative for buybacks."
          />
          <div className="field">
            <label>FCF base</label>
            <select
              value={assumptions.fcfBase}
              onChange={(e) => set({ fcfBase: e.target.value as BaseSelection })}
            >
              {BASE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <span className="hint">
              What the 20 years are compounded from. The most consequential input here.
            </span>
          </div>
          {assumptions.fcfBase === "manual" ? (
            <NumberInput
              label="Manual FCF base ($M)"
              step={100}
              value={(assumptions.fcfBaseManual ?? 0) / 1e6}
              onChange={(v) => set({ fcfBaseManual: v * 1e6 })}
            />
          ) : null}
          <div className="field">
            <label>Net income base</label>
            <select
              value={assumptions.incomeBase}
              onChange={(e) => set({ incomeBase: e.target.value as BaseSelection })}
            >
              {BASE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <span className="hint">Feeds DNI-20 and Mean P/E.</span>
          </div>
          {assumptions.incomeBase === "manual" ? (
            <NumberInput
              label="Manual income base ($M)"
              step={100}
              value={(assumptions.incomeBaseManual ?? 0) / 1e6}
              onChange={(v) => set({ incomeBaseManual: v * 1e6 })}
            />
          ) : null}
        </div>
        <label className="checkline" style={{ marginTop: 16 }}>
          <input
            type="checkbox"
            checked={assumptions.addNetCash}
            onChange={(e) => set({ addNetCash: e.target.checked })}
          />
          <span>
            Add net cash of {compactMoney(fundamentals.netCash)} as a non-operating asset
            <span className="hint" style={{ display: "block" }}>
              Off by default. The cash flows here are levered — already net of interest paid —
              so adding the full balance on top double-counts to some degree.
            </span>
          </span>
        </label>
      </div>

      {/* ── Sensitivity ──────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-head">
          <h2>Sensitivity — discount rate × years 1-5 growth</h2>
          <p className="sub">
            A 20-year DCF is very nearly a function of these two numbers, and neither is
            observable. If the conclusion does not survive this grid, it was never a conclusion.
          </p>
        </div>
        <SensitivityPanel
          grid={grid}
          currentDiscountRate={assumptions.discountRate}
          currentGrowth={assumptions.growthY1to5}
          basisLabel={basisLabel}
        />
      </div>

      {/* ── Reverse DCF ──────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-head">
          <h2>Reverse DCF — what the price already assumes</h2>
        </div>
        <ReversePanel
          result={reverse}
          curve={reverseCurve}
          basis={basis}
          basisLabel={basisLabel}
          growthY6to10={assumptions.growthY6to10}
          growthY11to20={assumptions.growthY11to20}
        />
      </div>

      {/* ── Data entry ───────────────────────────────────────────────────── */}
      <div className="card">
        <div className="spread card-head">
          <div>
            <h2>Fundamentals</h2>
            <p className="sub">Entered in $ millions. Stored and computed in absolute dollars.</p>
          </div>
          <div className="btn-row">
            {SAMPLES.map((sample) => (
              <button
                key={sample.ticker}
                className={fundamentals.ticker === sample.ticker ? "active" : ""}
                onClick={() => setFundamentals(sample)}
              >
                {sample.ticker}
              </button>
            ))}
            <button onClick={() => setFundamentals({ ...BLANK, ticker: "" })}>Clear</button>
          </div>
        </div>
        <CompanyPanel fundamentals={fundamentals} onChange={setFundamentals} />
      </div>

      <p className="muted" style={{ marginTop: 24 }}>
        Discount rate {percent(assumptions.discountRate)} · growth tiers{" "}
        {percent(assumptions.growthY1to5, 1)} / {percent(assumptions.growthY6to10, 1)} /{" "}
        {percent(assumptions.growthY11to20, 1)} · every formula is in{" "}
        <code>src/engine/</code>, and every number above comes from it.
      </p>
    </div>
  );
}
