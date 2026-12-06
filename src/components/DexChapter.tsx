import React from "react";
import type { DexPoolRecord, DexVenueSummary } from "../lib/statsEngine";

interface Props {
  venues: DexVenueSummary[];
  pools: DexPoolRecord[];
}

const VENUE_COLORS = ["#0d7680", "#990f3d", "#a85e0a", "#314b7a", "#5c7a29", "#6c7785"];

function fmtUsd(v: number): string {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

export const DexChapter: React.FC<Props> = ({ venues, pools }) => {
  const uniquePools = Array.from(new Map(pools.map((p) => [p.poolAddress, p])).values());
  const totalVol = venues.reduce((s, v) => s + v.totalVolume24hUsd, 0);
  const totalRes = venues.reduce((s, v) => s + v.totalReserveUsd, 0);
  const topVenue = venues[0];

  // Pool-age cohort statistics (<24h vs 1d-30d vs >30d)
  const fresh = uniquePools.filter((p) => p.ageHours !== null && p.ageHours < 24);
  const mid = uniquePools.filter((p) => p.ageHours !== null && p.ageHours >= 24 && p.ageHours < 24 * 30);
  const mature = uniquePools.filter((p) => p.ageHours !== null && p.ageHours >= 24 * 30);

  const cohortStats = [
    { label: "Fresh Launch (<24h)", items: fresh },
    { label: "Emerging (1–30d)", items: mid },
    { label: "Established (>30d)", items: mature },
  ].map((c) => {
    const vol = c.items.reduce((s, p) => s + p.volume24hUsd, 0);
    const res = c.items.reduce((s, p) => s + p.reserveUsd, 0);
    return {
      label: c.label,
      count: c.items.length,
      avgReserve: c.items.length ? res / c.items.length : 0,
      capEff: res > 0 ? vol / res : 0,
    };
  });

  const maxEff = Math.max(1, ...venues.slice(0, 6).map((v) => v.capitalEfficiency));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="findings-banner">
        <strong>Cross-DEX Census:</strong> Across <strong>{uniquePools.length}</strong> live Solana pools sampled from CoinGecko Onchain
        (Top-Volume, Trending &amp; New Launches), combined 24h DEX volume is <strong className="mono">{fmtUsd(totalVol)}</strong> on{" "}
        <strong className="mono">{fmtUsd(totalRes)}</strong> reserve depth (
        <strong className="mono">{totalRes > 0 ? (totalVol / totalRes).toFixed(2) : "0"}×</strong> daily capital efficiency).{" "}
        {topVenue && (
          <>
            <strong>{topVenue.label}</strong> leads venue share at <strong className="mono">{topVenue.volumeSharePct}%</strong>.
          </>
        )}
      </div>

      {/* Stacked Venue Share Bar */}
      <div className="plate">
        <h3 className="serif" style={{ fontSize: 22, margin: "0 0 10px" }}>
          Figure 3. Live Solana DEX Volume Share &amp; Capital Efficiency (Volume / TVL)
        </h3>
        <div style={{ display: "flex", height: 26, borderRadius: 3, overflow: "hidden", border: "1px solid var(--rule-strong)", marginBottom: 10 }}>
          {venues.slice(0, 6).map((v, i) => (
            <div
              key={v.dexId}
              style={{
                width: `${Math.max(2, v.volumeSharePct)}%`,
                background: VENUE_COLORS[i % VENUE_COLORS.length],
                color: "#fff",
                fontSize: 10.5,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
              title={`${v.label}: ${v.volumeSharePct}%`}
            >
              {v.volumeSharePct >= 9 ? `${v.volumeSharePct}%` : ""}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, marginBottom: 16 }}>
          {venues.slice(0, 6).map((v, i) => (
            <span key={v.dexId} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 10, height: 10, background: VENUE_COLORS[i % VENUE_COLORS.length], display: "inline-block" }} />
              <strong>{v.label}</strong> <span className="mono muted">({v.volumeSharePct}%)</span>
            </span>
          ))}
        </div>

        {/* Horizontal Capital Efficiency Bars */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {venues.slice(0, 6).map((v, i) => (
            <div key={v.dexId} style={{ display: "grid", gridTemplateColumns: "180px 1fr 120px", gap: 12, alignItems: "center", fontSize: 12.5 }}>
              <div style={{ fontWeight: 600 }}>{v.label}</div>
              <div style={{ background: "var(--plate-tint)", height: 14, borderRadius: 2, overflow: "hidden" }}>
                <div
                  style={{
                    width: `${Math.min(100, (v.capitalEfficiency / maxEff) * 100)}%`,
                    height: "100%",
                    background: VENUE_COLORS[i % VENUE_COLORS.length],
                  }}
                />
              </div>
              <div className="mono" style={{ textAlign: "right" }}>
                <strong>{v.capitalEfficiency.toFixed(1)}×</strong> <span className="muted">Vol/TVL</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dual Bottom Plates: Cohort Survival + Venue Breakdown Table */}
      <div className="grid-2">
        <div className="plate">
          <h3 className="serif" style={{ fontSize: 21, margin: "0 0 8px" }}>
            Pool-Age Lifecycle Structure
          </h3>
          <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
            How reserve depth and daily turnover evolve as Solana long-tail pools mature.
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Age Cohort</th>
                <th>Pools</th>
                <th>Avg Reserve</th>
                <th style={{ textAlign: "right" }}>Vol / Reserve</th>
              </tr>
            </thead>
            <tbody>
              {cohortStats.map((c) => (
                <tr key={c.label}>
                  <td>
                    <strong>{c.label}</strong>
                  </td>
                  <td className="mono">{c.count}</td>
                  <td className="mono">{fmtUsd(c.avgReserve)}</td>
                  <td className="mono teal-txt" style={{ textAlign: "right", fontWeight: 600 }}>
                    {c.capEff.toFixed(1)}×
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="plate">
          <h3 className="serif" style={{ fontSize: 21, margin: "0 0 8px" }}>
            Venue Microstructure Ledger
          </h3>
          <table className="data-table">
            <thead>
              <tr>
                <th>DEX Venue</th>
                <th>Pools</th>
                <th>24h Volume</th>
                <th style={{ textAlign: "right" }}>Buy Flow</th>
              </tr>
            </thead>
            <tbody>
              {venues.slice(0, 6).map((v) => (
                <tr key={v.dexId}>
                  <td>
                    <strong>{v.label}</strong>
                  </td>
                  <td className="mono">{v.poolCount}</td>
                  <td className="mono">{fmtUsd(v.totalVolume24hUsd)}</td>
                  <td style={{ textAlign: "right" }}>
                    <span className={`tag ${v.buyFlowPct >= 50 ? "teal" : "claret"} mono`}>{v.buyFlowPct}% buys</span>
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
