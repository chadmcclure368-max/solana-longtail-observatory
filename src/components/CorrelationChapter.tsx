import React from "react";
import type { CorrelationReport, DownsideRiskRow } from "../lib/statsEngine";

interface Props {
  report: CorrelationReport;
  downsideRisk: DownsideRiskRow[];
}

function corrColor(c: number): string {
  // Financial Times diverging scale: Claret (-1) -> Ivory (0) -> Deep Teal (+1)
  if (c >= 0.85) return "#0d7680";
  if (c >= 0.65) return "#36949d";
  if (c >= 0.4) return "#7ec0c6";
  if (c >= 0.15) return "#c7e4e7";
  if (c > -0.15) return "#f7efe6";
  if (c > -0.45) return "#e8b4c4";
  return "#990f3d";
}

function corrTextColor(c: number): string {
  return c >= 0.65 || c <= -0.45 ? "#ffffff" : "#1b2432";
}

export const CorrelationChapter: React.FC<Props> = ({ report, downsideRisk }) => {
  const { symbols, matrix, betaRows, avgOffDiagCorr } = report;
  if (symbols.length < 3) {
    return <div className="plate">Computing live 7-day Solana correlation &amp; SOL-beta matrix...</div>;
  }

  const diversifiers = betaRows.filter((r) => r.verdict === "True Diversifier");
  const cell = 44;
  const padL = 72;
  const padT = 56;
  const W = padL + symbols.length * cell + 16;
  const H = padT + symbols.length * cell + 16;

  const downloadDownsideCsv = () => {
    const rows = [
      ["symbol", "downside_beta", "downside_correlation", "mean_hourly_return_pct", "sol_down_hours"],
      ...downsideRisk.map((row) => [
        row.symbol,
        row.downsideBeta.toFixed(2),
        row.downsideCorrelation.toFixed(2),
        row.meanReturnWhenSolDownPct.toFixed(2),
        String(row.downHourCount),
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "sol-downside-exposure-7d.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="findings-banner">
        <strong>Diversification Verdict:</strong> Across the top {symbols.length} liquid Solana assets over the past 7 days (live CoinGecko hourly returns),
        average pairwise correlation is <strong className="mono">{avgOffDiagCorr.toFixed(2)}</strong>. Exactly{" "}
        <strong>{diversifiers.length}</strong> asset{diversifiers.length === 1 ? "" : "s"} qualify as{" "}
        <strong>True Diversifiers</strong> (idiosyncratic variance <strong className="mono">1 − R² &ge; 55%</strong> vs native SOL).
      </div>

      <div className="grid-main">
        {/* 10x10 Pearson Correlation Heatmap SVG */}
        <div className="plate">
          <h3 className="serif" style={{ fontSize: 22, margin: "0 0 4px" }}>
            Figure 4. 7-Day Hourly Return Correlation Matrix (Pearson ρ)
          </h3>
          <div className="mono muted" style={{ fontSize: 11.5, marginBottom: 10 }}>
            Teal = High Co-Movement (+1.0) · Ivory = Uncorrelated (0.0) · Claret = Inverse (−1.0)
          </div>

          <div style={{ overflowX: "auto" }}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: "100%", height: "auto", display: "block" }}>
              {/* Column headers */}
              {symbols.map((sym, j) => (
                <text
                  key={`c-${sym}`}
                  x={padL + j * cell + cell / 2}
                  y={padT - 10}
                  textAnchor="middle"
                  fill="#1b2432"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono"
                >
                  {sym.slice(0, 6)}
                </text>
              ))}

              {/* Rows + cells */}
              {symbols.map((sym, i) => (
                <g key={`r-${sym}`}>
                  <text
                    x={padL - 8}
                    y={padT + i * cell + cell / 2 + 3.5}
                    textAnchor="end"
                    fill="#1b2432"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono"
                  >
                    {sym.slice(0, 7)}
                  </text>
                  {symbols.map((_, j) => {
                    const val = matrix[i][j];
                    const x = padL + j * cell;
                    const y = padT + i * cell;
                    return (
                      <g key={`${i}-${j}`}>
                        <rect x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx="2" fill={corrColor(val)} />
                        <text
                          x={x + cell / 2}
                          y={y + cell / 2 + 3.5}
                          textAnchor="middle"
                          fill={corrTextColor(val)}
                          fontSize="9.5"
                          fontWeight={i === j ? "700" : "500"}
                          fontFamily="IBM Plex Mono"
                        >
                          {val.toFixed(2)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* OLS Beta & Idiosyncratic Variance Table */}
        <div className="plate">
          <h3 className="serif" style={{ fontSize: 21, margin: "0 0 4px" }}>
            OLS SOL-Beta &amp; Diversification Table
          </h3>
          <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
            Separates leveraged SOL beta proxies from genuine idiosyncratic long-tail alpha (1 − R²).
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Token</th>
                <th>β to SOL</th>
                <th>Idiosyncratic</th>
                <th style={{ textAlign: "right" }}>Classification</th>
              </tr>
            </thead>
            <tbody>
              {betaRows.map((r) => (
                <tr key={r.symbol}>
                  <td>
                    <strong>{r.symbol}</strong>
                  </td>
                  <td className="mono">{r.betaToSol.toFixed(2)}×</td>
                  <td className="mono">{r.idiosyncraticSharePct.toFixed(0)}%</td>
                  <td style={{ textAlign: "right" }}>
                    <span
                      className={`tag ${
                        r.verdict === "True Diversifier" ? "teal" : r.verdict === "High-Beta SOL Proxy" ? "claret" : "ochre"
                      }`}
                    >
                      {r.verdict}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="plate">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h3 className="serif" style={{ fontSize: 21, margin: "0 0 4px" }}>
            New since 1 Dec. Conditional SOL-Downside Exposure
          </h3>
          {downsideRisk.length > 0 && (
            <button className="btn sm" type="button" onClick={downloadDownsideCsv}>
              Download CSV
            </button>
          )}
        </div>
        <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
          Uses CoinGecko 7-day hourly returns to isolate hours when SOL fell. Lower downside beta means historically smaller moves alongside SOL on those hours; this is descriptive, not a forecast.
        </div>
        {downsideRisk.length === 0 ? (
          <div className="muted">Waiting for a sufficiently complete SOL hourly price series.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Downside β</th>
                  <th>Downside ρ</th>
                  <th>Mean hourly return</th>
                  <th style={{ textAlign: "right" }}>SOL-down hours</th>
                </tr>
              </thead>
              <tbody>
                {downsideRisk.map((row) => (
                  <tr key={row.symbol}>
                    <td><strong>{row.symbol}</strong></td>
                    <td className="mono">{row.downsideBeta.toFixed(2)}×</td>
                    <td className="mono">{row.downsideCorrelation.toFixed(2)}</td>
                    <td className="mono">{row.meanReturnWhenSolDownPct.toFixed(2)}%</td>
                    <td className="mono" style={{ textAlign: "right" }}>{row.downHourCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
