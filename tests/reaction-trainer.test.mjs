import assert from 'node:assert/strict';
import { test } from 'node:test';

// Pure Reaction Trainer logic (Phase 10), tested with seeded randomness.
import {
  TRAINER_ACTIVATIONS,
  TRAINER_TARGET_COUNT,
  TRAINER_WINDOW_MS,
  activationsDone,
  applyHit,
  applyTimeout,
  applyWrongClick,
  createTrainerState,
  isTrainerComplete,
  nextTargetIndex,
  trainerScore,
  trainerStats,
} from '../src/services/reaction-trainer-game.ts';

function seededRng(seed) {
  let value = seed;
  return () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
}

test('next target is always in range and never repeats the previous one', () => {
  const rng = seededRng(42);
  let previous = null;
  for (let i = 0; i < 2000; i += 1) {
    const next = nextTargetIndex(previous, TRAINER_TARGET_COUNT, rng);
    assert.ok(Number.isInteger(next) && next >= 0 && next < TRAINER_TARGET_COUNT);
    assert.notEqual(next, previous);
    previous = next;
  }
});

test('next target covers every slot over many draws', () => {
  const rng = seededRng(7);
  const seen = new Set();
  let previous = null;
  for (let i = 0; i < 5000; i += 1) {
    previous = nextTargetIndex(previous, TRAINER_TARGET_COUNT, rng);
    seen.add(previous);
  }
  assert.equal(seen.size, TRAINER_TARGET_COUNT);
});

test('difficulty windows shrink as difficulty rises', () => {
  assert.ok(TRAINER_WINDOW_MS.easy > TRAINER_WINDOW_MS.medium);
  assert.ok(TRAINER_WINDOW_MS.medium > TRAINER_WINDOW_MS.hard);
  assert.ok(TRAINER_WINDOW_MS.hard >= 1000);
});

test('hits, timeouts and wrong clicks are accounted separately', () => {
  let state = createTrainerState();
  state = applyHit(state, 320);
  state = applyWrongClick(state);
  state = applyTimeout(state);
  assert.equal(state.hits, 1);
  assert.equal(state.timeouts, 1);
  assert.equal(state.wrongClicks, 1);
  // Wrong clicks never advance the session.
  assert.equal(activationsDone(state), 2);
  assert.equal(isTrainerComplete(state), false);
});

test('session ends exactly at 16 activations and ignores further input', () => {
  let state = createTrainerState();
  for (let i = 0; i < 10; i += 1) state = applyHit(state, 300);
  for (let i = 0; i < 5; i += 1) state = applyTimeout(state);
  assert.equal(isTrainerComplete(state), false);
  state = applyHit(state, 280);
  assert.equal(activationsDone(state), TRAINER_ACTIVATIONS);
  assert.equal(isTrainerComplete(state), true);
  const after = applyWrongClick(applyTimeout(applyHit(state, 100)));
  assert.deepEqual(after, state);
});

test('stats: average and fastest come from hits only', () => {
  let state = createTrainerState();
  state = applyHit(state, 400);
  state = applyHit(state, 250);
  state = applyHit(state, 550);
  state = applyTimeout(state);
  const stats = trainerStats(state);
  assert.equal(stats.averageMs, 400);
  assert.equal(stats.fastestMs, 250);
  assert.equal(stats.hits, 3);
  assert.equal(stats.timeouts, 1);
});

test('accuracy counts hits over hits + timeouts + wrong clicks', () => {
  let state = createTrainerState();
  for (let i = 0; i < 12; i += 1) state = applyHit(state, 300);
  for (let i = 0; i < 2; i += 1) state = applyTimeout(state);
  for (let i = 0; i < 2; i += 1) state = applyWrongClick(state);
  assert.equal(trainerStats(state).accuracyPercent, 75);
  assert.equal(trainerStats(createTrainerState()).accuracyPercent, 0);
});

test('no hits means honest zero average/fastest, not invented numbers', () => {
  let state = createTrainerState();
  for (let i = 0; i < TRAINER_ACTIVATIONS; i += 1) state = applyTimeout(state);
  const stats = trainerStats(state);
  assert.equal(stats.averageMs, 0);
  assert.equal(stats.fastestMs, 0);
  assert.equal(stats.accuracyPercent, 0);
  assert.equal(stats.score, 0);
});

test('score rewards more hits, faster average, fewer wrong clicks', () => {
  const play = (hits, ms, wrong = 0) => {
    let state = createTrainerState();
    for (let i = 0; i < hits; i += 1) state = applyHit(state, ms);
    for (let i = hits; i < TRAINER_ACTIVATIONS; i += 1) state = applyTimeout(state);
    // Wrong clicks recorded before completion in real play; rebuild order.
    let withWrong = createTrainerState();
    for (let i = 0; i < wrong; i += 1) withWrong = applyWrongClick(withWrong);
    for (let i = 0; i < hits; i += 1) withWrong = applyHit(withWrong, ms);
    for (let i = hits; i < TRAINER_ACTIVATIONS; i += 1) withWrong = applyTimeout(withWrong);
    return wrong > 0 ? trainerScore(withWrong) : trainerScore(state);
  };
  assert.equal(play(16, 300), 1000); // perfect: all hits, fast
  assert.ok(play(16, 600) < play(16, 300));
  assert.ok(play(8, 300) < play(16, 300));
  assert.ok(play(16, 300, 4) < play(16, 300));
  assert.ok(play(16, 300, 100) >= 0);
});
