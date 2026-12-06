/**
 * Live CoinGecko v3 + CoinGecko Onchain DEX (GeckoTerminal) + Direct Solana Mainnet JSON-RPC Client.
 * Zero heavy SDK dependencies — uses pure browser Fetch with TTL caching, 429 backoff & API key support.
 */
import type { DexPoolRecord, EcoAsset } from "./statsEngine";

export interface SolanaChainTelemetry {
  slot: number | null;
  epoch: number | null;
  tps: number | null;
  rpcUrl: string;
}

export interface CoinGeckoKeyConfig {
  mode: "public" | "demo" | "pro";
  apiKey: string;
}

export interface ApiTelemetry {
  liveCalls: number;
  cacheHits: number;
  mode: "public" | "demo" | "pro";
}

const GT_BASE = "https://api.geckoterminal.com/api/v2";
const DEFAULT_RPC = (import.meta.env?.VITE_SOLANA_RPC_URL as string) || "https://solana-rpc.publicnode.com";
const CACHE = new Map<string, { ts: number; ttl: number; data: unknown }>();

let keyCfg: CoinGeckoKeyConfig = {
  mode: (import.meta.env?.VITE_COINGECKO_PRO_KEY as string)
    ? "pro"
    : (import.meta.env?.VITE_COINGECKO_DEMO_KEY as string)
    ? "demo"
    : "public",
  apiKey:
    (import.meta.env?.VITE_COINGECKO_PRO_KEY as string) ||
    (import.meta.env?.VITE_COINGECKO_DEMO_KEY as string) ||
    "",
};

const telemetry: ApiTelemetry = { liveCalls: 0, cacheHits: 0, mode: keyCfg.mode };
const listeners = new Set<(t: ApiTelemetry) => void>();

export function setCoinGeckoKeyConfig(cfg: CoinGeckoKeyConfig) {
  keyCfg = { mode: cfg.mode, apiKey: cfg.apiKey.trim() };
  telemetry.mode = keyCfg.mode;
  CACHE.clear();
  listeners.forEach((fn) => fn({ ...telemetry }));
}

export function getCoinGeckoKeyConfig(): CoinGeckoKeyConfig {
  return { ...keyCfg };
}

export function subscribeTelemetry(fn: (t: ApiTelemetry) => void): () => void {
  listeners.add(fn);
  fn({ ...telemetry });
  return () => listeners.delete(fn);
}

function cgHeaders(): { base: string; headers: Record<string, string> } {
  const headers: Record<string, string> = { accept: "application/json" };
  if (keyCfg.mode === "pro" && keyCfg.apiKey) {
    headers["x-cg-pro-api-key"] = keyCfg.apiKey;
    return { base: "https://pro-api.coingecko.com/api/v3", headers };
  }
  if (keyCfg.mode === "demo" && keyCfg.apiKey) {
    headers["x-cg-demo-api-key"] = keyCfg.apiKey;
  }
  return { base: "https://api.coingecko.com/api/v3", headers };
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJsonCached<T>(url: string, ttlMs: number, headers?: Record<string, string>): Promise<T> {
  const now = Date.now();
  const hit = CACHE.get(url);
  if (hit && now - hit.ts < hit.ttl) {
    telemetry.cacheHits += 1;
    listeners.forEach((fn) => fn({ ...telemetry }));
    return hit.data as T;
  }

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: headers || { accept: "application/json" } });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status}`);
        await sleep(750 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as T;
      telemetry.liveCalls += 1;
      listeners.forEach((fn) => fn({ ...telemetry }));
      CACHE.set(url, { ts: Date.now(), ttl: ttlMs, data });
      return data;
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
      if (attempt < 2) await sleep(600 * (attempt + 1));
    }
  }
  throw lastErr ?? new Error("Fetch failed");
}

/** Fetch 50 live Solana ecosystem assets with 7d sparklines for Zipf, Frontier & Correlation Matrix */
export async function fetchSolana50Universe(): Promise<EcoAsset[]> {
  const { base, headers } = cgHeaders();
  const url = `${base}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=50&page=1&sparkline=true&price_change_percentage=1h,24h,7d`;
  const raw = await fetchJsonCached<Array<Record<string, unknown>>>(url, 120_000, headers);
  return (raw || [])
    .map((c) => ({
      id: String(c.id || ""),
      symbol: String(c.symbol || "").toUpperCase(),
      name: String(c.name || ""),
      image: String(c.image || ""),
      priceUsd: num(c.current_price),
      marketCapUsd: num(c.market_cap),
      volume24hUsd: num(c.total_volume),
      change1hPct: num(c.price_change_percentage_1h_in_currency),
      change24hPct: num(c.price_change_percentage_24h_in_currency),
      change7dPct: num(c.price_change_percentage_7d_in_currency),
      sparkline7d: (((c.sparkline_in_7d as { price?: number[] }) || {}).price || []).filter((x) =>
        Number.isFinite(x) && x > 0,
      ),
    }))
    .filter((a) => a.marketCapUsd > 0 && a.symbol.length > 0);
}

/** Fetch live Solana DEX pools across Trending + Top Volume + New Pools (staggered gently to avoid 429) */
export async function fetchSolanaDexCensus(): Promise<DexPoolRecord[]> {
  const SAFE_BLOCK = /penis|p=nis|porn|fuck|nigg|shit|cum|cock|dick/i;
  const feeds: Array<{ kind: DexPoolRecord["sourceFeed"]; url: string }> = [
    { kind: "top_volume", url: `${GT_BASE}/networks/solana/pools?page=1&sort=h24_volume_usd_desc&include=dex` },
    { kind: "trending", url: `${GT_BASE}/networks/solana/trending_pools?page=1&include=dex` },
    { kind: "new_pools", url: `${GT_BASE}/networks/solana/new_pools?page=1&include=dex` },
  ];

  const all: DexPoolRecord[] = [];
  const nowMs = Date.now();
  for (let idx = 0; idx < feeds.length; idx++) {
    if (idx > 0) await sleep(350);
    try {
      const raw = await fetchJsonCached<{
        data?: Array<{
          attributes?: Record<string, unknown>;
          relationships?: { dex?: { data?: { id?: string } } };
        }>;
      }>(feeds[idx].url, 90_000);
      for (const item of raw?.data || []) {
        const a = item.attributes || {};
        const name = String(a.name || "PAIR");
        if (SAFE_BLOCK.test(name)) continue;
        const vol = (a.volume_usd as Record<string, unknown>) || {};
        const pc = (a.price_change_percentage as Record<string, unknown>) || {};
        const txs = ((a.transactions as Record<string, Record<string, unknown>>) || {}).h24 || {};
        const created = a.pool_created_at ? Date.parse(String(a.pool_created_at)) : NaN;
        const ageHours = Number.isFinite(created) ? Math.max(0.1, (nowMs - created) / 3_600_000) : null;
        all.push({
          poolAddress: String(a.address || ""),
          name,
          dexId: item.relationships?.dex?.data?.id || "raydium",
          reserveUsd: num(a.reserve_in_usd),
          volume24hUsd: num(vol.h24),
          change24hPct: num(pc.h24),
          buys24h: num(txs.buys),
          sells24h: num(txs.sells),
          ageHours,
          sourceFeed: feeds[idx].kind,
        });
      }
    } catch {
      // Non-fatal per feed
    }
  }
  return all;
}

/** Direct lightweight Solana Mainnet JSON-RPC telemetry (Slot, Epoch, Recent Real TPS) */
export async function fetchSolanaChainTelemetry(): Promise<SolanaChainTelemetry> {
  const out: SolanaChainTelemetry = { slot: null, epoch: null, tps: null, rpcUrl: DEFAULT_RPC };
  try {
    const [epochRes, perfRes] = await Promise.all([
      fetch(DEFAULT_RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getEpochInfo" }),
      }).then((r) => (r.ok ? r.json() : null)),
      fetch(DEFAULT_RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "getRecentPerformanceSamples", params: [4] }),
      }).then((r) => (r.ok ? r.json() : null)),
    ]);

    if (epochRes?.result) {
      out.slot = Number(epochRes.result.absoluteSlot ?? 0) || null;
      out.epoch = Number(epochRes.result.epoch ?? 0) || null;
    }
    if (Array.isArray(perfRes?.result) && perfRes.result.length > 0) {
      const samples = perfRes.result as Array<{ numTransactions?: number; samplePeriodSecs?: number }>;
      const tpsArr = samples
        .filter((s) => Number(s.samplePeriodSecs) > 0)
        .map((s) => Number(s.numTransactions) / Number(s.samplePeriodSecs));
      if (tpsArr.length > 0) {
        out.tps = Math.round(tpsArr.reduce((a, b) => a + b, 0) / tpsArr.length);
      }
    }
  } catch {
    // Graceful degradation
  }
  return out;
}
