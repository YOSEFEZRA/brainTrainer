import assert from 'node:assert/strict';
import { test } from 'node:test';

import { xpForSession } from '../src/services/engagement.ts';
import {
  STROOP_COLORS,
  STROOP_CONFIG,
  generateStroopTrial,
  stroopColorsFor,
  stroopTrialScore,
  summarizeStroop,
} from '../src/services/stroop-game.ts';

/** Deterministic RNG (mulberry32), same helper as the other game tests. */
function seededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('stroop config: 30s rounds, more colors and interference when harder', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    assert.equal(STROOP_CONFIG[difficulty].durationSeconds, 30);
  }
  assert.equal(stroopColorsFor('easy').length, 4);
  assert.equal(stroopColorsFor('medium').length, 4);
  assert.equal(stroopColorsFor('hard').length, 6);
  assert.ok(STROOP_CONFIG.easy.incongruentRatio < STROOP_CONFIG.medium.incongruentRatio);
  assert.ok(STROOP_CONFIG.medium.incongruentRatio < STROOP_CONFIG.hard.incongruentRatio);
  // Every color has a Hebrew label (buttons are never color-only).
  assert.ok(STROOP_COLORS.every((color) => color.nameHe.length > 0 && color.hex.startsWith('#')));
});

test('generated trials are valid and respect the incongruent ratio', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const rng = seededRng(1234);
    const allowed = new Set(stroopColorsFor(difficulty).map((color) => color.id));
    let incongruent = 0;
    const total = 2000;
    let previous = null;
    for (let i = 0; i < total; i += 1) {
      const trial = generateStroopTrial(difficulty, rng, previous);
      assert.ok(allowed.has(trial.wordColorId));
      assert.ok(allowed.has(trial.inkColorId));
      assert.equal(trial.congruent, trial.wordColorId === trial.inkColorId);
      if (previous) {
        assert.ok(
          previous.wordColorId !== trial.wordColorId ||
            previous.inkColorId !== trial.inkColorId,
          'never the exact same stimulus twice in a row',
        );
      }
      if (!trial.congruent) incongruent += 1;
      previous = trial;
    }
    const ratio = incongruent / total;
    const expected = STROOP_CONFIG[difficulty].incongruentRatio;
    assert.ok(Math.abs(ratio - expected) < 0.04, `${difficulty}: ${ratio} ≈ ${expected}`);
  }
});

test('trial score: 100 base, streak bonus capped at +50, wrong is 0', () => {
  assert.equal(stroopTrialScore(true, 0), 100);
  assert.equal(stroopTrialScore(true, 1), 110);
  assert.equal(stroopTrialScore(true, 5), 150);
  assert.equal(stroopTrialScore(true, 12), 150);
  assert.equal(stroopTrialScore(false, 7), 0);
});

test('summary computes accuracy, median, streak, score and incongruent accuracy', () => {
  const summary = summarizeStroop([
    { correct: true, ms: 800, congruent: true },
    { correct: true, ms: 600, congruent: false },
    { correct: false, ms: 900, congruent: false },
    { correct: true, ms: 700, congruent: false },
    { correct: true, ms: 500, congruent: false },
    { correct: true, ms: 1000, congruent: true },
  ]);
  assert.equal(summary.trials, 6);
  assert.equal(summary.correct, 5);
  assert.equal(summary.accuracyPercent, 83);
  assert.equal(summary.medianMs, 750); // sorted 500,600,700,800,900,1000
  assert.equal(summary.bestStreak, 3);
  // 100 + 110 + 0 + 100 + 110 + 120
  assert.equal(summary.score, 540);
  assert.equal(summary.incongruentTrials, 4);
  assert.equal(summary.incongruentCorrect, 3);
  assert.equal(summary.incongruentAccuracyPercent, 75);
});

test('summary of no answers is honest zeros', () => {
  const summary = summarizeStroop([]);
  assert.deepEqual(summary, {
    trials: 0,
    correct: 0,
    accuracyPercent: 0,
    medianMs: 0,
    bestStreak: 0,
    score: 0,
    incongruentTrials: 0,
    incongruentCorrect: 0,
    incongruentAccuracyPercent: 0,
  });
});

test('stroop sessions earn XP through the generic accuracy formula', () => {
  const metrics = { trials: 20, correct: 19, accuracyPercent: 95, medianMs: 650 };
  assert.equal(xpForSession({ difficulty: 'easy', metrics }), 35); // 20 + 0 + 15
  assert.equal(xpForSession({ difficulty: 'hard', metrics }), 55); // 20 + 20 + 15
});
