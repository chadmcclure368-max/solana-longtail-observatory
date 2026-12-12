import React, { useEffect, useMemo, useState } from "react";
import {
  aggregateDexMicrostructure,
  computeCorrelationAndBeta,
  computeDownsideRisk,
  computeLiquidityFrontier,
  computeZipfAnalysis,
  type DexPoolRecord,
  type EcoAsset,
} from "./lib/statsEngine";
import {
  fetchSolana50Universe,
  fetchSolanaChainTelemetry,
  fetchSolanaDexCensus,
  getCoinGeckoKeyConfig,
  setCoinGeckoKeyConfig,
  subscribeTelemetry,
  type ApiTelemetry,
  type CoinGeckoKeyConfig,
  type SolanaChainTelemetry,
} from "./lib/dataFeed";
import { ZipfChapter } from "./components/ZipfChapter";
import { FrontierChapter } from "./components/FrontierChapter";
import { DexChapter } from "./components/DexChapter";
import { CorrelationChapter } from "./components/CorrelationChapter";

type ChapterId = "zipf" | "frontier" | "dex" | "corr";

export const App: React.FC = () => {
  const [chapter, setChapter] = useState<ChapterId>("zipf");
  const [assets, setAssets] = useState<EcoAsset[]>([]);
  const [dexPools, setDexPools] = useState<DexPoolRecord[]>([]);
  const [chain, setChain] = useState<SolanaChainTelemetry>({ slot: null, epoch: null, tps: null, rpcUrl: "" });
  const [telemetry, setTelemetry] = useState<ApiTelemetry>({ liveCalls: 0, cacheHits: 0, mode: "public" });
  const [keyOpen, setKeyOpen] = useState<boolean>(false);
  const [keyDraft, setKeyDraft] = useState<CoinGeckoKeyConfig>(getCoinGeckoKeyConfig);

  useEffect(() => subscribeTelemetry(setTelemetry), []);

  const loadAll = async () => {
    const [uRes, dRes, cRes] = await Promise.allSettled([
      fetchSolana50Universe(),
      fetchSolanaDexCensus(),
      fetchSolanaChainTelemetry(),
    ]);
    if (uRes.status === "fulfilled" && uRes.value.length > 0) setAssets(uRes.value);
    if (dRes.status === "fulfilled") setDexPools(dRes.value);
    if (cRes.status === "fulfilled") setChain(cRes.value);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const zipf = useMemo(() => computeZipfAnalysis(assets), [assets]);
  const frontier = useMemo(() => computeLiquidityFrontier(assets), [assets]);
  const venues = useMemo(() => aggregateDexMicrostructure(dexPools), [dexPools]);
  const corr = useMemo(() => computeCorrelationAndBeta(assets), [assets]);
  const downsideRisk = useMemo(() => computeDownsideRisk(assets), [assets]);

  const exportCsv = () => {
    const header = "rank,symbol,name,price_usd,market_cap_usd,volume_24h_usd,turnover_pct,change_24h_pct,change_7d_pct,quadrant\n";
    const rows = frontier.map((f, i) => {
      const a = assets.find((x) => x.symbol === f.symbol);
      return `${i + 1},"${f.symbol}","${f.name.replace(/"/g, "")}",${a?.priceUsd ?? 0},${f.marketCapUsd},${f.volume24hUsd},${f.turnoverPct},${f.change24hPct},${f.change7dPct},"${f.quadrant}"`;
    });
    const blob = new Blob([header + rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `solana-longtail-observatory-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const saveKey = () => {
    setCoinGeckoKeyConfig(keyDraft);
    setKeyOpen(false);
    loadAll();
  };

  return (
    <div className="page">
      {/* Financial Times Research Masthead */}
      <header className="ft-header">
        <div className="ft-kicker-bar">
          <span>LONGTAIL OBSERVATORY · LIVE SOLANA MARKET-STRUCTURE RESEARCH</span>
          <span className="mono" style={{ color: "var(--ink-2)" }}>
            SOLANA MAINNET {chain.slot ? `SLOT ${chain.slot.toLocaleString()}` : "LIVE"}
            {chain.epoch ? ` · EPOCH ${chain.epoch}` : ""}
            {chain.tps ? ` · ${chain.tps.toLocaleString()} TPS` : ""}
          </span>
        </div>

        <div className="ft-title-row">
          <div>
            <h1 className="serif ft-title">The Anatomy of Solana&apos;s Long Tail</h1>
            <div className="ft-dek">
              Live econometric research desk quantifying Zipf power laws, capital-velocity frontiers, cross-DEX microstructure, and 7-day
              SOL-beta diversification across {assets.length || 50} Solana ecosystem tokens and {dexPools.length} live on-chain pools.
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span className="tag teal">CoinGecko API ({telemetry.mode.toUpperCase()})</span>
            <button className="btn sm" onClick={exportCsv}>
              Export CSV ↓
            </button>
            <button className="btn sm" onClick={() => setKeyOpen(true)}>
              API Key
            </button>
          </div>
        </div>
      </header>

      {/* Analytical Chapters Navigation */}
      <nav className="chapter-bar" aria-label="Research Chapters">
        <div className="chapter-tabs">
          <button className={`chapter-tab ${chapter === "zipf" ? "active" : ""}`} onClick={() => setChapter("zipf")}>
            I. Zipf Power-Law Atlas
          </button>
          <button className={`chapter-tab ${chapter === "frontier" ? "active" : ""}`} onClick={() => setChapter("frontier")}>
            II. Liquidity-Velocity Frontier
          </button>
          <button className={`chapter-tab ${chapter === "dex" ? "active" : ""}`} onClick={() => setChapter("dex")}>
            III. Cross-DEX Microstructure
          </button>
          <button className={`chapter-tab ${chapter === "corr" ? "active" : ""}`} onClick={() => setChapter("corr")}>
            IV. Correlation &amp; SOL Beta
          </button>
        </div>
        <span className="mono muted" style={{ fontSize: 11.5 }}>
          Updated {new Date().toISOString().slice(0, 16).replace("T", " ")} UTC
        </span>
      </nav>

      {/* Active Research Plate */}
      <main>
        {chapter === "zipf" && <ZipfChapter zipf={zipf} />}
        {chapter === "frontier" && <FrontierChapter points={frontier} onExportCsv={exportCsv} />}
        {chapter === "dex" && <DexChapter venues={venues} pools={dexPools} />}
        {chapter === "corr" && <CorrelationChapter report={corr} downsideRisk={downsideRisk} />}
      </main>

      {/* Official Attribution & Telemetry Footer */}
      <footer className="ft-footer">
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="tag teal">Data powered by CoinGecko API</span>
          <span>
            50-token universe, 7-day hourly sparklines &amp; cross-DEX Solana pool census sourced live from{" "}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              CoinGecko API
            </a>{" "}
            &amp; GeckoTerminal; live Slot, Epoch &amp; TPS telemetry verified directly via Solana Mainnet JSON-RPC.
          </span>
        </div>
        <div className="mono">
          API Calls: {telemetry.liveCalls} (Cache: {telemetry.cacheHits}) ·{" "}
          <a href="https://github.com/chadmcclure368-max/solana-longtail-observatory" target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        </div>
      </footer>

      {/* Optional Demo/Pro API Key Modal */}
      {keyOpen && (
        <div className="modal-bg" onClick={() => setKeyOpen(false)}>
          <div className="plate" style={{ maxWidth: 440, width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <h3 className="serif" style={{ fontSize: 24, margin: "0 0 6px" }}>
              CoinGecko API Configuration
            </h3>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
              Runs out of the box on CoinGecko Public API. Supply an optional Demo or Pro API key in-session for higher throughput.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <select
                className="select"
                value={keyDraft.mode}
                onChange={(e) => setKeyDraft({ ...keyDraft, mode: e.target.value as CoinGeckoKeyConfig["mode"] })}
              >
                <option value="public">Public Free API</option>
                <option value="demo">Demo Key (x-cg-demo-api-key)</option>
                <option value="pro">Pro Key (x-cg-pro-api-key)</option>
              </select>
              {keyDraft.mode !== "public" && (
                <input
                  className="input mono"
                  type="password"
                  placeholder="CG-xxxxxxxxxxxxxxxx"
                  value={keyDraft.apiKey}
                  onChange={(e) => setKeyDraft({ ...keyDraft, apiKey: e.target.value })}
                />
              )}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                <button className="btn sm" onClick={() => setKeyOpen(false)}>
                  Cancel
                </button>
                <button className="btn teal sm" onClick={saveKey}>
                  Apply &amp; Refresh
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
