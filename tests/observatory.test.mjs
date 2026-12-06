import test from "node:test";
import assert from "node:assert/strict";

function computeGini(values) {
  const clean = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const n = clean.length;
  const total = clean.reduce((a, b) => a + b, 0);
  let w = 0;
  for (let i = 0; i < n; i++) w += (2 * (i + 1) - n - 1) * clean[i];
  return Number((w / (n * total)).toFixed(4));
}

function fitZipf(caps) {
  const ranked = [...caps].sort((a, b) => b - a);
  const xs = ranked.map((_, i) => Math.log(i + 1));
  const ys = ranked.map((v) => Math.log(v));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let cov = 0, vx = 0, vy = 0;
  for (let i = 0; i < xs.length; i++) {
    cov += (xs[i] - mx) * (ys[i] - my);
    vx += (xs[i] - mx) ** 2;
    vy += (ys[i] - my) ** 2;
  }
  return { alpha: Number((-cov / vx).toFixed(3)), rSquared: Number(((cov * cov) / (vx * vy)).toFixed(4)) };
}

function pearson(a, b) {
  const n = Math.min(a.length, b.length);
  const ma = a.reduce((x, y) => x + y, 0) / n;
  const mb = b.reduce((x, y) => x + y, 0) / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return Number((num / Math.sqrt(da * db)).toFixed(4));
}

test("Exact Zipf power law synthetic series recovers exact alpha=1.500 and R^2=1.0000", () => {
  const caps = Array.from({ length: 25 }, (_, i) => 1e10 * Math.pow(i + 1, -1.5));
  const res = fitZipf(caps);
  assert.equal(res.alpha, 1.5);
  assert.equal(res.rSquared, 1);
});

test("Gini coefficient equals 0 for uniform distribution and increases strictly with skew", () => {
  const uniform = computeGini([100, 100, 100, 100, 100]);
  const skewed = computeGini([10000, 100, 50, 20, 10]);
  assert.equal(uniform, 0);
  assert.ok(skewed > 0.75, `Expected highly skewed Gini > 0.75, got ${skewed}`);
});

test("Pearson correlation returns +1.0 for identical linear series and -1.0 for exact inverse", () => {
  const x = [0.01, -0.02, 0.03, -0.01, 0.04, -0.03];
  const same = x.map((v) => v * 2.5);
  const inv = x.map((v) => -v * 1.3);
  assert.equal(pearson(x, same), 1);
  assert.equal(pearson(x, inv), -1);
});
