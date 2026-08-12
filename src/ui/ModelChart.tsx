import type { ModelId, ModelResult } from "../engine/types";
import { money } from "./format";
import { useTooltip } from "./Tooltip";

/**
 * Model values against your basis.
 *
 * One series, so one hue and no legend box — the heading says what is plotted.
 * The comparison the chart exists to make is carried by two labelled reference
 * rules (your basis, and the blended fair value) rather than by colouring bars,
 * which would double-encode length as hue and make the eye do arithmetic.
 */
export function ModelChart({
  results, enabled, basis, blended, basisLabel,
}: {
  results: ModelResult[];
  enabled: Set<ModelId>;
  basis: number;
  blended: number | null;
  basisLabel: string;
}) {
  const tooltip = useTooltip();

  const values = results
    .filter((r) => r.valuePerShare !== null)
    .map((r) => r.valuePerShare as number);
  const max = Math.max(basis, blended ?? 0, ...values, 1) * 1.14;
  const pos = (value: number) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;

  return (
    <div>
      <div className="chart">
        {results.map((result) => {
          const isOn = enabled.has(result.id);
          const value = result.valuePerShare;
          return (
            <div className="bar-row" key={result.id}>
              <div className="bar-name" style={{ opacity: isOn ? 1 : 0.45 }}>
                {result.label}
              </div>
              <div className="bar-track">
                {value === null ? (
                  <span className="bar-null">not computable — see table</span>
                ) : (
                  <>
                    <div
                      className="bar"
                      style={{ width: pos(value), opacity: isOn ? 1 : 0.35 }}
                      onMouseMove={(e) =>
                        tooltip.show(e, (
                          <>
                            <div className="tooltip-title">{result.label}</div>
                            <div>{money(value)} per share</div>
                            <div style={{ color: "var(--text-secondary)", marginTop: 4 }}>
                              {value >= basis ? "Above" : "Below"} {basisLabel} of {money(basis)}
                            </div>
                          </>
                        ))
                      }
                      onMouseLeave={tooltip.hide}
                    />
                    <span className="bar-value" style={{ left: `calc(${pos(value)} + 8px)` }}>
                      {money(value)}
                    </span>
                  </>
                )}
                <div className="bar-rule" style={{ left: pos(basis) }} aria-hidden />
                {blended !== null ? (
                  <div className="bar-rule secondary" style={{ left: pos(blended) }} aria-hidden />
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rule-legend">
        <span><span className="rule-key" />{basisLabel} {money(basis)}</span>
        {blended !== null ? (
          <span><span className="rule-key secondary" />Blended fair value {money(blended)}</span>
        ) : null}
      </div>
      {tooltip.element}
    </div>
  );
}
