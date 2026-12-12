/**
 * LongTail Observatory — Econometric & Market-Structure Statistical Engine.
 * Computes exact Zipf Log-Log OLS power laws, Gini concentration, realized volatility,
 * 10x10 Pearson correlation matrices, OLS SOL-Beta & idiosyncratic variance (1 - R^2),
 * and cross-DEX capital efficiency telemetry.
 */

export interface EcoAsset {
  id: string;
  symbol: string;
  name: string;
  image: string;
  priceUsd: number;
  marketCapUsd: number;
  volume24hUsd: number;
  change1hPct: number;
  change24hPct: number;
  change7dPct: number;
  sparkline7d: number[];
}

export interface DexPoolRecord {
  poolAddress: string;
  name: string;
  dexId: string;
  reserveUsd: number;
  volume24hUsd: number;
  change24hPct: number;
  buys24h: number;
  sells24h: number;
  ageHours: number | null;
  sourceFeed: "trending" | "top_volume" | "new_pools";
}

export interface ZipfPoint {
  rank: number;
  symbol: string;
  name: string;
  marketCapUsd: number;
  volume24hUsd: number;
  predictedCapUsd: number;
  residualPct: number; // (actual - predicted) / predicted * 100
  logRank: number;
  logCap: number;
}

export interface ZipfAnalysis {
  alpha: number; // Zipf power-law exponent (>0)
  intercept: number;
  rSquared: number;
  gini: number;
  top3SharePct: number;
  longTailSharePct: number; // rank >= 11 share of total cap
  totalMcapUsd: number;
  pareto80Count: number; // number of tokens needed to reach 80% of cap
  points: ZipfPoint[];
}

export function computeGini(values: number[]): number {
  const clean = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const n = clean.length;
  if (n < 2) return 0;
  const total = clean.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  let weightedSum = 0;
  for (let i = 0; i < n; i++) {
    weightedSum += (2 * (i + 1) - n - 1) * clean[i];
  }
  return Number((weightedSum / (n * total)).toFixed(4));
}

export function computeZipfAnalysis(assets: EcoAsset[]): ZipfAnalysis {
  const ranked = [...assets]
    .filter((a) => a.marketCapUsd > 0)
    .sort((a, b) => b.marketCapUsd - a.marketCapUsd);

  if (ranked.length < 3) {
    return {
      alpha: 0,
      intercept: 0,
      rSquared: 0,
      gini: 0,
      top3SharePct: 0,
      longTailSharePct: 0,
      totalMcapUsd: 0,
      pareto80Count: 0,
      points: [],
    };
  }

  const totalMcapUsd = ranked.reduce((s, a) => s + a.marketCapUsd, 0);
  const top3Usd = ranked.slice(0, 3).reduce((s, a) => s + a.marketCapUsd, 0);
  const tailUsd = ranked.slice(10).reduce((s, a) => s + a.marketCapUsd, 0);

  let cum = 0;
  let pareto80Count = ranked.length;
  for (let i = 0; i < ranked.length; i++) {
    cum += ranked[i].marketCapUsd;
    if (cum >= 0.8 * totalMcapUsd) {
      pareto80Count = i + 1;
      break;
    }
  }

  // Exact OLS on ln(MarketCap) = intercept - alpha * ln(rank)
  const xs = ranked.map((_, i) => Math.log(i + 1));
  const ys = ranked.map((a) => Math.log(a.marketCapUsd));
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;

  let cov = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  const slope = varX > 0 ? cov / varX : -1;
  const alpha = Number(Math.max(0, -slope).toFixed(3));
  const intercept = meanY - slope * meanX;
  const rSquared = varX > 0 && varY > 0 ? Number(Math.min(1, (cov * cov) / (varX * varY)).toFixed(4)) : 0;

  const points: ZipfPoint[] = ranked.map((a, idx) => {
    const rank = idx + 1;
    const logRank = Math.log(rank);
    const logCap = Math.log(a.marketCapUsd);
    const predictedCapUsd = Math.exp(intercept + slope * logRank);
    const residualPct = Number((((a.marketCapUsd - predictedCapUsd) / Math.max(predictedCapUsd, 1)) * 100).toFixed(1));
    return {
      rank,
      symbol: a.symbol,
      name: a.name,
      marketCapUsd: a.marketCapUsd,
      volume24hUsd: a.volume24hUsd,
      predictedCapUsd,
      residualPct,
      logRank,
      logCap,
    };
  });

  return {
    alpha,
    intercept,
    rSquared,
    gini: computeGini(ranked.map((r) => r.marketCapUsd)),
    top3SharePct: Number(((top3Usd / totalMcapUsd) * 100).toFixed(1)),
    longTailSharePct: Number(((tailUsd / totalMcapUsd) * 100).toFixed(1)),
    totalMcapUsd,
    pareto80Count,
    points,
  };
}

export function computeSparklineAnnualVol(spark: number[]): number {
  if (!spark || spark.length < 6) return 0.65;
  const rets: number[] = [];
  for (let i = 1; i < spark.length; i++) {
    if (spark[i - 1] > 0 && spark[i] > 0) {
      rets.push(Math.log(spark[i] / spark[i - 1]));
    }
  }
  if (rets.length < 4) return 0.65;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, r) => a + (r - mean) ** 2, 0) / Math.max(1, rets.length - 1);
  // 7d CoinGecko sparkline typically has ~168 hourly bars; scale dynamically by length
  const periodsPerYear = (365 / 7) * rets.length;
  return Number(Math.min(3.5, Math.max(0.05, Math.sqrt(variance * periodsPerYear))).toFixed(3));
}

export interface FrontierAssetPoint {
  symbol: string;
  name: string;
  marketCapUsd: number;
  volume24hUsd: number;
  turnoverPct: number; // volume24h / marketCap * 100
  annualVolPct: number;
  change24hPct: number;
  change7dPct: number;
  quadrant: "Liquid Core" | "High-Velocity Tail" | "Dormant Tail" | "Overheated Core";
}

export function computeLiquidityFrontier(assets: EcoAsset[]): FrontierAssetPoint[] {
  return assets
    .filter((a) => a.marketCapUsd > 1_000_000 && a.volume24hUsd > 10_000)
    .map((a) => {
      const turnoverPct = Number(Math.min(500, (a.volume24hUsd / a.marketCapUsd) * 100).toFixed(2));
      const annualVolPct = Number((computeSparklineAnnualVol(a.sparkline7d) * 100).toFixed(1));
      const isCore = a.marketCapUsd >= 500_000_000;
      const isHighVel = turnoverPct >= 12;
      const quadrant: FrontierAssetPoint["quadrant"] = isCore
        ? isHighVel
          ? "Overheated Core"
          : "Liquid Core"
        : isHighVel
        ? "High-Velocity Tail"
        : "Dormant Tail";
      return {
        symbol: a.symbol,
        name: a.name,
        marketCapUsd: a.marketCapUsd,
        volume24hUsd: a.volume24hUsd,
        turnoverPct,
        annualVolPct,
        change24hPct: a.change24hPct,
        change7dPct: a.change7dPct,
        quadrant,
      };
    })
    .sort((a, b) => b.turnoverPct - a.turnoverPct);
}

export interface DexVenueSummary {
  dexId: string;
  label: string;
  poolCount: number;
  totalVolume24hUsd: number;
  totalReserveUsd: number;
  volumeSharePct: number;
  capitalEfficiency: number; // volume24h / reserve
  buyFlowPct: number;
}

const DEX_LABELS: Record<string, string> = {
  raydium: "Raydium AMM / CLMM",
  "raydium-clmm": "Raydium CLMM",
  orca: "Orca Whirlpools",
  meteora: "Meteora DLMM",
  pumpswap: "PumpSwap AMM",
  "pump-fun": "Pump.fun",
  launchlab: "LaunchLab",
};

export function aggregateDexMicrostructure(pools: DexPoolRecord[]): DexVenueSummary[] {
  // Deduplicate by poolAddress first
  const seen = new Map<string, DexPoolRecord>();
  for (const p of pools) {
    if (p.poolAddress && !seen.has(p.poolAddress)) seen.set(p.poolAddress, p);
  }
  const unique = Array.from(seen.values());
  const byDex = new Map<string, { pools: number; vol: number; res: number; buys: number; sells: number }>();

  for (const p of unique) {
    const key = (p.dexId || "other").toLowerCase();
    const cur = byDex.get(key) || { pools: 0, vol: 0, res: 0, buys: 0, sells: 0 };
    cur.pools += 1;
    cur.vol += Math.max(0, p.volume24hUsd);
    cur.res += Math.max(0, p.reserveUsd);
    cur.buys += Math.max(0, p.buys24h);
    cur.sells += Math.max(0, p.sells24h);
    byDex.set(key, cur);
  }

  const grandVol = Array.from(byDex.values()).reduce((s, d) => s + d.vol, 0) || 1;
  return Array.from(byDex.entries())
    .map(([dexId, d]) => ({
      dexId,
      label: DEX_LABELS[dexId] || dexId.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      poolCount: d.pools,
      totalVolume24hUsd: d.vol,
      totalReserveUsd: d.res,
      volumeSharePct: Number(((d.vol / grandVol) * 100).toFixed(1)),
      capitalEfficiency: d.res > 0 ? Number((d.vol / d.res).toFixed(2)) : 0,
      buyFlowPct: d.buys + d.sells > 0 ? Number(((d.buys / (d.buys + d.sells)) * 100).toFixed(1)) : 50,
    }))
    .sort((a, b) => b.totalVolume24hUsd - a.totalVolume24hUsd);
}

export interface BetaDecompositionRow {
  symbol: string;
  name: string;
  betaToSol: number;
  corrToSol: number;
  rSquaredPct: number;
  idiosyncraticSharePct: number; // (1 - R^2) * 100 -> genuine diversification!
  annualVolPct: number;
  return7dPct: number;
  verdict: "True Diversifier" | "Moderate Beta" | "High-Beta SOL Proxy";
}

export interface CorrelationReport {
  symbols: string[];
  matrix: number[][]; // N x N Pearson correlations in [-1, 1]
  betaRows: BetaDecompositionRow[];
  avgOffDiagCorr: number;
}

export interface DownsideRiskRow {
  symbol: string;
  name: string;
  downsideBeta: number;
  downsideCorrelation: number;
  meanReturnWhenSolDownPct: number;
  downHourCount: number;
}

function logReturns(prices: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0 && prices[i] > 0) out.push(Math.log(prices[i] / prices[i - 1]));
    else out.push(0);
  }
  return out;
}

export function pearsonCorrelation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 4) return 0;
  const sa = a.slice(a.length - n);
  const sb = b.slice(b.length - n);
  const ma = sa.reduce((x, y) => x + y, 0) / n;
  const mb = sb.reduce((x, y) => x + y, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const xa = sa[i] - ma;
    const xb = sb[i] - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  if (da <= 1e-18 || db <= 1e-18) return 0;
  return Number(Math.max(-1, Math.min(1, num / Math.sqrt(da * db))).toFixed(2));
}

export function computeCorrelationAndBeta(assets: EcoAsset[]): CorrelationReport {
  const STABLES = new Set(["USDT", "USDC", "USD1", "USDS", "FDUSD", "PYUSD", "DAI"]);
  const eligible = assets.filter((a) => !STABLES.has(a.symbol) && a.sparkline7d.length >= 24);
  const sol = eligible.find((a) => a.id === "solana" || a.symbol === "SOL") || eligible[0];
  if (!sol || eligible.length < 3) {
    return { symbols: [], matrix: [], betaRows: [], avgOffDiagCorr: 0 };
  }

  // Pick SOL + top 9 distinct non-wrapped Solana ecosystem assets by volume for a clean 10x10 matrix
  const chosen: EcoAsset[] = [sol];
  const byVolume = [...eligible].sort((a, b) => b.volume24hUsd - a.volume24hUsd);
  for (const a of byVolume) {
    if (chosen.length >= 10) break;
    if (a.id === sol.id || a.symbol === "WSOL" || chosen.some((x) => x.symbol === a.symbol)) continue;
    chosen.push(a);
  }

  const retSeries = chosen.map((a) => logReturns(a.sparkline7d));
  const solRet = retSeries[0];
  const n = chosen.length;
  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  let offSum = 0;
  let offCount = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 1.0;
      } else {
        const c = pearsonCorrelation(retSeries[i], retSeries[j]);
        matrix[i][j] = c;
        if (j > i) {
          offSum += c;
          offCount += 1;
        }
      }
    }
  }

  const betaRows: BetaDecompositionRow[] = chosen.map((a, idx) => {
    const r = retSeries[idx];
    const len = Math.min(r.length, solRet.length);
    const ra = r.slice(r.length - len);
    const rs = solRet.slice(solRet.length - len);
    const ma = ra.reduce((x, y) => x + y, 0) / Math.max(1, len);
    const ms = rs.reduce((x, y) => x + y, 0) / Math.max(1, len);
    let cov = 0;
    let varS = 0;
    for (let k = 0; k < len; k++) {
      cov += (ra[k] - ma) * (rs[k] - ms);
      varS += (rs[k] - ms) * (rs[k] - ms);
    }
    const beta = idx === 0 ? 1.0 : varS > 1e-18 ? Number((cov / varS).toFixed(2)) : 1.0;
    const corr = matrix[idx][0];
    const r2 = Number((corr * corr * 100).toFixed(1));
    const idio = Number(Math.max(0, 100 - r2).toFixed(1));
    const verdict: BetaDecompositionRow["verdict"] =
      idio >= 55 ? "True Diversifier" : Math.abs(beta) >= 1.25 ? "High-Beta SOL Proxy" : "Moderate Beta";

    return {
      symbol: a.symbol,
      name: a.name,
      betaToSol: beta,
      corrToSol: corr,
      rSquaredPct: r2,
      idiosyncraticSharePct: idio,
      annualVolPct: Number((computeSparklineAnnualVol(a.sparkline7d) * 100).toFixed(1)),
      return7dPct: Number(a.change7dPct.toFixed(1)),
      verdict,
    };
  });

  return {
    symbols: chosen.map((c) => c.symbol),
    matrix,
    betaRows,
    avgOffDiagCorr: offCount > 0 ? Number((offSum / offCount).toFixed(2)) : 0,
  };
}

export function computeDownsideRisk(assets: EcoAsset[]): DownsideRiskRow[] {
  const STABLES = new Set(["USDT", "USDC", "USD1", "USDS", "FDUSD", "PYUSD", "DAI"]);
  const eligible = assets.filter((a) => !STABLES.has(a.symbol) && a.sparkline7d.length >= 24);
  const sol = eligible.find((a) => a.id === "solana" || a.symbol === "SOL");
  if (!sol) return [];

  const solReturns = logReturns(sol.sparkline7d);
  const candidates = [...eligible]
    .filter((a) => a.id !== sol.id && a.symbol !== "WSOL")
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd);

  return candidates.slice(0, 9).map((asset) => {
    const assetReturns = logReturns(asset.sparkline7d);
    const count = Math.min(solReturns.length, assetReturns.length);
    const alignedSol = solReturns.slice(-count);
    const alignedAsset = assetReturns.slice(-count);
    const downIndices = alignedSol
      .map((value, index) => (value < 0 ? index : -1))
      .filter((index) => index >= 0);
    const downSol = downIndices.map((index) => alignedSol[index]);
    const downAsset = downIndices.map((index) => alignedAsset[index]);
    const meanSol = downSol.reduce((sum, value) => sum + value, 0) / Math.max(1, downSol.length);
    const meanAsset = downAsset.reduce((sum, value) => sum + value, 0) / Math.max(1, downAsset.length);
    let covariance = 0;
    let solVariance = 0;
    for (let index = 0; index < downSol.length; index++) {
      const solDelta = downSol[index] - meanSol;
      covariance += (downAsset[index] - meanAsset) * solDelta;
      solVariance += solDelta * solDelta;
    }

    return {
      symbol: asset.symbol,
      name: asset.name,
      downsideBeta: downSol.length >= 4 && solVariance > 1e-18 ? Number((covariance / solVariance).toFixed(2)) : 0,
      downsideCorrelation: downSol.length >= 4 ? pearsonCorrelation(downAsset, downSol) : 0,
      meanReturnWhenSolDownPct: Number(((Math.exp(meanAsset) - 1) * 100).toFixed(2)),
      downHourCount: downSol.length,
    };
  });
}
