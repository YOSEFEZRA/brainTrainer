import assert from 'node:assert/strict';
import { test } from 'node:test';

// Node 24 strips TypeScript types natively, so the pure logic modules can be
// unit-tested with zero extra dependencies.
import { GAMES } from '../src/constants/games.ts';
import { filterGames } from '../src/services/catalog.ts';
import { recommendNextGame } from '../src/services/recommendation.ts';

test('catalog contains MVP + Stroop (6) + Code Breaker (9) + Reaction Trainer (10) + Sudoku (11)', () => {
  assert.deepEqual(
    GAMES.map((g) => g.id),
    [
      'memory-match',
      'reaction-test',
      'number-sequences',
      'stroop',
      'code-breaker',
      'reaction-trainer',
      'sudoku',
    ],
  );
});

test('filterGames returns everything for "all"', () => {
  assert.equal(filterGames(GAMES, 'all').length, 7);
});

test('filterGames filters by category', () => {
  assert.deepEqual(
    filterGames(GAMES, 'memory').map((g) => g.id),
    ['memory-match'],
  );
  assert.deepEqual(
    filterGames(GAMES, 'reaction').map((g) => g.id),
    ['reaction-test', 'reaction-trainer'],
  );
  assert.deepEqual(
    filterGames(GAMES, 'logic-math').map((g) => g.id),
    ['number-sequences', 'code-breaker', 'sudoku'],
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
    new Set([
        'memory-match',
        'reaction-test',
        'number-sequences',
        'stroop',
        'code-breaker',
        'reaction-trainer',
        'sudoku',
      ]),
  );
  assert.equal(rec.game.id, 'memory-match');
});

test('recommendation is null for an empty catalog', () => {
  assert.equal(recommendNextGame([], new Set()), null);
});
