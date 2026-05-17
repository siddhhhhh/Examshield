// Unit tests for the IP-based rate limiter (in-memory fallback path).
//
// We don't spin up Redis here — we exercise the fallback branch by leaving REDIS_URL
// unset (getRedis() returns null in that case), which is exactly the path most dev /
// CI environments take.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { rateLimitByIp } from '../src/middlewares/rateLimit.middleware.js';

// Minimal req/res/next stand-ins. The middleware uses req.ip and may throw an ApiError;
// our shim captures whatever happens.
function callLimiter(limiter, ip) {
  return new Promise((resolve) => {
    const req = { ip };
    const res = {};
    const next = (err) => resolve({ ok: !err, err });
    // The asyncHandler wrapper will reject upstream; catch via .catch on the promise.
    Promise.resolve(limiter(req, res, next)).catch((err) => resolve({ ok: false, err }));
  });
}

test('rateLimitByIp: allows requests under the limit', async () => {
  const limiter = rateLimitByIp({ prefix: 'test1', windowSec: 60, max: 3 });
  for (let i = 0; i < 3; i++) {
    const r = await callLimiter(limiter, '1.1.1.1');
    assert.equal(r.ok, true, `request ${i + 1} should pass`);
  }
});

test('rateLimitByIp: blocks the (max+1)-th request from the same IP', async () => {
  const limiter = rateLimitByIp({ prefix: 'test2', windowSec: 60, max: 3 });
  for (let i = 0; i < 3; i++) await callLimiter(limiter, '2.2.2.2');
  const r = await callLimiter(limiter, '2.2.2.2');
  assert.equal(r.ok, false);
  assert.equal(r.err?.statusCode, 429);
});

test('rateLimitByIp: counter is per-IP, not global', async () => {
  const limiter = rateLimitByIp({ prefix: 'test3', windowSec: 60, max: 2 });
  // Fill up IP A.
  for (let i = 0; i < 2; i++) await callLimiter(limiter, '3.3.3.3');
  const blocked = await callLimiter(limiter, '3.3.3.3');
  assert.equal(blocked.ok, false);
  // IP B is still fresh.
  const fresh = await callLimiter(limiter, '4.4.4.4');
  assert.equal(fresh.ok, true);
});

test('rateLimitByIp: window expiry refills the bucket', async () => {
  // Use a 1-second window. Fire max+1 requests instantly (last is blocked), then
  // wait past the window and confirm the next request passes.
  const limiter = rateLimitByIp({ prefix: 'test4', windowSec: 1, max: 2 });
  await callLimiter(limiter, '5.5.5.5');
  await callLimiter(limiter, '5.5.5.5');
  const blocked = await callLimiter(limiter, '5.5.5.5');
  assert.equal(blocked.ok, false);
  await new Promise((r) => setTimeout(r, 1100));
  const refreshed = await callLimiter(limiter, '5.5.5.5');
  assert.equal(refreshed.ok, true);
});

test('rateLimitByIp: validates required options', () => {
  assert.throws(() => rateLimitByIp({}), /prefix, windowSec, and max are required/);
  assert.throws(() => rateLimitByIp({ prefix: 'x' }), /required/);
});

test('rateLimitByIp: surfaces a custom error message', async () => {
  const limiter = rateLimitByIp({ prefix: 'test5', windowSec: 60, max: 1, message: 'custom 429' });
  await callLimiter(limiter, '6.6.6.6');
  const blocked = await callLimiter(limiter, '6.6.6.6');
  assert.equal(blocked.ok, false);
  assert.equal(blocked.err?.message, 'custom 429');
});
