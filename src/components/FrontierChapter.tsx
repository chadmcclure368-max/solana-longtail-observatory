import React from "react";
import type { FrontierAssetPoint } from "../lib/statsEngine";

interface Props {
  points: FrontierAssetPoint[];
  onExportCsv: () => void;
}

function fmtUsd(v: number): string {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  return `$${(v / 1e3).toFixed(0)}K`;
}

export const FrontierChapter: React.FC<Props> = ({ points, onExportCsv }) => {
  if (points.length < 3) {
    return <div className="plate">Building live liquidity-velocity frontier...</div>;
  }

  const highVelTail = points.filter((p) => p.quadrant === "High-Velocity Tail");
  const dormantTail = points.filter((p) => p.quadrant === "Dormant Tail");
  const medianTurnover = [...points].sort((a, b) => a.turnoverPct - b.turnoverPct)[Math.floor(points.length / 2)].turnoverPct;

  const W = 820;
  const H = 320;
  const padL = 64;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const pW = W - padL - padR;
  const pH = H - padT - padB;

  const minLogCap = Math.log10(Math.max(1e6, Math.min(...points.map((p) => p.marketCapUsd)) * 0.7));
  const maxLogCap = Math.log10(Math.max(...points.map((p) => p.marketCapUsd)) * 1.4);
  const minLogTurn = Math.log10(Math.max(0.2, Math.min(...points.map((p) => p.turnoverPct)) * 0.7));
  const maxLogTurn = Math.log10(Math.max(50, Math.max(...points.map((p) => p.turnoverPct)) * 1.35));

  const toX = (cap: number) => padL + ((Math.log10(Math.max(1e6, cap)) - minLogCap) / Math.max(0.1, maxLogCap - minLogCap)) * pW;
  const toY = (turn: number) => padT + pH - ((Math.log10(Math.max(0.2, turn)) - minLogTurn) / Math.max(0.1, maxLogTurn - minLogTurn)) * pH;

  const splitX = toX(500_000_000);
  const splitY = toY(12);

  // Label only top 8 distinct velocity / cap leaders to keep zero clutter
  const labelSet = new Set([
    ...points.slice(0, 5).map((p) => p.symbol),
    ...[...points].sort((a, b) => b.marketCapUsd - a.marketCapUsd).slice(0, 3).map((p) => p.symbol),
  ]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="findings-banner">
        <strong>Market-Structure Insight:</strong> Median 24-hour capital velocity across Solana&apos;s top {points.length} tokens is{" "}
        <strong className="mono">{medianTurnover.toFixed(1)}%</strong> of market cap per day. Currently{" "}
        <strong>{highVelTail.length}</strong> assets sit in the <strong>High-Velocity Long Tail</strong> (under $500M cap with &ge;12% daily turnover),
        compared with <strong>{dormantTail.length}</strong> assets in the <strong>Dormant Tail</strong>.
      </div>

      {/* Interactive Quadrant Frontier SVG */}
      <div className="plate">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 8 }}>
          <div>
            <h3 className="serif" style={{ fontSize: 22, margin: 0 }}>
              Figure 2. Liquidity Velocity vs Capitalization Frontier (Log-Log)
            </h3>
            <div className="mono muted" style={{ fontSize: 11.5, marginTop: 3 }}>
              <span className="teal-txt">● 24h Positive Return</span> ·{" "}
              <span className="claret-txt">● 24h Negative Return</span> · Bubble Area = 7-Day Realized Volatility
            </div>
          </div>
          <button className="btn teal sm" onClick={onExportCsv}>
            Export Full 50-Token Dataset (CSV) ↓
          </button>
        </div>

        <svg
          width="100%"
          height="320"
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: "100%", height: 320, display: "block", background: "#fffbf7", border: "1px solid var(--rule)" }}
        >
          {/* Quadrant Dividers */}
          {splitX > padL && splitX < W - padR && (
            <line x1={splitX} y1={padT} x2={splitX} y2={padT + pH} stroke="#c8b9ab" strokeDasharray="4 4" />
          )}
          {splitY > padT && splitY < padT + pH && (
            <line x1={padL} y1={splitY} x2={W - padR} y2={splitY} stroke="#c8b9ab" strokeDasharray="4 4" />
          )}

          {/* Quadrant Corner Labels (Zero Collision) */}
          <text x={padL + 8} y={padT + 14} fill="#0d7680" fontSize="10" fontWeight="600" fontFamily="IBM Plex Sans">
            HIGH-VELOCITY LONG TAIL
          </text>
          <text x={W - padR - 8} y={padT + 14} textAnchor="end" fill="#a85e0a" fontSize="10" fontWeight="600" fontFamily="IBM Plex Sans">
            OVERHEATED CORE
          </text>
          <text x={padL + 8} y={padT + pH - 8} fill="#6c7785" fontSize="10" fontWeight="600" fontFamily="IBM Plex Sans">
            DORMANT TAIL
          </text>
          <text x={W - padR - 8} y={padT + pH - 8} textAnchor="end" fill="#314b7a" fontSize="10" fontWeight="600" fontFamily="IBM Plex Sans">
            LIQUID CORE
          </text>

          {/* Y ticks (Turnover %) */}
          {[1, 5, 12, 30, 100].map((tv) => {
            const y = toY(tv);
            if (y < padT || y > padT + pH) return null;
            return (
              <g key={tv}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#f0e7de" />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="#6c7785" fontSize="9.5" fontFamily="IBM Plex Mono">
                  {tv}%
                </text>
              </g>
            );
          })}

          {/* X ticks (Market Cap) */}
          {[1e7, 1e8, 5e8, 1e9, 1e10].map((cap) => {
            const x = toX(cap);
            if (x < padL || x > W - padR) return null;
            return (
              <text key={cap} x={x} y={H - 18} textAnchor="middle" fill="#6c7785" fontSize="9.5" fontFamily="IBM Plex Mono">
                {fmtUsd(cap)}
              </text>
            );
          })}
          <text x={padL + pW / 2} y={H - 3} textAnchor="middle" fill="#475364" fontSize="10.5" fontFamily="IBM Plex Sans">
            Market Capitalization (USD, Log Scale) · Y-Axis: Daily Volume / Market Cap (%)
          </text>

          {/* Bubbles */}
          {points.map((p) => {
            const x = toX(p.marketCapUsd);
            const y = toY(p.turnoverPct);
            const r = Math.min(13, Math.max(4, Math.sqrt(p.annualVolPct) * 0.78));
            const fill = p.change24hPct >= 0 ? "#0d7680" : "#990f3d";
            return (
              <g key={p.symbol}>
                <circle cx={x} cy={y} r={r} fill={fill} fillOpacity="0.65" stroke={fill} strokeWidth="1.2" />
                {labelSet.has(p.symbol) && (
                  <text x={x} y={y - r - 3} textAnchor="middle" fill="#1b2432" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono">
                    {p.symbol}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Top Velocity Table */}
      <div className="plate">
        <h3 className="serif" style={{ fontSize: 21, margin: "0 0 10px" }}>
          Top 12 Solana Assets Ranked by 24h Capital Velocity (Volume / MCap)
        </h3>
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Quadrant</th>
                <th>Market Cap</th>
                <th>24h Volume</th>
                <th>Daily Velocity</th>
                <th>7d Ann. Vol</th>
                <th style={{ textAlign: "right" }}>24h Move</th>
              </tr>
            </thead>
            <tbody>
              {points.slice(0, 12).map((p) => (
                <tr key={p.symbol}>
                  <td>
                    <strong>{p.symbol}</strong> <span className="muted">{p.name}</span>
                  </td>
                  <td>
                    <span className={`tag ${p.quadrant === "High-Velocity Tail" ? "teal" : p.quadrant === "Overheated Core" ? "ochre" : "slate"}`}>
                      {p.quadrant}
                    </span>
                  </td>
                  <td className="mono">{fmtUsd(p.marketCapUsd)}</td>
                  <td className="mono">{fmtUsd(p.volume24hUsd)}</td>
                  <td className="mono" style={{ fontWeight: 700 }}>
                    {p.turnoverPct.toFixed(1)}%
                  </td>
                  <td className="mono">{p.annualVolPct.toFixed(0)}%</td>
                  <td className={`mono ${p.change24hPct >= 0 ? "teal-txt" : "claret-txt"}`} style={{ textAlign: "right", fontWeight: 600 }}>
                    {p.change24hPct >= 0 ? "+" : ""}
                    {p.change24hPct.toFixed(1)}%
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
