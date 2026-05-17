// IRT (Item Response Theory) math for Computer-Adaptive Testing.
//
// Conventions:
//   theta — student ability (logit scale; ~N(0,1) for a typical population)
//   b     — item difficulty (same scale as theta)
//   a     — item discrimination (>0; ~1 for an average item, ~2 for very discriminating)
//
// 2PL model:           P(correct | theta, a, b) = 1 / (1 + exp(-a * (theta - b)))
// Item information:    I_i(theta) = a_i^2 * P_i * (1 - P_i)
// Test information:    I(theta)   = sum_i I_i(theta)
// SE of MLE estimate:  SE(theta)  = 1 / sqrt(I(theta))
//
// MLE for theta given observed responses x_i ∈ {0,1}:
//   d log L / d theta   = sum_i a_i * (x_i - P_i)
//   d² log L / d theta² = -sum_i a_i^2 * P_i * (1 - P_i)
// Newton-Raphson:       theta_{k+1} = theta_k + grad / |hess|
//
// All functions here are pure — no DB, no IO, no Prisma. Easy to unit-test.

// Clamp theta to a wide-but-finite range. Without this, all-correct or all-wrong response
// patterns diverge to ±∞ and crash the next-item selector.
const THETA_MIN = -4;
const THETA_MAX = 4;
const A_MIN = 0.1;
const A_MAX = 4;

/** Logistic / sigmoid, safe for large negative arguments. */
function sigmoid(z) {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

/**
 * 2PL probability of a correct response.
 * @param {number} theta
 * @param {number} b
 * @param {number} a
 * @returns {number} in (0, 1)
 */
export function probabilityCorrect(theta, b, a = 1) {
  const aClamped = Math.min(Math.max(a, A_MIN), A_MAX);
  return sigmoid(aClamped * (theta - b));
}

/**
 * Fisher information for one item at the given theta. Higher means the item is more
 * informative for a student of that ability (i.e. the item's outcome will tell us more).
 * Maximized when P = 0.5, i.e. when item difficulty equals student ability.
 */
export function fisherInformation(theta, b, a = 1) {
  const aClamped = Math.min(Math.max(a, A_MIN), A_MAX);
  const p = probabilityCorrect(theta, b, aClamped);
  return aClamped * aClamped * p * (1 - p);
}

/** Sum of item information across all items at theta. */
export function testInformation(theta, items) {
  let info = 0;
  for (const it of items) info += fisherInformation(theta, it.b, it.a ?? 1);
  return info;
}

/** Standard error of the MLE at theta. Returns +Infinity if no information. */
export function standardError(theta, items) {
  const info = testInformation(theta, items);
  return info > 0 ? 1 / Math.sqrt(info) : Infinity;
}

/**
 * Maximum-likelihood estimate of theta given observed responses.
 *
 * Strategy: Newton-Raphson from a good starting point. If it fails to converge (rare for
 * 2PL but possible at boundary patterns), fall back to a coarse grid search.
 *
 * For all-correct or all-wrong response patterns the likelihood has no interior maximum
 * (theta wants to run to ±∞). We detect that and return the clamped boundary along with
 * a flag.
 *
 * @param {Array<{ b: number, a?: number }>} items   - one per response
 * @param {Array<0|1>}                       responses - same length as items
 * @param {object} [opts]
 * @param {number} [opts.start=0]            - initial theta
 * @param {number} [opts.maxIter=30]
 * @param {number} [opts.tol=1e-4]
 * @returns {{ theta: number, se: number, converged: boolean, boundaryHit: 'low' | 'high' | null }}
 */
export function estimateAbility(items, responses, opts = {}) {
  if (items.length !== responses.length) {
    throw new Error('items and responses length mismatch');
  }
  if (items.length === 0) {
    return { theta: 0, se: Infinity, converged: true, boundaryHit: null };
  }

  // Boundary patterns: the MLE is at ±∞. Use the clamped boundary as a pragmatic estimate.
  const sum = responses.reduce((s, r) => s + (r ? 1 : 0), 0);
  if (sum === 0) {
    return { theta: THETA_MIN, se: standardError(THETA_MIN, items), converged: true, boundaryHit: 'low' };
  }
  if (sum === responses.length) {
    return { theta: THETA_MAX, se: standardError(THETA_MAX, items), converged: true, boundaryHit: 'high' };
  }

  const { start = 0, maxIter = 30, tol = 1e-4 } = opts;
  let theta = start;
  let converged = false;

  for (let k = 0; k < maxIter; k++) {
    let grad = 0;
    let info = 0;
    for (let i = 0; i < items.length; i++) {
      const a = Math.min(Math.max(items[i].a ?? 1, A_MIN), A_MAX);
      const p = probabilityCorrect(theta, items[i].b, a);
      grad += a * (responses[i] - p);
      info += a * a * p * (1 - p);
    }
    if (info <= 1e-9) break;
    const step = grad / info;
    theta += step;
    if (theta < THETA_MIN) theta = THETA_MIN;
    if (theta > THETA_MAX) theta = THETA_MAX;
    if (Math.abs(step) < tol) { converged = true; break; }
  }

  // Fallback to grid search if NR didn't converge cleanly.
  if (!converged) {
    let bestTheta = theta;
    let bestLL = -Infinity;
    for (let t = THETA_MIN; t <= THETA_MAX; t += 0.05) {
      let ll = 0;
      for (let i = 0; i < items.length; i++) {
        const p = probabilityCorrect(t, items[i].b, items[i].a ?? 1);
        ll += responses[i] ? Math.log(Math.max(p, 1e-9)) : Math.log(Math.max(1 - p, 1e-9));
      }
      if (ll > bestLL) { bestLL = ll; bestTheta = t; }
    }
    theta = bestTheta;
    converged = true;
  }

  return { theta, se: standardError(theta, items), converged, boundaryHit: null };
}

/**
 * Pick the next item to deliver. Default policy: maximum Fisher information.
 *
 * `randomesquePool` (default 5) softens the selection by picking uniformly from the top-K
 * items by information. This is the standard CAT trick to avoid item overexposure (the
 * single most-informative item being given to every student of a given ability).
 *
 * @param {Array<{ id: string, b: number, a?: number }>} available   - candidate items
 * @param {number} theta                                              - current ability estimate
 * @param {object} [opts]
 * @param {number}      [opts.randomesquePool=5]
 * @param {() => number}[opts.random=Math.random]                     - injectable RNG (for tests)
 * @returns {{ id: string, b: number, a?: number, information: number } | null}
 */
export function selectNextItem(available, theta, opts = {}) {
  if (!Array.isArray(available) || available.length === 0) return null;
  const { randomesquePool = 5, random = Math.random } = opts;
  const scored = available.map((it) => ({ ...it, information: fisherInformation(theta, it.b, it.a ?? 1) }));
  scored.sort((x, y) => y.information - x.information);
  const k = Math.min(scored.length, Math.max(1, randomesquePool));
  const idx = Math.floor(random() * k);
  return scored[Math.min(idx, k - 1)];
}

/**
 * Stopping rule. Returns true if the test should terminate after the current response.
 *
 * Rules (in order):
 *   1. Below `minQuestions` — never stop.
 *   2. At/above `maxQuestions` — always stop.
 *   3. Otherwise stop if SE(theta) <= targetStandardError.
 *
 * @param {object} args
 * @param {number} args.responseCount
 * @param {number} args.se
 * @param {object} args.config - { minQuestions, maxQuestions, targetStandardError }
 */
export function shouldStop({ responseCount, se, config }) {
  const min = Math.max(1, Number(config?.minQuestions ?? 5));
  const max = Math.max(min, Number(config?.maxQuestions ?? 25));
  const target = Number(config?.targetStandardError ?? 0.3);
  if (responseCount < min) return false;
  if (responseCount >= max) return true;
  return Number.isFinite(se) && se <= target;
}

/** Default adaptive config — used when an exam was opted into adaptive mode without explicit config. */
export const DEFAULT_ADAPTIVE_CONFIG = Object.freeze({
  minQuestions: 5,
  maxQuestions: 25,
  targetStandardError: 0.3,
  startDifficulty: 0,
});

/** Normalize / fill in an adaptive config blob from the DB. */
export function resolveAdaptiveConfig(raw) {
  const cfg = (raw && typeof raw === 'object') ? raw : {};
  return {
    minQuestions: Math.max(1, Number(cfg.minQuestions ?? DEFAULT_ADAPTIVE_CONFIG.minQuestions)),
    maxQuestions: Math.max(1, Number(cfg.maxQuestions ?? DEFAULT_ADAPTIVE_CONFIG.maxQuestions)),
    targetStandardError: Math.max(0.01, Number(cfg.targetStandardError ?? DEFAULT_ADAPTIVE_CONFIG.targetStandardError)),
    startDifficulty: Number.isFinite(Number(cfg.startDifficulty)) ? Number(cfg.startDifficulty) : DEFAULT_ADAPTIVE_CONFIG.startDifficulty,
  };
}

export const IRT_BOUNDS = Object.freeze({ THETA_MIN, THETA_MAX, A_MIN, A_MAX });
