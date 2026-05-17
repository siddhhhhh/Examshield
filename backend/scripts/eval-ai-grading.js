#!/usr/bin/env node
// Evaluate Gemini essay grader against a fixture set of human-graded answers.
//
// Usage:
//   node scripts/eval-ai-grading.js [--fixture path/to/fixture.json] [--repeat 1]
//
// Fixture format (JSON array):
// [
//   {
//     "questionText": "Explain the difference between TCP and UDP.",
//     "rubric": [
//       { "criterion": "Correctness",   "description": "Accurate statements about both protocols",   "maxPoints": 4 },
//       { "criterion": "Completeness",  "description": "Covers reliability, ordering, use cases",     "maxPoints": 4 },
//       { "criterion": "Clarity",       "description": "Well-organized, easy to follow",              "maxPoints": 2 }
//     ],
//     "maxPoints": 10,
//     "samples": [
//       { "studentAnswer": "TCP is reliable...", "humanScore": 9 },
//       { "studentAnswer": "TCP good, UDP fast", "humanScore": 3 },
//       ...
//     ]
//   },
//   ...
// ]
//
// Prints:
//   - per-question mean absolute error (MAE) and Pearson correlation
//   - overall MAE, RMSE, Pearson r, Spearman rho
//   - mean confidence reported by the model
//   - within-1-point and within-2-point agreement rates (good for resume blurb)

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradeEssayAnswer } from '../src/services/gemini.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- arg parsing ----------
function getArg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1];
}
const fixturePath = path.resolve(__dirname, getArg('fixture', './fixtures/ai-grading.sample.json'));
const repeat = Math.max(1, Math.min(5, Number(getArg('repeat', 1))));

if (!fs.existsSync(fixturePath)) {
  console.error(`Fixture not found: ${fixturePath}`);
  console.error('Pass --fixture <path> or create scripts/fixtures/ai-grading.sample.json');
  process.exit(1);
}

const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
if (!Array.isArray(fixture) || fixture.length === 0) {
  console.error('Fixture must be a non-empty JSON array of { questionText, rubric, maxPoints, samples }');
  process.exit(1);
}

// ---------- stats helpers ----------
function mean(xs) { return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0; }
function std(xs) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}
function pearson(xs, ys) {
  if (xs.length !== ys.length || xs.length < 2) return NaN;
  const mx = mean(xs), my = mean(ys);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? NaN : num / den;
}
function rank(xs) {
  // Average-rank for ties.
  const indexed = xs.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array(xs.length);
  for (let i = 0; i < indexed.length; ) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avg;
    i = j + 1;
  }
  return ranks;
}
function spearman(xs, ys) { return pearson(rank(xs), rank(ys)); }

// ---------- run ----------
const humanAll = [];
const aiAll = [];
const confidenceAll = [];
const perQuestion = [];

console.log(`\nEvaluating ${fixture.length} question(s), ${fixture.reduce((s, q) => s + (q.samples?.length || 0), 0)} sample(s), repeat=${repeat}\n`);

for (const q of fixture) {
  if (!q.questionText || !Array.isArray(q.samples) || !q.maxPoints) {
    console.warn('Skipping malformed question entry');
    continue;
  }
  const humans = [];
  const ais = [];
  const confs = [];

  for (const s of q.samples) {
    const humanScore = Number(s.humanScore);
    if (!Number.isFinite(humanScore)) continue;

    // Average across `repeat` calls to reduce LLM variance.
    let aiSum = 0, confSum = 0, ok = 0;
    for (let r = 0; r < repeat; r++) {
      try {
        const out = await gradeEssayAnswer({
          questionText: q.questionText,
          rubric: q.rubric,
          studentAnswer: s.studentAnswer,
          maxPoints: q.maxPoints,
          sampleAnswer: q.sampleAnswer,
        });
        aiSum += out.suggestedPoints;
        confSum += out.confidence ?? 0;
        ok++;
      } catch (err) {
        console.error(`  ! grading call failed: ${err.message}`);
      }
    }
    if (ok === 0) continue;
    const aiScore = aiSum / ok;
    const conf = confSum / ok;

    humans.push(humanScore);
    ais.push(aiScore);
    confs.push(conf);
    humanAll.push(humanScore);
    aiAll.push(aiScore);
    confidenceAll.push(conf);

    process.stdout.write(`  ${humanScore.toFixed(1)} vs ${aiScore.toFixed(1)} (conf ${conf.toFixed(2)})\n`);
  }

  if (humans.length === 0) continue;
  const mae = mean(humans.map((h, i) => Math.abs(h - ais[i])));
  const r = pearson(humans, ais);
  perQuestion.push({ question: q.questionText.slice(0, 60), n: humans.length, mae, r });
  console.log(`  -> question MAE=${mae.toFixed(2)}  r=${(Number.isNaN(r) ? 'n/a' : r.toFixed(3))}\n`);
}

// ---------- overall ----------
if (humanAll.length === 0) {
  console.error('No samples graded successfully.');
  process.exit(1);
}
const diffs = humanAll.map((h, i) => h - aiAll[i]);
const mae = mean(diffs.map(Math.abs));
const rmse = Math.sqrt(mean(diffs.map((d) => d * d)));
const r = pearson(humanAll, aiAll);
const rho = spearman(humanAll, aiAll);
const within1 = diffs.filter((d) => Math.abs(d) <= 1).length / diffs.length;
const within2 = diffs.filter((d) => Math.abs(d) <= 2).length / diffs.length;

console.log('========== OVERALL ==========');
console.log(`samples:         ${humanAll.length}`);
console.log(`mean human:      ${mean(humanAll).toFixed(2)} (sd ${std(humanAll).toFixed(2)})`);
console.log(`mean AI:         ${mean(aiAll).toFixed(2)} (sd ${std(aiAll).toFixed(2)})`);
console.log(`MAE:             ${mae.toFixed(3)}`);
console.log(`RMSE:            ${rmse.toFixed(3)}`);
console.log(`Pearson r:       ${(Number.isNaN(r) ? 'n/a' : r.toFixed(3))}`);
console.log(`Spearman rho:    ${(Number.isNaN(rho) ? 'n/a' : rho.toFixed(3))}`);
console.log(`within 1 point:  ${(within1 * 100).toFixed(1)}%`);
console.log(`within 2 points: ${(within2 * 100).toFixed(1)}%`);
console.log(`mean confidence: ${mean(confidenceAll).toFixed(3)}`);
console.log('=============================\n');
