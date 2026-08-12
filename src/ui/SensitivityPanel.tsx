import { useState } from "react";
import type { SensitivityGrid } from "../engine/sensitivity";
import { money, percent, RATIO_LEGEND, ratioStep } from "./format";
import { useTooltip } from "./Tooltip";

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/**
 * DCF-20 across discount rate × years 1-5 growth.
 *
 * Diverging scale centred on "worth exactly what you are paying": blue means the
 * model values it above your basis, red below, neutral grey at parity. The point
 * of the form is that the boundary between blue and red is visible — you can see
 * at a glance how far the two assumptions have to move before the conclusion
 * flips, which is the thing a single point estimate hides.
 */
export function SensitivityPanel({
  grid, currentDiscountRate, currentGrowth, basisLabel,
}: {
  grid: SensitivityGrid;
  currentDiscountRate: number;
  currentGrowth: number;
  basisLabel: string;
}) {
  const [view, setView] = useState<"heatmap" | "table">("heatmap");
  const tooltip = useTooltip();

  const columns = `72px repeat(${grid.growths.length}, minmax(56px, 1fr))`;

  return (
    <div>
      <div className="spread" style={{ marginBottom: 12 }}>
        <p className="sub">
          DCF-20 value per share. Rows are the discount rate, columns are years 1-5 growth.
          Colour compares each cell to your {basisLabel.toLowerCase()} of {money(grid.basis)}.
        </p>
        <div className="btn-row">
          <button className={view === "heatmap" ? "active" : ""} onClick={() => setView("heatmap")}>
            Heatmap
          </button>
          <button className={view === "table" ? "active" : ""} onClick={() => setView("table")}>
            Table
          </button>
        </div>
      </div>

      {view === "heatmap" ? (
        <>
          <div className="table-wrap">
            <div style={{ minWidth: 520 }}>
              <div className="heat" style={{ gridTemplateColumns: columns }}>
                <div className="heat-head" />
                {grid.growths.map((growth) => (
                  <div className="heat-head" key={growth}>{percent(growth, 1)}</div>
                ))}

                {grid.rows.map((row, rowIndex) => {
                  const discountRate = grid.discountRates[rowIndex]!;
                  return [
                    <div className="heat-side" key={`side-${discountRate}`}>
                      {percent(discountRate, 1)}
                    </div>,
                    ...row.map((cell) => {
                      const isCurrent =
                        near(cell.discountRate, currentDiscountRate) && near(cell.growth, currentGrowth);
                      if (cell.valuePerShare === null || cell.valueToBasis === null) {
                        return (
                          <div
                            className={`heat-cell cell-neutral${isCurrent ? " current" : ""}`}
                            key={`${cell.discountRate}-${cell.growth}`}
                          >
                            —
                          </div>
                        );
                      }
                      return (
                        <div
                          key={`${cell.discountRate}-${cell.growth}`}
                          className={`heat-cell ${ratioStep(cell.valueToBasis)}${isCurrent ? " current" : ""}`}
                          onMouseMove={(e) =>
                            tooltip.show(e, (
                              <>
                                <div className="tooltip-title">{money(cell.valuePerShare!)} per share</div>
                                <div>Discount {percent(cell.discountRate)} · growth {percent(cell.growth)}</div>
                                <div style={{ color: "var(--text-secondary)", marginTop: 4 }}>
                                  {cell.valueToBasis!.toFixed(2)}× your {basisLabel.toLowerCase()}
                                  {isCurrent ? " · current assumptions" : ""}
                                </div>
                              </>
                            ))
                          }
                          onMouseLeave={tooltip.hide}
                        >
                          {money(cell.valuePerShare, 0)}
                        </div>
                      );
                    }),
                  ];
                })}
              </div>
            </div>
          </div>

          <div className="legend">
            <span className="legend-caption">Worth less than basis</span>
            {[...RATIO_LEGEND].reverse().map((entry) => (
              <div
                key={entry.className}
                className={`legend-swatch ${entry.className}`}
                title={`fair value ÷ basis ${entry.label}`}
              />
            ))}
            <span className="legend-caption">Worth more</span>
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            Outlined cell is your current assumptions. Values rounded to the dollar; the table
            view carries the same numbers.
          </p>
        </>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Discount rate</th>
                {grid.growths.map((growth) => (
                  <th key={growth}>{percent(growth, 1)} growth</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.rows.map((row, rowIndex) => (
                <tr key={grid.discountRates[rowIndex]}>
                  <td>{percent(grid.discountRates[rowIndex]!, 2)}</td>
                  {row.map((cell) => (
                    <td className="num" key={`${cell.discountRate}-${cell.growth}`}>
                      {cell.valuePerShare === null ? "—" : money(cell.valuePerShare)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tooltip.element}
    </div>
  );
}
