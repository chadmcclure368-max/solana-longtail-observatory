import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCorrelationAndBeta,
  computeDownsideRisk,
  computeGini,
  computeZipfAnalysis,
  pearsonCorrelation,
} from "../src/lib/statsEngine.ts";

function asset(symbol, marketCapUsd, volume24hUsd, sparkline7d = Array.from(
  { length: 25 },
  (_, index) => 1 + 0.01 * index + 0.02 * Math.sin(index + symbol.length),
)) {
  return {
    id: symbol.toLowerCase(), symbol, name: symbol, image: "", priceUsd: 1,
    marketCapUsd, volume24hUsd, change1hPct: 0, change24hPct: 0,
    change7dPct: 0, sparkline7d,
  };
}

test("Zipf analysis recovers the exact synthetic power law", () => {
  const assets = Array.from({ length: 25 }, (_, i) =>
    asset(`T${i + 1}`, 1e10 * Math.pow(i + 1, -1.5), 100 - i),
  );
  const result = computeZipfAnalysis(assets);
  assert.equal(result.alpha, 1.5);
  assert.equal(result.rSquared, 1);
});

test("Gini is zero for uniform values and filters invalid observations", () => {
  assert.equal(computeGini([100, 100, 100, 100, 100]), 0);
  assert.equal(computeGini([10000, 100, 50, 20, 10, 0, -2, Number.NaN]), computeGini([10000, 100, 50, 20, 10]));
  assert.ok(computeGini([10000, 100, 50, 20, 10]) > 0.75);
});

test("Pearson correlation handles identical and inverse return series", () => {
  const values = [0.01, -0.02, 0.03, -0.01, 0.04, -0.03];
  assert.equal(pearsonCorrelation(values, values.map((value) => value * 2.5)), 1);
  assert.equal(pearsonCorrelation(values, values.map((value) => -value * 1.3)), -1);
});

test("correlation matrix selects the highest-volume assets after anchoring SOL", () => {
  const assets = [{ ...asset("SOL", 1_000_000, 1), id: "solana" }];
  for (let rank = 1; rank <= 11; rank++) assets.push(asset(`A${rank}`, 100_000 - rank, rank));
  const result = computeCorrelationAndBeta(assets);
  assert.deepEqual(result.symbols, ["SOL", "A11", "A10", "A9", "A8", "A7", "A6", "A5", "A4", "A3"]);
  assert.equal(result.matrix.length, 10);
  assert.ok(result.matrix.every((row) => row.length === 10));
});

test("downside risk isolates SOL-down hours and ranks the liquid universe", () => {
  const solLogReturns = Array.from({ length: 24 }, (_, index) => [
    -0.01, 0.015, -0.02, 0.01,
  ][index % 4]);
  const pricesForMultiplier = (multiplier) => solLogReturns.reduce(
    (prices, value) => [...prices, prices.at(-1) * Math.exp(value * multiplier)],
    [100],
  );
  const solPrices = pricesForMultiplier(1);
  const assets = [{ ...asset("SOL", 1_000_000, 1, solPrices), id: "solana" }];
  for (let rank = 1; rank <= 10; rank++) {
    const multiplier = rank === 10 ? 0 : 0.1 * rank;
    const prices = pricesForMultiplier(multiplier);
    assets.push(asset(`A${rank}`, 100_000 - rank, rank, prices));
  }

  const result = computeDownsideRisk(assets);
  assert.equal(result.length, 9);
  assert.deepEqual(result.map((row) => row.symbol), ["A10", "A9", "A8", "A7", "A6", "A5", "A4", "A3", "A2"]);
  assert.ok(result.every((row) => row.downHourCount === 12));
  assert.ok(result[0].downsideBeta < result.at(-1).downsideBeta);
  assert.ok(result.every((row) => Number.isFinite(row.downsideCorrelation)));
});

test("downside risk returns no rows without a SOL anchor", () => {
  assert.deepEqual(computeDownsideRisk([asset("A", 100, 100)]), []);
});
