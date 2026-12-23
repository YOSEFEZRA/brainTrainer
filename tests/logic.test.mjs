import assert from 'node:assert/strict';
import { test } from 'node:test';

// Node 24 strips TypeScript types natively, so the pure logic modules can be
// unit-tested with zero extra dependencies.
import { GAMES } from '../src/constants/games.ts';
import { filterGames } from '../src/services/catalog.ts';
import { recommendNextGame } from '../src/services/recommendation.ts';

test('catalog contains the MVP games plus Stroop (Phase 6) and Code Breaker (Phase 9)', () => {
  assert.deepEqual(
    GAMES.map((g) => g.id),
    ['memory-match', 'reaction-test', 'number-sequences', 'stroop', 'code-breaker'],
  );
});

test('filterGames returns everything for "all"', () => {
  assert.equal(filterGames(GAMES, 'all').length, 5);
});

test('filterGames filters by category', () => {
  assert.deepEqual(
    filterGames(GAMES, 'memory').map((g) => g.id),
    ['memory-match'],
  );
  assert.deepEqual(
    filterGames(GAMES, 'reaction').map((g) => g.id),
    ['reaction-test'],
  );
  assert.deepEqual(
    filterGames(GAMES, 'logic-math').map((g) => g.id),
    ['number-sequences', 'code-breaker'],
  );
  assert.deepEqual(
    filterGames(GAMES, 'attention').map((g) => g.id),
    ['stroop'],
  );
});

test('recommendation with no sessions is Memory Match (first game)', () => {
  const rec = recommendNextGame(GAMES, new Set());
  assert.equal(rec.game.id, 'memory-match');
  assert.match(rec.reasonHe, /לאימון הראשון/);
});

test('recommendation skips already-played games', () => {
  const rec = recommendNextGame(GAMES, new Set(['memory-match']));
  assert.equal(rec.game.id, 'reaction-test');
});

test('recommendation falls back to the first game when all were played', () => {
  const rec = recommendNextGame(
    GAMES,
    new Set(['memory-match', 'reaction-test', 'number-sequences', 'stroop', 'code-breaker']),
  );
  assert.equal(rec.game.id, 'memory-match');
});

test('recommendation is null for an empty catalog', () => {
  assert.equal(recommendNextGame([], new Set()), null);
});
