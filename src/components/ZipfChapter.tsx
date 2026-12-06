import React, { useState } from "react";
import type { ZipfAnalysis, ZipfPoint } from "../lib/statsEngine";

interface Props {
  zipf: ZipfAnalysis;
}

function fmtUsd(v: number): string {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  return `$${(v / 1e3).toFixed(0)}K`;
}

export const ZipfChapter: React.FC<Props> = ({ zipf }) => {
  const [hovered, setHovered] = useState<ZipfPoint | null>(null);
  const pts = zipf.points;

  if (pts.length < 3) {
    return <div className="plate">Computing live Solana Zipf power-law regression...</div>;
  }

  // Log-Log SVG Scatter Geometry
  const W = 740;
  const H = 330;
  const padL = 68;
  const padR = 26;
  const padT = 20;
  const padB = 42;
  const pW = W - padL - padR;
  const pH = H - padT - padB;

  const minX = 0; // ln(1)
  const maxX = Math.log(Math.max(10, pts.length));
  const logCaps = pts.map((p) => p.logCap);
  const minY = Math.min(...logCaps) - 0.35;
  const maxY = Math.max(...logCaps) + 0.35;

  const toX = (lx: number) => padL + ((lx - minX) / Math.max(0.01, maxX - minX)) * pW;
  const toY = (ly: number) => padT + pH - ((ly - minY) / Math.max(0.01, maxY - minY)) * pH;

  // Fitted OLS line endpoints
  const lineY1 = zipf.intercept - zipf.alpha * minX;
  const lineY2 = zipf.intercept - zipf.alpha * maxX;

  // Pick non-overlapping key ranks to label cleanly on the scatter
  const labelRanks = new Set([1, 2, 4, 8, 15, 25, Math.min(40, pts.length)]);
  const outliers = [...pts]
    .slice(2)
    .sort((a, b) => Math.abs(b.residualPct) - Math.abs(a.residualPct))
    .slice(0, 8);

  const active = hovered || pts[0];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Executive Empirical Findings Callout */}
      <div className="findings-banner">
        <strong>Empirical Finding:</strong> Across the top <strong>{pts.length}</strong> live Solana ecosystem tokens ({fmtUsd(zipf.totalMcapUsd)} combined cap),
        market value follows a steep Zipf power law with slope <strong className="mono">α = {zipf.alpha}</strong> (
        <strong className="mono">R² = {(zipf.rSquared * 100).toFixed(1)}%</strong>, Gini <strong className="mono">{zipf.gini.toFixed(2)}</strong>).
        Just <strong>{zipf.pareto80Count}</strong> asset{zipf.pareto80Count === 1 ? "" : "s"} account for 80% of total capitalization, while the{" "}
        <strong>{Math.max(0, pts.length - 10)}-token long tail</strong> (Ranks #11–#{pts.length}) holds{" "}
        <strong className="mono">{zipf.longTailSharePct}%</strong> of market cap.
      </div>

      {/* KPI Tiles */}
      <div className="kpi-row">
        <div className="kpi-tile">
          <div className="kpi-label">Zipf Slope (α)</div>
          <div className="kpi-val mono teal-txt">{zipf.alpha}</div>
          <div className="kpi-note">Steeper α = heavier top-end skew</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Power-Law Fit (R²)</div>
          <div className="kpi-val mono">{(zipf.rSquared * 100).toFixed(1)}%</div>
          <div className="kpi-note">Log-log OLS variance explained</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Gini Concentration</div>
          <div className="kpi-val mono claret-txt">{zipf.gini.toFixed(3)}</div>
          <div className="kpi-note">0 = equal, 1 = winner-take-all</div>
        </div>
        <div className="kpi-tile">
          <div className="kpi-label">Top-3 Share / Long Tail</div>
          <div className="kpi-val mono">
            {zipf.top3SharePct}% / {zipf.longTailSharePct}%
          </div>
          <div className="kpi-note">Ranks #1–3 vs Ranks #11–{pts.length}</div>
        </div>
      </div>

      {/* Main Chart Plate + Residual Outliers Table */}
      <div className="grid-main">
        <div className="plate">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
            <div>
              <h3 className="serif" style={{ fontSize: 22, margin: 0 }}>
                Figure 1. Solana Ecosystem Zipf Rank-Size Law (Log-Log)
              </h3>
              <div className="mono muted" style={{ fontSize: 11.5, marginTop: 3 }}>
                <span className="teal-txt">● Observed CoinGecko Market Cap</span> ·{" "}
                <span className="claret-txt">╌ OLS Fitted Law: ln(Cap) = {zipf.intercept.toFixed(2)} − {zipf.alpha}·ln(Rank)</span>
              </div>
            </div>
            <span className="tag slate mono">
              Focus: #{active.rank} {active.symbol} ({fmtUsd(active.marketCapUsd)} · {active.residualPct >= 0 ? "+" : ""}
              {active.residualPct}% vs Law)
            </span>
          </div>

          <svg
            width="100%"
            height="330"
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: "100%", height: 330, display: "block", background: "#fffbf7", border: "1px solid var(--rule)" }}
          >
            {/* Y log gridlines ($10M, $100M, $1B, $10B, $100B) */}
            {[1e7, 1e8, 1e9, 1e10, 1e11].map((cap) => {
              const ly = Math.log(cap);
              if (ly < minY || ly > maxY) return null;
              const y = toY(ly);
              return (
                <g key={cap}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#ebe1d7" strokeDasharray="3 3" />
                  <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="#6c7785" fontSize="10" fontFamily="IBM Plex Mono">
                    {fmtUsd(cap)}
                  </text>
                </g>
              );
            })}

            {/* X rank gridlines */}
            {[1, 2, 5, 10, 20, 50]
              .filter((r) => r <= pts.length)
              .map((r) => {
                const x = toX(Math.log(r));
                return (
                  <g key={r}>
                    <line x1={x} y1={padT} x2={x} y2={padT + pH} stroke="#f0e7de" />
                    <text x={x} y={H - 18} textAnchor="middle" fill="#6c7785" fontSize="10" fontFamily="IBM Plex Mono">
                      #{r}
                    </text>
                  </g>
                );
              })}

            <text x={padL + pW / 2} y={H - 3} textAnchor="middle" fill="#475364" fontSize="10.5" fontFamily="IBM Plex Sans">
              Market-Cap Rank (Log Scale)
            </text>

            {/* OLS Power-Law Line */}
            <line
              x1={toX(minX)}
              y1={toY(lineY1)}
              x2={toX(maxX)}
              y2={toY(lineY2)}
              stroke="#990f3d"
              strokeWidth="2"
              strokeDasharray="6 4"
            />

            {/* Scatter Points */}
            {pts.map((p) => {
              const x = toX(p.logRank);
              const y = toY(p.logCap);
              const isAbove = p.residualPct >= 0;
              return (
                <g key={p.rank} onMouseEnter={() => setHovered(p)} style={{ cursor: "pointer" }}>
                  <circle
                    cx={x}
                    cy={y}
                    r={hovered?.rank === p.rank ? 6.5 : p.rank <= 10 ? 5 : 3.8}
                    fill={isAbove ? "#0d7680" : "#b86b11"}
                    fillOpacity="0.88"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  {labelRanks.has(p.rank) && (
                    <text
                      x={p.rank === 1 ? x + 8 : x}
                      y={p.rank % 2 === 0 ? y - 8 : y + 14}
                      textAnchor={p.rank === 1 ? "start" : "middle"}
                      fill="#1b2432"
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono"
                    >
                      {p.symbol}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Plate: Power-Law Valuation Residuals */}
        <div className="plate">
          <h3 className="serif" style={{ fontSize: 21, margin: "0 0 4px" }}>
            Power-Law Valuation Outliers
          </h3>
          <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
            Tokens diverging most sharply from Solana&apos;s empirical Zipf curve (actual vs predicted cap).
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Rank / Token</th>
                <th>Actual Cap</th>
                <th style={{ textAlign: "right" }}>Zipf Residual</th>
              </tr>
            </thead>
            <tbody>
              {outliers.map((o) => (
                <tr key={o.rank}>
                  <td>
                    <span className="mono muted">#{o.rank}</span> <strong>{o.symbol}</strong>
                  </td>
                  <td className="mono">{fmtUsd(o.marketCapUsd)}</td>
                  <td style={{ textAlign: "right" }}>
                    <span className={`tag ${o.residualPct >= 0 ? "teal" : "claret"} mono`}>
                      {o.residualPct >= 0 ? "+" : ""}
                      {o.residualPct}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
