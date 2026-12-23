import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  codeBreakerScore,
  codeBreakerStats,
  evaluateGuess,
  generateSecretCode,
  isValidGuess,
  isWinningFeedback,
  performanceLevel,
} from '../src/services/code-breaker-game.ts';
import { xpForSession } from '../src/services/engagement.ts';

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

test('secret code is always 4 unique digits 0-9', () => {
  const rng = seededRng(42);
  for (let i = 0; i < 2000; i += 1) {
    const code = generateSecretCode(rng);
    assert.equal(code.length, 4);
    assert.equal(new Set(code).size, 4);
    assert.ok(code.every((digit) => Number.isInteger(digit) && digit >= 0 && digit <= 9));
  }
});

test('leading zero is possible and valid', () => {
  const rng = seededRng(7);
  let sawLeadingZero = false;
  for (let i = 0; i < 2000 && !sawLeadingZero; i += 1) {
    sawLeadingZero = generateSecretCode(rng)[0] === 0;
  }
  assert.ok(sawLeadingZero);
  assert.ok(isValidGuess([0, 1, 2, 3]));
  assert.deepEqual(evaluateGuess([0, 5, 9, 2], [0, 1, 2, 3]), [
    'green',
    'red',
    'yellow',
    'red',
  ]);
});

test('feedback: green exact, yellow elsewhere, red absent', () => {
  assert.deepEqual(evaluateGuess([1, 2, 3, 4], [1, 2, 3, 4]), [
    'green',
    'green',
    'green',
    'green',
  ]);
  assert.deepEqual(evaluateGuess([1, 2, 3, 4], [4, 3, 2, 1]), [
    'yellow',
    'yellow',
    'yellow',
    'yellow',
  ]);
  assert.deepEqual(evaluateGuess([1, 2, 3, 4], [5, 6, 7, 8]), ['red', 'red', 'red', 'red']);
  assert.deepEqual(evaluateGuess([1, 2, 3, 4], [1, 3, 5, 2]), [
    'green',
    'yellow',
    'red',
    'yellow',
  ]);
});

test('a secret digit is never counted twice', () => {
  // Unique digits on both sides: at most one non-red per secret digit.
  const rng = seededRng(99);
  for (let i = 0; i < 2000; i += 1) {
    const secret = generateSecretCode(rng);
    const guess = generateSecretCode(rng);
    const feedback = evaluateGuess(secret, guess);
    const matched = feedback.filter((color) => color !== 'red').length;
    const overlap = guess.filter((digit) => secret.includes(digit)).length;
    assert.equal(matched, overlap);
    const greens = feedback.filter((color) => color === 'green').length;
    assert.equal(greens, guess.filter((digit, index) => secret[index] === digit).length);
  }
});

test('incomplete or duplicate guesses are not submittable', () => {
  assert.equal(isValidGuess([1, 2, 3, null]), false);
  assert.equal(isValidGuess([1, 2, 3]), false);
  assert.equal(isValidGuess([1, 1, 2, 3]), false);
  assert.equal(isValidGuess([1, 2, 3, 10]), false);
  assert.equal(isValidGuess([9, 8, 7, 6]), true);
});

test('winning feedback is exactly four greens', () => {
  assert.ok(isWinningFeedback(['green', 'green', 'green', 'green']));
  assert.equal(isWinningFeedback(['green', 'green', 'green', 'yellow']), false);
});

test('performance levels follow the spec bands', () => {
  assert.equal(performanceLevel(1).labelEn, 'Excellent');
  assert.equal(performanceLevel(3).labelEn, 'Excellent');
  assert.equal(performanceLevel(4).labelEn, 'Very Good');
  assert.equal(performanceLevel(5).labelEn, 'Very Good');
  assert.equal(performanceLevel(6).labelEn, 'Good');
  assert.equal(performanceLevel(7).labelEn, 'Good');
  assert.equal(performanceLevel(8).labelEn, 'Average');
  assert.equal(performanceLevel(10).labelEn, 'Average');
  assert.equal(performanceLevel(11).labelEn, 'Needs Improvement');
  assert.equal(performanceLevel(20).labelEn, 'Needs Improvement');
});

test('score rewards fewer attempts and less time, with a floor', () => {
  assert.ok(codeBreakerScore(3, 60) > codeBreakerScore(5, 60));
  assert.ok(codeBreakerScore(5, 60) > codeBreakerScore(8, 60));
  assert.ok(codeBreakerScore(5, 30) > codeBreakerScore(5, 300));
  assert.equal(codeBreakerScore(15, 3600), 50);
  assert.ok(codeBreakerScore(1, 10) <= 1000);
});

test('best and average attempts derive from completed sessions only', () => {
  assert.deepEqual(codeBreakerStats([]), { games: 0, bestAttempts: null, averageAttempts: null });
  const stats = codeBreakerStats([
    { gameId: 'code-breaker', metrics: { attempts: 4 } },
    { gameId: 'code-breaker', metrics: { attempts: 6 } },
    { gameId: 'code-breaker', metrics: { attempts: 5 } },
    { gameId: 'stroop', metrics: { attempts: 1 } },
    { gameId: 'code-breaker', metrics: {} },
  ]);
  assert.deepEqual(stats, { games: 3, bestAttempts: 4, averageAttempts: 5 });
});

test('XP performance bonus follows attempts bands', () => {
  const xp = (attempts) =>
    xpForSession({ difficulty: 'easy', metrics: { codeAttempts: attempts } });
  assert.equal(xp(3), 35); // 20 base + 15
  assert.equal(xp(5), 30);
  assert.equal(xp(7), 25);
  assert.equal(xp(9), 20);
});
