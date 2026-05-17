// Unit tests for utils/stats.js (pure helpers used by IRT calibration).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mean, std, probit, pearson } from '../src/utils/stats.js';

const approxEq = (a, b, eps = 1e-4) => assert.ok(
  Math.abs(a - b) < eps,
  `expected ${a} ≈ ${b} (Δ=${Math.abs(a - b).toExponential(2)}, eps=${eps})`,
);

// =====================================================================================
// mean
// =====================================================================================

test('mean: empty array → 0', () => {
  assert.equal(mean([]), 0);
});

test('mean: known values', () => {
  approxEq(mean([1, 2, 3, 4, 5]), 3);
  approxEq(mean([-1, 0, 1]), 0);
  approxEq(mean([10]), 10);
});

// =====================================================================================
// std (sample standard deviation, n-1 denominator)
// =====================================================================================

test('std: < 2 elements → 0', () => {
  assert.equal(std([]), 0);
  assert.equal(std([5]), 0);
});

test('std: known values', () => {
  // Population [2,4,4,4,5,5,7,9] has sample sd ≈ 2.13809...
  approxEq(std([2, 4, 4, 4, 5, 5, 7, 9]), 2.138089935299395, 1e-6);
  // Constant array has sd = 0.
  approxEq(std([3, 3, 3, 3]), 0);
});

// =====================================================================================
// probit (standard normal inverse CDF)
// =====================================================================================

test('probit: 0.5 maps to 0', () => {
  approxEq(probit(0.5), 0, 1e-6);
});

test('probit: matches canonical z-values', () => {
  // Standard z-values: probit(0.975) ≈ 1.959964, probit(0.025) ≈ -1.959964.
  approxEq(probit(0.975), 1.959964, 1e-4);
  approxEq(probit(0.025), -1.959964, 1e-4);
  // 1-sigma tails.
  approxEq(probit(0.8413447), 1.0, 1e-3);
  approxEq(probit(0.1586553), -1.0, 1e-3);
});

test('probit: extreme tails handled in the asymptotic branch', () => {
  approxEq(probit(0.001), -3.0902, 1e-3);
  approxEq(probit(0.999), 3.0902, 1e-3);
});

test('probit: clamps p ∈ {0, 1}', () => {
  // Documented: degenerate inputs return ±4 rather than ±∞.
  assert.equal(probit(0), -4);
  assert.equal(probit(1), 4);
  assert.equal(probit(-0.5), -4);
  assert.equal(probit(2), 4);
});

test('probit: monotonic on the open interval', () => {
  let prev = -Infinity;
  for (let p = 0.05; p <= 0.95 + 1e-9; p += 0.05) {
    const z = probit(p);
    assert.ok(z > prev, `non-monotonic at p=${p}: ${prev} → ${z}`);
    prev = z;
  }
});

// =====================================================================================
// pearson
// =====================================================================================

test('pearson: perfect positive correlation = 1', () => {
  approxEq(pearson([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]), 1);
});

test('pearson: perfect negative correlation = -1', () => {
  approxEq(pearson([1, 2, 3, 4, 5], [10, 8, 6, 4, 2]), -1);
});

test('pearson: zero correlation for orthogonal patterns', () => {
  // Symmetric pattern around the mean — covariance is 0.
  approxEq(pearson([-2, -1, 0, 1, 2], [4, 1, 0, 1, 4]), 0, 1e-10);
});

test('pearson: NaN when one side is constant', () => {
  assert.ok(Number.isNaN(pearson([1, 2, 3], [5, 5, 5])));
});

test('pearson: NaN on length mismatch', () => {
  assert.ok(Number.isNaN(pearson([1, 2], [1, 2, 3])));
});

test('pearson: NaN on too-short input', () => {
  assert.ok(Number.isNaN(pearson([1], [2])));
});

test('pearson: known intermediate value', () => {
  // Calculated by hand / R: cor(c(1,2,3,4), c(1,3,2,4)) ≈ 0.8
  approxEq(pearson([1, 2, 3, 4], [1, 3, 2, 4]), 0.8, 1e-6);
});
