import type { Fundamentals, YearValue } from "../engine/types";
import { compactMoney } from "./format";
import { Field, NumberInput } from "./Inputs";

const MILLIONS = 1e6;

/** Fundamentals are entered in $ millions and stored in absolute dollars. */
function MillionsCell({ value, onChange }: { value: number | undefined; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      step={100}
      value={value === undefined ? "" : Number((value / MILLIONS).toFixed(3))}
      onChange={(e) => {
        const next = Number(e.target.value);
        if (Number.isFinite(next)) onChange(next * MILLIONS);
      }}
    />
  );
}

function upsert(history: YearValue[], year: number, value: number): YearValue[] {
  const next = history.some((item) => item.year === year)
    ? history.map((item) => (item.year === year ? { year, value } : item))
    : [...history, { year, value }];
  return next.sort((a, b) => a.year - b.year);
}

export function CompanyPanel({
  fundamentals, onChange,
}: {
  fundamentals: Fundamentals;
  onChange: (next: Fundamentals) => void;
}) {
  const patch = (partial: Partial<Fundamentals>) =>
    onChange({ ...fundamentals, ...partial, verified: partial.verified ?? fundamentals.verified });

  const years = [
    ...new Set([
      ...fundamentals.fcfHistory.map((h) => h.year),
      ...fundamentals.netIncomeHistory.map((h) => h.year),
      ...fundamentals.revenueHistory.map((h) => h.year),
    ]),
  ].sort((a, b) => a - b);

  const valueFor = (history: YearValue[], year: number) =>
    history.find((item) => item.year === year)?.value;

  const addYear = () => {
    const nextYear = years.length ? Math.max(...years) + 1 : new Date().getFullYear() - 1;
    patch({
      fcfHistory: upsert(fundamentals.fcfHistory, nextYear, 0),
      netIncomeHistory: upsert(fundamentals.netIncomeHistory, nextYear, 0),
      revenueHistory: upsert(fundamentals.revenueHistory, nextYear, 0),
    });
  };

  return (
    <div>
      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <Field label="Ticker">
          <input type="text" value={fundamentals.ticker} onChange={(e) => patch({ ticker: e.target.value })} />
        </Field>
        <NumberInput
          label="Current price"
          step={0.01}
          value={fundamentals.currentPrice}
          onChange={(currentPrice) => patch({ currentPrice })}
        />
        <NumberInput
          label="Diluted shares (M)"
          step={1}
          value={fundamentals.dilutedShares / MILLIONS}
          onChange={(v) => patch({ dilutedShares: v * MILLIONS })}
          hint={compactMoney(fundamentals.dilutedShares).replace("$", "")}
        />
        <NumberInput
          label="Book equity ($M)"
          step={100}
          value={fundamentals.bookValueEquity / MILLIONS}
          onChange={(v) => patch({ bookValueEquity: v * MILLIONS })}
          hint="Total common shareholders' equity"
        />
        <NumberInput
          label="Net cash ($M)"
          step={100}
          value={fundamentals.netCash / MILLIONS}
          onChange={(v) => patch({ netCash: v * MILLIONS })}
          hint="Cash + short-term investments − total debt. Negative = net debt."
        />
        <NumberInput
          label="Mean P/E"
          step={0.5}
          value={fundamentals.meanPE ?? 0}
          onChange={(meanPE) => patch({ meanPE: meanPE > 0 ? meanPE : null })}
        />
        <NumberInput
          label="Mean P/S"
          step={0.1}
          value={fundamentals.meanPS ?? 0}
          onChange={(meanPS) => patch({ meanPS: meanPS > 0 ? meanPS : null })}
        />
        <NumberInput
          label="Mean P/B"
          step={0.1}
          value={fundamentals.meanPB ?? 0}
          onChange={(meanPB) => patch({ meanPB: meanPB > 0 ? meanPB : null })}
        />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fiscal year</th>
              <th>Free cash flow ($M)</th>
              <th>Net income ($M)</th>
              <th>Revenue ($M)</th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <tr key={year}>
                <td>{year}</td>
                <td>
                  <MillionsCell
                    value={valueFor(fundamentals.fcfHistory, year)}
                    onChange={(v) => patch({ fcfHistory: upsert(fundamentals.fcfHistory, year, v) })}
                  />
                </td>
                <td>
                  <MillionsCell
                    value={valueFor(fundamentals.netIncomeHistory, year)}
                    onChange={(v) => patch({ netIncomeHistory: upsert(fundamentals.netIncomeHistory, year, v) })}
                  />
                </td>
                <td>
                  <MillionsCell
                    value={valueFor(fundamentals.revenueHistory, year)}
                    onChange={(v) => patch({ revenueHistory: upsert(fundamentals.revenueHistory, year, v) })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="spread" style={{ marginTop: 12 }}>
        <button onClick={addYear}>Add year</button>
        <label className="checkline">
          <input
            type="checkbox"
            checked={fundamentals.verified}
            onChange={(e) => patch({ verified: e.target.checked })}
          />
          <span>
            I have checked these figures against the filings
            <span className="hint" style={{ display: "block" }}>
              Free cash flow here means cash from operations minus capital expenditures.
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}
