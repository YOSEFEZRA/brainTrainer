import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatClock, formatDurationHe } from '../src/services/format.ts';
import {
  MEMORY_PAIR_COUNT,
  createMemoryDeck,
  memoryAccuracy,
  memoryScore,
} from '../src/services/memory-game.ts';
import {
  REACTION_DELAY_RANGE_MS,
  REACTION_ROUND_COUNT,
  randomDelayMs,
  reactionScore,
  reactionStats,
} from '../src/services/reaction-game.ts';
import {
  SEQUENCE_QUESTION_COUNT,
  generateSequenceQuestion,
  generateSequenceSession,
  sequenceQuestionScore,
} from '../src/services/sequences-game.ts';

/** Deterministic RNG (mulberry32) so generated content is testable. */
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

// --- Memory Match -----------------------------------------------------------

test('memory deck has exactly two cards per pair at every difficulty', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const deck = createMemoryDeck(difficulty, seededRng(42));
    assert.equal(deck.length, MEMORY_PAIR_COUNT[difficulty] * 2);
    const counts = new Map();
    for (const card of deck) counts.set(card.pairId, (counts.get(card.pairId) ?? 0) + 1);
    assert.equal(counts.size, MEMORY_PAIR_COUNT[difficulty]);
    for (const count of counts.values()) assert.equal(count, 2);
    assert.equal(new Set(deck.map((c) => c.id)).size, deck.length, 'card ids unique');
  }
});

test('memory deck is shuffled, not dealt in pair order', () => {
  const deck = createMemoryDeck('hard', seededRng(7));
  const inOrder = deck.every((card, index) => card.pairId === Math.floor(index / 2));
  assert.equal(inOrder, false);
});

test('memory score rewards fewer mistakes and less time, with a floor', () => {
  const perfect = memoryScore({ pairs: 6, moves: 6, mistakes: 0, seconds: 20 });
  const sloppy = memoryScore({ pairs: 6, moves: 14, mistakes: 8, seconds: 90 });
  assert.equal(perfect, 600);
  assert.ok(sloppy < perfect);
  assert.ok(memoryScore({ pairs: 6, moves: 99, mistakes: 93, seconds: 9999 }) >= 60);
});

test('memory accuracy is pairs over moves', () => {
  assert.equal(memoryAccuracy(6, 6), 100);
  assert.equal(memoryAccuracy(6, 12), 50);
  assert.equal(memoryAccuracy(6, 0), 0);
});

// --- Reaction Test ----------------------------------------------------------

test('reaction delays stay inside the difficulty range', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const rng = seededRng(123);
    const { min, max } = REACTION_DELAY_RANGE_MS[difficulty];
    for (let i = 0; i < 500; i += 1) {
      const delay = randomDelayMs(difficulty, rng);
      assert.ok(delay >= min && delay <= max, `${difficulty} delay ${delay}`);
    }
    assert.ok(REACTION_ROUND_COUNT[difficulty] >= 5);
  }
});

test('reaction stats compute mean, median, best and worst', () => {
  const stats = reactionStats([200, 300, 250, 400, 350], 1);
  assert.equal(stats.count, 5);
  assert.equal(stats.meanMs, 300);
  assert.equal(stats.medianMs, 300);
  assert.equal(stats.bestMs, 200);
  assert.equal(stats.worstMs, 400);
  assert.equal(stats.falseStarts, 1);
});

test('reaction median of an even count averages the middle two', () => {
  assert.equal(reactionStats([200, 300], 0).medianMs, 250);
  assert.equal(reactionStats([], 2).score, 0);
});

test('reaction score: 150ms median is 1000, slower and false starts cost points', () => {
  assert.equal(reactionScore(150, 0), 1000);
  assert.ok(reactionScore(300, 0) < reactionScore(200, 0));
  assert.equal(reactionScore(200, 1), reactionScore(200, 0) - 40);
  assert.equal(reactionScore(5000, 9), 0);
});

// --- Number Sequences -------------------------------------------------------

test('sequence questions are well-formed at every difficulty (seeded sweep)', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const rng = seededRng(2026);
    for (let i = 0; i < 300; i += 1) {
      const q = generateSequenceQuestion(difficulty, rng);
      assert.equal(q.sequence.filter((v) => v === null).length, 1, 'one missing term');
      assert.ok(q.sequence.length >= 5);
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4, 'options unique');
      assert.ok(q.options.includes(q.answer), 'answer among options');
      assert.ok(q.options.every((o) => o > 0), 'options positive');
      assert.ok(q.explanationHe.length > 0);
      // The missing term is never one of the first two, so the rule is inferable.
      assert.ok(q.sequence.findIndex((v) => v === null) >= 2);
    }
  }
});

test('sequence session has the configured number of distinct questions', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const session = generateSequenceSession(difficulty, seededRng(99));
    assert.equal(session.length, SEQUENCE_QUESTION_COUNT[difficulty]);
    const keys = new Set(session.map((q) => q.sequence.join(',')));
    assert.equal(keys.size, session.length);
  }
});

test('sequence scoring: correct earns base plus decaying speed bonus', () => {
  assert.equal(sequenceQuestionScore(true, 0), 150);
  assert.equal(sequenceQuestionScore(true, 4), 130);
  assert.equal(sequenceQuestionScore(true, 60), 100);
  assert.equal(sequenceQuestionScore(false, 1), 0);
});

// --- Formatting -------------------------------------------------------------

test('clock and Hebrew duration formatting', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(75), '1:15');
  assert.equal(formatClock(600), '10:00');
  assert.equal(formatDurationHe(45), '45 שניות');
  assert.equal(formatDurationHe(60), 'דקה');
  assert.equal(formatDurationHe(135), '2 דקות ו־15 שניות');
});
