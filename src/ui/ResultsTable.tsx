import type { ModelId, ModelResult } from "../engine/types";
import { money, signedPercent } from "./format";

/**
 * The model bank in full: value, the formula that produced it, and the reason to
 * distrust it. The formula column is the whole difference between this and a
 * proprietary blended number — nothing here is unexplained.
 */
export function ResultsTable({
  results, enabled, onToggle, basis, basisLabel,
}: {
  results: ModelResult[];
  enabled: Set<ModelId>;
  onToggle: (id: ModelId) => void;
  basis: number;
  basisLabel: string;
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>In blend</th>
            <th>Model</th>
            <th>Value / share</th>
            <th>vs {basisLabel.toLowerCase()}</th>
            <th>How it is computed</th>
          </tr>
        </thead>
        <tbody>
          {results.map((result) => {
            const isOn = enabled.has(result.id);
            const value = result.valuePerShare;
            const upside = value === null || basis <= 0 ? null : value / basis - 1;
            return (
              <tr key={result.id} className={isOn ? "" : "disabled"}>
                <td>
                  <input
                    type="checkbox"
                    checked={isOn}
                    disabled={value === null}
                    onChange={() => onToggle(result.id)}
                    aria-label={`Include ${result.label} in the blend`}
                  />
                </td>
                <td>
                  <div style={{ fontWeight: 550 }}>{result.label}</div>
                  <div className="muted">
                    {result.family === "cashflow" ? "Cash-flow family" : "Multiple family"}
                  </div>
                </td>
                <td className="num" style={{ fontWeight: 550 }}>
                  {value === null ? "—" : money(value)}
                </td>
                <td className="num">
                  {upside === null ? (
                    "—"
                  ) : (
                    <span className={upside >= 0 ? "delta-good" : "delta-bad"}>
                      {signedPercent(upside)}
                    </span>
                  )}
                </td>
                <td>
                  <div className="formula">{result.formula}</div>
                  {result.warning ? <div className="warn">{result.warning}</div> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
