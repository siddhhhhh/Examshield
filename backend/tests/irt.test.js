// Unit tests for the IRT engine. Uses Node's built-in test runner (node:test) — zero deps.
//
// Run with:  npm test
// Or:        node --test tests/irt.test.js

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  probabilityCorrect,
  fisherInformation,
  testInformation,
  standardError,
  estimateAbility,
  selectNextItem,
  shouldStop,
  resolveAdaptiveConfig,
  DEFAULT_ADAPTIVE_CONFIG,
  IRT_BOUNDS,
} from '../src/services/irt.service.js';

// --- helpers ---
const approxEq = (a, b, eps = 1e-6) => assert.ok(
  Math.abs(a - b) < eps,
  `expected ${a} ≈ ${b} (Δ=${Math.abs(a - b).toExponential(2)}, eps=${eps})`,
);

// =====================================================================================
// probabilityCorrect (2PL logistic)
// =====================================================================================

test('probabilityCorrect: P(θ=b) = 0.5 for any discrimination', () => {
  approxEq(probabilityCorrect(0, 0, 1), 0.5);
  approxEq(probabilityCorrect(1, 1, 2), 0.5);
  approxEq(probabilityCorrect(-2, -2, 0.5), 0.5);
});

test('probabilityCorrect: monotonic increasing in θ', () => {
  const ps = [-3, -2, -1, 0, 1, 2, 3].map((t) => probabilityCorrect(t, 0, 1));
  for (let i = 1; i < ps.length; i++) {
    assert.ok(ps[i] > ps[i - 1], `non-monotonic at ${i}: ${ps[i - 1]} → ${ps[i]}`);
  }
});

test('probabilityCorrect: asymptotes 0 and 1', () => {
  assert.ok(probabilityCorrect(-100, 0, 1) < 1e-9);
  assert.ok(probabilityCorrect(100, 0, 1) > 1 - 1e-9);
});

test('probabilityCorrect: higher discrimination = steeper curve', () => {
  // At θ slightly above b, higher a should give a higher probability.
  const lowA = probabilityCorrect(0.5, 0, 0.5);
  const highA = probabilityCorrect(0.5, 0, 2.0);
  assert.ok(highA > lowA);
});

test('probabilityCorrect: numerically stable at extreme θ', () => {
  // Logistic implementation should never produce NaN, Infinity, or out-of-range values.
  for (const t of [-1e6, -1000, -10, 0, 10, 1000, 1e6]) {
    const p = probabilityCorrect(t, 0, 1);
    assert.ok(Number.isFinite(p), `non-finite at θ=${t}`);
    assert.ok(p >= 0 && p <= 1, `out of range at θ=${t}: ${p}`);
  }
});

// =====================================================================================
// Fisher information
// =====================================================================================

test('fisherInformation: maximized at θ = b', () => {
  // For any reasonable a, I(θ) should peak at θ = b.
  const b = 0.5;
  const a = 1.2;
  const grid = Array.from({ length: 41 }, (_, i) => -2 + i * 0.1);
  let maxI = -Infinity;
  let maxAt = null;
  for (const t of grid) {
    const I = fisherInformation(t, b, a);
    if (I > maxI) { maxI = I; maxAt = t; }
  }
  // Allow small grid resolution slop.
  approxEq(maxAt, b, 0.06);
});

test('fisherInformation: closed form at θ = b matches a²/4', () => {
  // I(b, b, a) = a² * 0.5 * (1 - 0.5) = a² / 4
  for (const a of [0.5, 1.0, 1.5, 2.0]) {
    approxEq(fisherInformation(0, 0, a), (a * a) / 4);
  }
});

test('fisherInformation: non-negative', () => {
  for (const t of [-5, -1, 0, 1, 5]) {
    for (const a of [0.3, 1.0, 2.5]) {
      assert.ok(fisherInformation(t, 0, a) >= 0);
    }
  }
});

// =====================================================================================
// Test information / standard error
// =====================================================================================

test('testInformation: sums item Fisher info', () => {
  const items = [{ b: 0, a: 1 }, { b: 1, a: 1.5 }, { b: -1, a: 0.8 }];
  const t = 0.5;
  const expected = items.reduce((s, it) => s + fisherInformation(t, it.b, it.a), 0);
  approxEq(testInformation(t, items), expected);
});

test('standardError: Infinity when no info', () => {
  assert.equal(standardError(0, []), Infinity);
});

test('standardError: 1 / sqrt(info)', () => {
  const items = [{ b: 0, a: 1 }, { b: 0, a: 1 }, { b: 0, a: 1 }, { b: 0, a: 1 }];
  // At θ = 0, I_item = 0.25, total = 1.0, SE = 1.0
  approxEq(standardError(0, items), 1.0);
});

// =====================================================================================
// estimateAbility (Newton-Raphson MLE)
// =====================================================================================

test('estimateAbility: empty responses → θ=0, SE=∞', () => {
  const out = estimateAbility([], []);
  approxEq(out.theta, 0);
  assert.equal(out.se, Infinity);
});

test('estimateAbility: all-correct pattern → θ at upper boundary', () => {
  const items = [{ b: 0, a: 1 }, { b: 0.5, a: 1 }, { b: -0.5, a: 1 }];
  const out = estimateAbility(items, [1, 1, 1]);
  approxEq(out.theta, IRT_BOUNDS.THETA_MAX);
  assert.equal(out.boundaryHit, 'high');
});

test('estimateAbility: all-wrong pattern → θ at lower boundary', () => {
  const items = [{ b: 0, a: 1 }, { b: 0.5, a: 1 }, { b: -0.5, a: 1 }];
  const out = estimateAbility(items, [0, 0, 0]);
  approxEq(out.theta, IRT_BOUNDS.THETA_MIN);
  assert.equal(out.boundaryHit, 'low');
});

test('estimateAbility: symmetric responses around b=0 → θ≈0', () => {
  // 5 items at b=0 with a=1. 2 right, 3 wrong → θ slightly below 0.
  // 3 right, 2 wrong → θ slightly above 0. Either way, |θ| should be small.
  const items = Array.from({ length: 5 }, () => ({ b: 0, a: 1 }));
  const half = estimateAbility(items, [1, 1, 0, 0, 0]);
  // Don't pin to exact value (MLE on small n is noisy) — just check it's in the lower half.
  assert.ok(half.theta < 0 && half.theta > -2);
  assert.ok(half.converged);
});

test('estimateAbility: high-ability pattern → θ > 0', () => {
  // Student gets hard items right, easy items right. θ should be high.
  const items = [
    { b: -2, a: 1 }, { b: -1, a: 1 }, { b: 0, a: 1 }, { b: 1, a: 1 }, { b: 2, a: 1 },
  ];
  const out = estimateAbility(items, [1, 1, 1, 1, 1]);
  // Boundary hit; documented value but the magnitude > 1 is the meaningful assertion.
  assert.ok(out.theta > 1);
});

test('estimateAbility: low-ability pattern → θ < 0', () => {
  const items = [
    { b: -2, a: 1 }, { b: -1, a: 1 }, { b: 0, a: 1 }, { b: 1, a: 1 }, { b: 2, a: 1 },
  ];
  const out = estimateAbility(items, [1, 0, 0, 0, 0]);
  assert.ok(out.theta < 0);
  assert.ok(out.converged);
});

test('estimateAbility: SE shrinks as test length grows', () => {
  // Plug in a true θ, generate responses deterministically, and check SE decreases with N.
  // Use a fixed seed via a tiny LCG so the test is deterministic.
  let seed = 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x100000000; };
  const trueTheta = 0.5;

  function simulate(n) {
    const items = [];
    const responses = [];
    for (let i = 0; i < n; i++) {
      const b = (rand() - 0.5) * 4; // U(-2, 2)
      const a = 0.8 + rand() * 0.6; // U(0.8, 1.4)
      items.push({ b, a });
      const p = probabilityCorrect(trueTheta, b, a);
      responses.push(rand() < p ? 1 : 0);
    }
    return estimateAbility(items, responses);
  }

  const small = simulate(5);
  const big = simulate(40);
  // SE strictly decreases as we gather more information.
  assert.ok(big.se < small.se, `expected SE to shrink: 5-item SE=${small.se}, 40-item SE=${big.se}`);
});

test('estimateAbility: converges in <= 30 iterations for typical cases', () => {
  const items = [{ b: -1, a: 1 }, { b: 0, a: 1 }, { b: 1, a: 1 }];
  const out = estimateAbility(items, [1, 1, 0]);
  assert.ok(out.converged);
});

// =====================================================================================
// selectNextItem
// =====================================================================================

test('selectNextItem: returns null for empty pool', () => {
  assert.equal(selectNextItem([], 0), null);
});

test('selectNextItem: with randomesquePool=1, picks max-info item', () => {
  // At θ = 0, info is maximized when b is closest to 0 (for equal a).
  const pool = [
    { id: 'easy', b: -2, a: 1 },
    { id: 'mid', b: 0, a: 1 },   // best at θ = 0
    { id: 'hard', b: 2, a: 1 },
  ];
  const picked = selectNextItem(pool, 0, { randomesquePool: 1 });
  assert.equal(picked.id, 'mid');
  // Information field is populated.
  approxEq(picked.information, 0.25);
});

test('selectNextItem: respects randomesquePool with injected RNG', () => {
  const pool = [
    { id: 'a', b: 0.0, a: 1 },
    { id: 'b', b: 0.1, a: 1 },
    { id: 'c', b: 0.2, a: 1 },
    { id: 'd', b: 3.0, a: 1 },
  ];
  // With pool size 2 and random() = 0.6, idx = floor(0.6 * 2) = 1 → second-best item.
  const picked = selectNextItem(pool, 0, { randomesquePool: 2, random: () => 0.6 });
  assert.equal(picked.id, 'b');
});

test('selectNextItem: ignores items whose info is dominated', () => {
  // The discriminating item should always beat the noisy item at any θ near 0.
  const pool = [
    { id: 'noisy', b: 0, a: 0.2 },
    { id: 'good', b: 0, a: 2.0 },
  ];
  const picked = selectNextItem(pool, 0, { randomesquePool: 1 });
  assert.equal(picked.id, 'good');
});

// =====================================================================================
// shouldStop
// =====================================================================================

test('shouldStop: false if below minQuestions', () => {
  assert.equal(shouldStop({ responseCount: 3, se: 0.1, config: { minQuestions: 5, maxQuestions: 25, targetStandardError: 0.3 } }), false);
});

test('shouldStop: true at maxQuestions even if SE high', () => {
  assert.equal(shouldStop({ responseCount: 25, se: Infinity, config: { minQuestions: 5, maxQuestions: 25, targetStandardError: 0.3 } }), true);
});

test('shouldStop: true if SE <= target after minQuestions', () => {
  assert.equal(shouldStop({ responseCount: 10, se: 0.25, config: { minQuestions: 5, maxQuestions: 25, targetStandardError: 0.3 } }), true);
});

test('shouldStop: false if SE > target between min and max', () => {
  assert.equal(shouldStop({ responseCount: 10, se: 0.5, config: { minQuestions: 5, maxQuestions: 25, targetStandardError: 0.3 } }), false);
});

// =====================================================================================
// resolveAdaptiveConfig
// =====================================================================================

test('resolveAdaptiveConfig: returns defaults for null/empty', () => {
  const cfg = resolveAdaptiveConfig(null);
  assert.equal(cfg.minQuestions, DEFAULT_ADAPTIVE_CONFIG.minQuestions);
  assert.equal(cfg.maxQuestions, DEFAULT_ADAPTIVE_CONFIG.maxQuestions);
  approxEq(cfg.targetStandardError, DEFAULT_ADAPTIVE_CONFIG.targetStandardError);
  approxEq(cfg.startDifficulty, DEFAULT_ADAPTIVE_CONFIG.startDifficulty);
});

test('resolveAdaptiveConfig: respects provided fields', () => {
  const cfg = resolveAdaptiveConfig({ minQuestions: 8, maxQuestions: 30, targetStandardError: 0.2, startDifficulty: -0.5 });
  assert.equal(cfg.minQuestions, 8);
  assert.equal(cfg.maxQuestions, 30);
  approxEq(cfg.targetStandardError, 0.2);
  approxEq(cfg.startDifficulty, -0.5);
});

test('resolveAdaptiveConfig: clamps non-positive minQuestions to 1', () => {
  const cfg = resolveAdaptiveConfig({ minQuestions: 0 });
  assert.equal(cfg.minQuestions, 1);
});

test('resolveAdaptiveConfig: clamps non-positive target SE to 0.01', () => {
  const cfg = resolveAdaptiveConfig({ targetStandardError: 0 });
  approxEq(cfg.targetStandardError, 0.01);
});
