import type { ReverseCurvePoint, ReverseResult } from "../engine/reverse";
import { money, percent } from "./format";

/**
 * The reverse DCF.
 *
 * Every other model here asks "what is it worth?", which requires you to believe
 * a growth forecast. This one asks what forecast the price already contains, so
 * the only judgement left is whether that number is plausible. It is the one
 * output that does not need you to trust the model, because it only inverts it.
 *
 * Implied growth is conditional on the discount rate, so the curve is shown next
 * to the headline figure rather than a lone number pretending to be a fact.
 */
export function ReversePanel({
  result, curve, basis, basisLabel, growthY6to10, growthY11to20,
}: {
  result: ReverseResult;
  curve: ReverseCurvePoint[];
  basis: number;
  basisLabel: string;
  growthY6to10: number;
  growthY11to20: number;
}) {
  return (
    <div>
      <div className="hero" style={{ marginBottom: 18 }}>
        <div>
          <div className="hero-label">Growth the price implies</div>
          {result.impliedGrowth === null ? (
            <div className="stat-value" style={{ color: "var(--text-secondary)" }}>
              No solution
            </div>
          ) : (
            <div className="stat-value" style={{ fontSize: 34 }}>
              {percent(result.impliedGrowth, 1)}
            </div>
          )}
        </div>
        <p className="note" style={{ flex: "1 1 320px" }}>
          {result.impliedGrowth === null ? (
            result.reason
          ) : (
            <>
              At a {basisLabel.toLowerCase()} of <strong>{money(basis)}</strong>, DCF-20 only
              balances if free cash flow compounds at{" "}
              <strong>{percent(result.impliedGrowth, 1)} a year for five years</strong>, then
              tapers to {percent(growthY6to10, 1)} and {percent(growthY11to20, 1)} on the tiers
              you set. The question this tool cannot answer for you: is that a rate this business
              can actually deliver?
            </>
          )}
        </p>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>If the discount rate is…</th>
              {curve.map((point) => (
                <th key={point.discountRate}>{percent(point.discountRate, 1)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>…the price implies growth of</td>
              {curve.map((point) => (
                <td className="num" key={point.discountRate}>
                  {point.impliedGrowth === null ? "—" : percent(point.impliedGrowth, 1)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>
        A higher discount rate demands more growth to justify the same price. If the implied
        growth only looks reasonable at the low end of this row, the case depends on the
        discount rate rather than on the business.
      </p>
    </div>
  );
}
