import type { DifficultyId, GameId, GameSession } from '../types/game.ts';
import { dayKey } from './sessions.ts';

/**
 * Pure analytics over stored sessions (Phase 4): trend series, historical
 * comparisons and personal records. Everything is derived from the real
 * saved history — empty history yields empty/zero series and nulls, never
 * invented numbers. `now` is injectable for tests; day boundaries are the
 * device's local days, matching services/sessions.ts.
 */

const GAME_IDS: GameId[] = ['memory-match', 'reaction-test', 'number-sequences', 'stroop', 'code-breaker', 'reaction-trainer', 'sudoku'];
const DIFFICULTY_IDS: DifficultyId[] = ['easy', 'medium', 'hard'];
const WEEKDAY_SHORT_HE = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

function shiftDayKey(key: string, deltaDays: number): string {
  const [year, month, day] = key.split('-').map(Number);
  // Noon avoids DST edges when stepping whole days.
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + deltaDays);
  return dayKey(date.getTime());
}

function sortedOldestFirst(sessions: readonly GameSession[]): GameSession[] {
  return [...sessions].sort((a, b) => a.playedAt - b.playedAt || a.id - b.id);
}

function average(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function accuracyValues(sessions: readonly GameSession[]): number[] {
  return sessions
    .map((session) => session.metrics?.accuracyPercent)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
}

// --- Daily activity ---------------------------------------------------------

export interface DayActivity {
  dayKey: string;
  /** Day of month, for the chart axis. */
  dayOfMonth: number;
  /** Short Hebrew weekday, e.g. "ב׳". */
  weekdayShortHe: string;
  isToday: boolean;
  sessions: number;
  minutes: number;
}

/**
 * Sessions/minutes per local day for the last `days` days ending today,
 * oldest first. Days with no training are present with zeros so the chart
 * shows real gaps instead of hiding them.
 */
export function dailyActivity(
  sessions: readonly GameSession[],
  days = 14,
  now: number = Date.now(),
): DayActivity[] {
  const count = Math.max(1, Math.floor(days));
  const today = dayKey(now);
  const byDay = new Map<string, { sessions: number; seconds: number }>();
  for (const session of sessions) {
    const key = dayKey(session.playedAt);
    const entry = byDay.get(key) ?? { sessions: 0, seconds: 0 };
    entry.sessions += 1;
    entry.seconds += Math.max(0, session.durationSeconds);
    byDay.set(key, entry);
  }
  const result: DayActivity[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const key = shiftDayKey(today, -offset);
    const [year, month, day] = key.split('-').map(Number);
    const date = new Date(year, month - 1, day, 12);
    const entry = byDay.get(key);
    result.push({
      dayKey: key,
      dayOfMonth: day,
      weekdayShortHe: WEEKDAY_SHORT_HE[date.getDay()],
      isToday: offset === 0,
      sessions: entry?.sessions ?? 0,
      minutes: Math.round((entry?.seconds ?? 0) / 60),
    });
  }
  return result;
}

// --- Period comparison ------------------------------------------------------

export interface PeriodStats {
  sessions: number;
  minutes: number;
  activeDays: number;
  averageAccuracyPercent: number | null;
}

export interface PeriodComparison {
  /** Last 7 local days including today. */
  current: PeriodStats;
  /** The 7 local days before that. */
  previous: PeriodStats;
  /** current.sessions - previous.sessions. */
  sessionsDelta: number;
  minutesDelta: number;
  /** Accuracy change in percentage points, null when either side has none. */
  accuracyDeltaPoints: number | null;
}

function periodStats(sessions: readonly GameSession[], dayKeys: ReadonlySet<string>): PeriodStats {
  const inPeriod = sessions.filter((session) => dayKeys.has(dayKey(session.playedAt)));
  const accuracy = average(accuracyValues(inPeriod));
  return {
    sessions: inPeriod.length,
    minutes: Math.round(
      inPeriod.reduce((sum, session) => sum + Math.max(0, session.durationSeconds), 0) / 60,
    ),
    activeDays: new Set(inPeriod.map((session) => dayKey(session.playedAt))).size,
    averageAccuracyPercent: accuracy === null ? null : Math.round(accuracy),
  };
}

/** This week (last 7 days incl. today) versus the week before it. */
export function weeklyComparison(
  sessions: readonly GameSession[],
  now: number = Date.now(),
): PeriodComparison {
  const today = dayKey(now);
  const currentKeys = new Set(
    Array.from({ length: 7 }, (_, index) => shiftDayKey(today, -index)),
  );
  const previousKeys = new Set(
    Array.from({ length: 7 }, (_, index) => shiftDayKey(today, -7 - index)),
  );
  const current = periodStats(sessions, currentKeys);
  const previous = periodStats(sessions, previousKeys);
  return {
    current,
    previous,
    sessionsDelta: current.sessions - previous.sessions,
    minutesDelta: current.minutes - previous.minutes,
    accuracyDeltaPoints:
      current.averageAccuracyPercent !== null && previous.averageAccuracyPercent !== null
        ? current.averageAccuracyPercent - previous.averageAccuracyPercent
        : null,
  };
}

// --- Per-game score trend ---------------------------------------------------

export interface TrendPoint {
  sessionId: number;
  playedAt: number;
  score: number;
  difficulty: DifficultyId;
}

export interface GameTrend {
  gameId: GameId;
  /** Last `limit` sessions of this game, oldest first (chart order). */
  points: TrendPoint[];
  totalSessions: number;
  bestScore: number | null;
  averageScore: number | null;
  latestScore: number | null;
  /**
   * Change between the average of the first half and the second half of the
   * shown points, in percent. Null with fewer than 4 points or a zero base —
   * a trend claim needs more than a couple of games.
   */
  improvementPercent: number | null;
}

export function gameTrend(
  sessions: readonly GameSession[],
  gameId: GameId,
  limit = 12,
): GameTrend {
  const gameSessions = sortedOldestFirst(sessions.filter((session) => session.gameId === gameId));
  const shown = gameSessions.slice(-Math.max(1, Math.floor(limit)));
  const points = shown.map((session) => ({
    sessionId: session.id,
    playedAt: session.playedAt,
    score: session.score,
    difficulty: session.difficulty,
  }));
  const allAverage = average(gameSessions.map((session) => session.score));

  let improvementPercent: number | null = null;
  if (points.length >= 4) {
    const half = Math.floor(points.length / 2);
    const firstAverage = average(points.slice(0, half).map((point) => point.score));
    const secondAverage = average(points.slice(points.length - half).map((point) => point.score));
    if (firstAverage !== null && secondAverage !== null && firstAverage > 0) {
      improvementPercent = Math.round(((secondAverage - firstAverage) / firstAverage) * 100);
    }
  }

  return {
    gameId,
    points,
    totalSessions: gameSessions.length,
    bestScore:
      gameSessions.length > 0 ? Math.max(...gameSessions.map((session) => session.score)) : null,
    averageScore: allAverage === null ? null : Math.round(allAverage),
    latestScore: gameSessions.length > 0 ? gameSessions[gameSessions.length - 1].score : null,
    improvementPercent,
  };
}

// --- Personal records & consistency -----------------------------------------

export interface GameRecord {
  gameId: GameId;
  /** The highest-scoring session of this game (earliest one on a tie). */
  session: GameSession;
}

export interface PersonalRecords {
  /** One record per played game, in catalog order. */
  perGame: GameRecord[];
  /** Day with the most training minutes (earliest on a tie), if any. */
  bestDay: { dayKey: string; sessions: number; minutes: number } | null;
  /** Distinct local days with at least one session, all time. */
  totalActiveDays: number;
  /** Active days within the last 28 local days including today. */
  activeDaysLast28: number;
  /** Most-played game (earliest catalog order on a tie), if any. */
  mostPlayedGameId: GameId | null;
  /** Sessions per difficulty, all time. */
  byDifficulty: Record<DifficultyId, number>;
}

export function personalRecords(
  sessions: readonly GameSession[],
  now: number = Date.now(),
): PersonalRecords {
  const sorted = sortedOldestFirst(sessions);

  const perGame: GameRecord[] = [];
  for (const gameId of GAME_IDS) {
    let best: GameSession | null = null;
    for (const session of sorted) {
      if (session.gameId !== gameId) continue;
      if (best === null || session.score > best.score) best = session;
    }
    if (best) perGame.push({ gameId, session: best });
  }

  const byDay = new Map<string, { sessions: number; seconds: number }>();
  for (const session of sorted) {
    const key = dayKey(session.playedAt);
    const entry = byDay.get(key) ?? { sessions: 0, seconds: 0 };
    entry.sessions += 1;
    entry.seconds += Math.max(0, session.durationSeconds);
    byDay.set(key, entry);
  }
  let bestDay: PersonalRecords['bestDay'] = null;
  for (const [key, entry] of [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const minutes = Math.round(entry.seconds / 60);
    if (bestDay === null || minutes > bestDay.minutes) {
      bestDay = { dayKey: key, sessions: entry.sessions, minutes };
    }
  }

  const today = dayKey(now);
  const last28Keys = new Set(
    Array.from({ length: 28 }, (_, index) => shiftDayKey(today, -index)),
  );
  const activeDaysLast28 = [...byDay.keys()].filter((key) => last28Keys.has(key)).length;

  let mostPlayedGameId: GameId | null = null;
  let mostPlayedCount = 0;
  for (const gameId of GAME_IDS) {
    const count = sorted.filter((session) => session.gameId === gameId).length;
    if (count > mostPlayedCount) {
      mostPlayedCount = count;
      mostPlayedGameId = gameId;
    }
  }

  const byDifficulty = { easy: 0, medium: 0, hard: 0 } as Record<DifficultyId, number>;
  for (const session of sorted) {
    if (DIFFICULTY_IDS.includes(session.difficulty)) byDifficulty[session.difficulty] += 1;
  }

  return {
    perGame,
    bestDay,
    totalActiveDays: byDay.size,
    activeDaysLast28,
    mostPlayedGameId,
    byDifficulty,
  };
}
