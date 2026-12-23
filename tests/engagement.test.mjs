import assert from 'node:assert/strict';
import { test } from 'node:test';

// Pure engagement logic over stored sessions (Phase 5): XP, levels,
// achievements, daily goal, streaks. Node strips TypeScript types natively.
import {
  achievements,
  dailyGoal,
  levelFromXp,
  longestStreakDays,
  parseDailyGoalTarget,
  summarizeEngagement,
  totalXp,
  xpForSession,
  xpRequiredForLevel,
} from '../src/services/engagement.ts';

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

// --- XP ---------------------------------------------------------------------

test('xpForSession is base + difficulty + accuracy bonus', () => {
  assert.equal(xpForSession(session({ metrics: { accuracyPercent: 40 } })), 20);
  assert.equal(xpForSession(session({ metrics: { accuracyPercent: 50 } })), 25);
  assert.equal(xpForSession(session({ metrics: { accuracyPercent: 80 } })), 30);
  assert.equal(xpForSession(session({ metrics: { accuracyPercent: 95 } })), 35);
  assert.equal(
    xpForSession(session({ difficulty: 'hard', metrics: { accuracyPercent: 95 } })),
    55,
  );
  assert.equal(
    xpForSession(session({ difficulty: 'medium', metrics: { accuracyPercent: 40 } })),
    30,
  );
});

test('xpForSession uses median reaction time when there is no accuracy', () => {
  const reaction = (medianMs) =>
    session({ gameId: 'reaction-test', metrics: { rounds: 5, medianMs } });
  assert.equal(xpForSession(reaction(240)), 35);
  assert.equal(xpForSession(reaction(300)), 30);
  assert.equal(xpForSession(reaction(400)), 25);
  assert.equal(xpForSession(reaction(600)), 20);
});

test('xpForSession without usable metrics earns base + difficulty only', () => {
  assert.equal(xpForSession(session({ metrics: undefined })), 20);
  assert.equal(xpForSession(session({ difficulty: 'hard', metrics: {} })), 40);
  assert.equal(totalXp([]), 0);
});

// --- Levels -----------------------------------------------------------------

test('level thresholds grow by 100 XP each level', () => {
  assert.equal(xpRequiredForLevel(1), 0);
  assert.equal(xpRequiredForLevel(2), 100);
  assert.equal(xpRequiredForLevel(3), 300);
  assert.equal(xpRequiredForLevel(4), 600);
  assert.equal(xpRequiredForLevel(5), 1000);
});

test('levelFromXp reports level, progress and XP to next', () => {
  const start = levelFromXp(0);
  assert.equal(start.level, 1);
  assert.equal(start.progressPercent, 0);
  assert.equal(start.xpToNextLevel, 100);

  const mid = levelFromXp(200); // level 2 spans 100..300
  assert.equal(mid.level, 2);
  assert.equal(mid.xpIntoLevel, 100);
  assert.equal(mid.xpLevelSpan, 200);
  assert.equal(mid.progressPercent, 50);
  assert.equal(mid.xpToNextLevel, 100);

  assert.equal(levelFromXp(300).level, 3);
  assert.equal(levelFromXp(-50).level, 1);
});

// --- Streaks ----------------------------------------------------------------

test('longestStreakDays finds the longest historical run, gaps break it', () => {
  assert.equal(longestStreakDays([]), 0);
  const sessions = [day(10), day(9), day(8), day(8, 18), day(5), day(4), day(0)].map((playedAt) =>
    session({ playedAt }),
  );
  assert.equal(longestStreakDays(sessions), 3);
});

// --- Daily goal -------------------------------------------------------------

test('parseDailyGoalTarget accepts 1/2/3 and falls back otherwise', () => {
  assert.equal(parseDailyGoalTarget('1'), 1);
  assert.equal(parseDailyGoalTarget('3'), 3);
  assert.equal(parseDailyGoalTarget('7'), 1);
  assert.equal(parseDailyGoalTarget(undefined), 1);
  assert.equal(parseDailyGoalTarget('abc'), 1);
});

test('dailyGoal counts today, XP today and goal days in the last 7', () => {
  const sessions = [
    session({ playedAt: day(0), metrics: { accuracyPercent: 95 } }), // 35 XP
    session({ playedAt: day(0, 12), metrics: { accuracyPercent: 40 } }), // 20 XP
    session({ playedAt: day(1) }),
    session({ playedAt: day(1, 12) }),
    session({ playedAt: day(3) }), // only 1 that day
    session({ playedAt: day(9) }), // outside the 7-day window
    session({ playedAt: day(9, 12) }),
  ];
  const goal = dailyGoal(sessions, 2, NOW);
  assert.equal(goal.todayCount, 2);
  assert.equal(goal.completed, true);
  assert.equal(goal.remaining, 0);
  assert.equal(goal.progressPercent, 100);
  assert.equal(goal.xpToday, 55);
  assert.equal(goal.goalDaysLast7, 2); // today + yesterday, not day(3)

  const empty = dailyGoal([], 3, NOW);
  assert.equal(empty.completed, false);
  assert.equal(empty.remaining, 3);
  assert.equal(empty.progressPercent, 0);
  assert.equal(empty.xpToday, 0);
});

// --- Achievements -----------------------------------------------------------

test('empty history: every achievement locked with honest progress', () => {
  const all = achievements([]);
  assert.ok(all.length >= 10);
  assert.ok(all.every((a) => !a.unlocked && a.progress === 0 && a.unlockedAt === null));
});

test('achievements unlock from real history with derived unlock dates', () => {
  const sessions = [
    session({ playedAt: day(2), score: 400 }),
    session({ playedAt: day(1), score: 650 }), // personal best + streak grows
    session({
      playedAt: day(0),
      gameId: 'reaction-test',
      score: 800,
      metrics: { rounds: 5, medianMs: 230 },
    }),
    session({
      playedAt: day(0, 12),
      gameId: 'number-sequences',
      difficulty: 'hard',
      score: 700,
      metrics: { questions: 10, correct: 9, accuracyPercent: 90 },
    }),
    session({
      playedAt: day(0, 13),
      gameId: 'code-breaker',
      score: 600,
      metrics: { attempts: 5, codeAttempts: 5, solveSeconds: 90 },
    }),
    session({
      playedAt: day(0, 12),
      gameId: 'stroop',
      score: 1500,
      metrics: { trials: 20, correct: 18, accuracyPercent: 90, medianMs: 700 },
    }),
    session({
      playedAt: day(0, 15),
      gameId: 'sudoku',
      difficulty: 'medium',
      score: 800,
      metrics: { solveSeconds: 420, mistakes: 1, hintsUsed: 0, givens: 33, accuracyPercent: 97 },
    }),
    session({
      playedAt: day(0, 14),
      gameId: 'reaction-trainer',
      score: 750,
      metrics: { activations: 16, hits: 14, timeouts: 2, wrongClicks: 1, accuracyPercent: 82, averageMs: 420, fastestMs: 260 },
    }),
  ];
  const byId = Object.fromEntries(achievements(sessions).map((a) => [a.id, a]));
  assert.equal(byId['first-steps'].unlocked, true);
  assert.equal(byId['first-steps'].unlockedAt, day(2));
  assert.equal(byId['explorer'].unlocked, true); // all seven games
  assert.equal(byId['explorer'].unlockedAt, day(0, 15));
  assert.equal(byId['streak-3'].unlocked, true);
  assert.equal(byId['streak-7'].unlocked, false);
  assert.equal(byId['streak-7'].progress, 3);
  assert.equal(byId['personal-best'].unlocked, true);
  assert.equal(byId['personal-best'].unlockedAt, day(1));
  assert.equal(byId['sharp-90'].unlocked, true);
  assert.equal(byId['lightning'].unlocked, true);
  assert.equal(byId['hard-mode'].unlocked, true);
  assert.equal(byId['regular-10'].unlocked, false);
  assert.equal(byId['regular-10'].progress, 8);
});

test('first session of a game is not a personal best; ties do not break records', () => {
  const sessions = [
    session({ playedAt: day(2), score: 500 }),
    session({ playedAt: day(1), score: 500 }), // tie
    session({ playedAt: day(0), gameId: 'reaction-test', score: 900, metrics: { medianMs: 300 } }),
  ];
  const best = achievements(sessions).find((a) => a.id === 'personal-best');
  assert.equal(best.progress, 0);
  assert.equal(best.unlocked, false);
});

test('xp-500 progress is the real XP total', () => {
  const sessions = Array.from({ length: 10 }, (_, i) =>
    session({ playedAt: day(i), difficulty: 'hard', metrics: { accuracyPercent: 95 } }),
  ); // 55 XP each → 550
  const xpAchievement = achievements(sessions).find((a) => a.id === 'xp-500');
  assert.equal(xpAchievement.progress, 550);
  assert.equal(xpAchievement.unlocked, true);
  // Crossed 500 at the 10th chronological session = day(0).
  assert.equal(xpAchievement.unlockedAt, day(0));
});

// --- Summary ----------------------------------------------------------------

test('summarizeEngagement combines XP, level, goal, streaks and next achievement', () => {
  const sessions = [
    session({ playedAt: day(1), metrics: { accuracyPercent: 95 } }),
    session({ playedAt: day(0), metrics: { accuracyPercent: 95 } }),
  ]; // 35 + 35 = 70 XP
  const summary = summarizeEngagement(sessions, 2, NOW);
  assert.equal(summary.totalXp, 70);
  assert.equal(summary.level.level, 1);
  assert.equal(summary.level.xpToNextLevel, 30);
  assert.equal(summary.currentStreakDays, 2);
  assert.equal(summary.longestStreakDays, 2);
  assert.equal(summary.dailyGoal.todayCount, 1);
  assert.equal(summary.dailyGoal.remaining, 1);
  assert.ok(summary.unlockedCount >= 1); // first-steps
  assert.equal(summary.nextAchievement.id, 'streak-3'); // 2/3 is closest
});

test('summarizeEngagement on empty history is all zeros, level 1', () => {
  const summary = summarizeEngagement([], 1, NOW);
  assert.equal(summary.totalXp, 0);
  assert.equal(summary.level.level, 1);
  assert.equal(summary.unlockedCount, 0);
  assert.equal(summary.currentStreakDays, 0);
  assert.equal(summary.dailyGoal.completed, false);
});
