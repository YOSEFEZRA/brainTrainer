import assert from 'node:assert/strict';
import { test } from 'node:test';

// Pure analytics over stored sessions (Phase 4). Node 24 strips TypeScript
// types natively, so these run with zero extra dependencies.
import {
  dailyActivity,
  gameTrend,
  personalRecords,
  weeklyComparison,
} from '../src/services/analytics.ts';

// Fixed "now": Monday 21 Dec 2026, 16:00 local.
const NOW = new Date(2026, 11, 21, 16, 0).getTime();
const day = (daysAgo, hour = 10) => new Date(2026, 11, 21 - daysAgo, hour, 0).getTime();

let nextId = 1;
const session = (overrides = {}) => ({
  id: nextId++,
  gameId: 'memory-match',
  difficulty: 'easy',
  score: 500,
  headlineHe: 'ניקוד 500',
  detailHe: '6 זוגות',
  durationSeconds: 120,
  playedAt: day(0),
  metrics: { accuracyPercent: 80 },
  ...overrides,
});

// --- Daily activity ---------------------------------------------------------

test('dailyActivity returns zero-filled days ending today, oldest first', () => {
  const days = dailyActivity([], 14, NOW);
  assert.equal(days.length, 14);
  assert.equal(days[13].isToday, true);
  assert.equal(days[13].dayOfMonth, 21);
  assert.equal(days[0].dayOfMonth, 8);
  assert.ok(days.every((d) => d.sessions === 0 && d.minutes === 0));
});

test('dailyActivity counts sessions and minutes per local day, ignoring older ones', () => {
  const sessions = [
    session({ playedAt: day(0), durationSeconds: 90 }),
    session({ playedAt: day(0, 12), durationSeconds: 90 }),
    session({ playedAt: day(3), durationSeconds: 300 }),
    session({ playedAt: day(30), durationSeconds: 600 }),
  ];
  const days = dailyActivity(sessions, 14, NOW);
  assert.equal(days[13].sessions, 2);
  assert.equal(days[13].minutes, 3);
  assert.equal(days[10].sessions, 1);
  assert.equal(days[10].minutes, 5);
  assert.equal(
    days.reduce((sum, d) => sum + d.sessions, 0),
    3,
  );
});

// --- Weekly comparison ------------------------------------------------------

test('weeklyComparison compares last 7 days with the 7 before', () => {
  const sessions = [
    // Current week: 3 sessions, 2 active days, accuracy 90 avg.
    session({ playedAt: day(0), durationSeconds: 60, metrics: { accuracyPercent: 100 } }),
    session({ playedAt: day(0, 12), durationSeconds: 60, metrics: { accuracyPercent: 80 } }),
    session({ playedAt: day(6), durationSeconds: 120, metrics: {} }),
    // Previous week: 1 session, accuracy 60.
    session({ playedAt: day(7), durationSeconds: 180, metrics: { accuracyPercent: 60 } }),
    // Older than both windows: ignored.
    session({ playedAt: day(20), durationSeconds: 600 }),
  ];
  const comparison = weeklyComparison(sessions, NOW);
  assert.equal(comparison.current.sessions, 3);
  assert.equal(comparison.current.minutes, 4);
  assert.equal(comparison.current.activeDays, 2);
  assert.equal(comparison.current.averageAccuracyPercent, 90);
  assert.equal(comparison.previous.sessions, 1);
  assert.equal(comparison.previous.minutes, 3);
  assert.equal(comparison.sessionsDelta, 2);
  assert.equal(comparison.minutesDelta, 1);
  assert.equal(comparison.accuracyDeltaPoints, 30);
});

test('weeklyComparison with no history is zeros and null accuracy delta', () => {
  const comparison = weeklyComparison([], NOW);
  assert.equal(comparison.current.sessions, 0);
  assert.equal(comparison.previous.sessions, 0);
  assert.equal(comparison.accuracyDeltaPoints, null);
});

// --- Game trend -------------------------------------------------------------

test('gameTrend shows last sessions oldest-first with best/average/latest', () => {
  const sessions = [
    session({ score: 300, playedAt: day(5) }),
    session({ score: 900, playedAt: day(1) }),
    session({ score: 600, playedAt: day(3) }),
    session({ gameId: 'reaction-test', score: 100, playedAt: day(0) }),
  ];
  const trend = gameTrend(sessions, 'memory-match');
  assert.deepEqual(
    trend.points.map((p) => p.score),
    [300, 600, 900],
  );
  assert.equal(trend.totalSessions, 3);
  assert.equal(trend.bestScore, 900);
  assert.equal(trend.averageScore, 600);
  assert.equal(trend.latestScore, 900);
  assert.equal(trend.improvementPercent, null); // needs 4+ points
});

test('gameTrend improvement compares first and second halves', () => {
  const scores = [100, 100, 200, 200];
  const sessions = scores.map((score, index) =>
    session({ score, playedAt: day(10 - index) }),
  );
  const trend = gameTrend(sessions, 'memory-match');
  assert.equal(trend.improvementPercent, 100);
});

test('gameTrend limits points but counts all sessions; empty game is nulls', () => {
  const sessions = Array.from({ length: 15 }, (_, index) =>
    session({ score: 100 + index, playedAt: day(20 - index) }),
  );
  const trend = gameTrend(sessions, 'memory-match', 12);
  assert.equal(trend.points.length, 12);
  assert.equal(trend.points[0].score, 103);
  assert.equal(trend.totalSessions, 15);

  const empty = gameTrend(sessions, 'number-sequences');
  assert.deepEqual(empty.points, []);
  assert.equal(empty.bestScore, null);
  assert.equal(empty.latestScore, null);
});

// --- Personal records -------------------------------------------------------

test('personalRecords finds per-game best, best day, active days, difficulty mix', () => {
  const sessions = [
    session({ score: 400, playedAt: day(2), durationSeconds: 60 }),
    session({ score: 800, playedAt: day(1), durationSeconds: 60, difficulty: 'hard' }),
    session({ score: 800, playedAt: day(0), durationSeconds: 60 }), // tie: earliest wins
    session({
      gameId: 'reaction-test',
      score: 250,
      playedAt: day(0, 12),
      durationSeconds: 600,
      difficulty: 'medium',
    }),
    session({ gameId: 'reaction-test', score: 200, playedAt: day(40), durationSeconds: 60 }),
  ];
  const records = personalRecords(sessions, NOW);
  assert.equal(records.perGame.length, 2);
  assert.equal(records.perGame[0].gameId, 'memory-match');
  assert.equal(records.perGame[0].session.score, 800);
  assert.equal(records.perGame[0].session.playedAt, day(1));
  assert.equal(records.bestDay.sessions, 2);
  assert.equal(records.bestDay.minutes, 11);
  assert.equal(records.totalActiveDays, 4);
  assert.equal(records.activeDaysLast28, 3);
  assert.equal(records.mostPlayedGameId, 'memory-match');
  assert.deepEqual(records.byDifficulty, { easy: 3, medium: 1, hard: 1 });
});

test('personalRecords with no history is empty, not invented', () => {
  const records = personalRecords([], NOW);
  assert.deepEqual(records.perGame, []);
  assert.equal(records.bestDay, null);
  assert.equal(records.totalActiveDays, 0);
  assert.equal(records.activeDaysLast28, 0);
  assert.equal(records.mostPlayedGameId, null);
  assert.deepEqual(records.byDifficulty, { easy: 0, medium: 0, hard: 0 });
});
