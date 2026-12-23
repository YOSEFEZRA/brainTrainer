import type { GameId, GameSession } from '../types/game.ts';

/**
 * Pure derivations over stored sessions (Phase 3). Everything the dashboard,
 * progress and profile show comes from these functions over the real saved
 * history — no invented numbers. `now` is injectable for tests; day
 * boundaries are the device's local days.
 */

export interface GameStats {
  gameId: GameId;
  count: number;
  totalDurationSeconds: number;
  /** Highest score ever in this game, or null if never played. */
  bestScore: number | null;
  averageScore: number | null;
  last: GameSession | null;
}

export interface SessionsSummary {
  totalSessions: number;
  totalDurationSeconds: number;
  totalMinutes: number;
  /** Sessions finished on the local calendar day of `now`. */
  todayCount: number;
  playedToday: boolean;
  /**
   * Consecutive local days with at least one session, ending today — or
   * yesterday if today has none yet (the streak is still alive until the
   * day ends). 0 when neither today nor yesterday has a session.
   */
  currentStreakDays: number;
  /** Mean of metrics.accuracyPercent over sessions that carry it, else null. */
  averageAccuracyPercent: number | null;
  playedGameIds: ReadonlySet<GameId>;
  lastResults: Partial<Record<GameId, GameSession>>;
  perGame: Record<GameId, GameStats>;
  /** Newest first. */
  recent: GameSession[];
}

const GAME_IDS: GameId[] = ['memory-match', 'reaction-test', 'number-sequences', 'stroop', 'code-breaker', 'reaction-trainer', 'sudoku'];

/** Local calendar-day key, e.g. "2026-12-21". */
export function dayKey(timestamp: number): string {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function shiftDayKey(key: string, deltaDays: number): string {
  const [year, month, day] = key.split('-').map(Number);
  // Noon avoids DST edges when stepping whole days.
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + deltaDays);
  return dayKey(date.getTime());
}

export function currentStreakDays(sessions: readonly GameSession[], now: number): number {
  if (sessions.length === 0) return 0;
  const days = new Set(sessions.map((session) => dayKey(session.playedAt)));
  const today = dayKey(now);
  let cursor = days.has(today) ? today : shiftDayKey(today, -1);
  if (!days.has(cursor)) return 0;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = shiftDayKey(cursor, -1);
  }
  return streak;
}

export function summarizeSessions(
  sessions: readonly GameSession[],
  now: number = Date.now(),
  recentLimit = 5,
): SessionsSummary {
  const sorted = [...sessions].sort((a, b) => b.playedAt - a.playedAt || b.id - a.id);
  const today = dayKey(now);
  const todayCount = sorted.filter((session) => dayKey(session.playedAt) === today).length;
  const totalDurationSeconds = sorted.reduce(
    (sum, session) => sum + Math.max(0, session.durationSeconds),
    0,
  );

  const accuracies = sorted
    .map((session) => session.metrics?.accuracyPercent)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

  const perGame = {} as Record<GameId, GameStats>;
  const lastResults: Partial<Record<GameId, GameSession>> = {};
  for (const gameId of GAME_IDS) {
    const gameSessions = sorted.filter((session) => session.gameId === gameId);
    perGame[gameId] = {
      gameId,
      count: gameSessions.length,
      totalDurationSeconds: gameSessions.reduce(
        (sum, session) => sum + Math.max(0, session.durationSeconds),
        0,
      ),
      bestScore:
        gameSessions.length > 0 ? Math.max(...gameSessions.map((session) => session.score)) : null,
      averageScore:
        gameSessions.length > 0
          ? Math.round(
              gameSessions.reduce((sum, session) => sum + session.score, 0) / gameSessions.length,
            )
          : null,
      last: gameSessions[0] ?? null,
    };
    if (gameSessions[0]) lastResults[gameId] = gameSessions[0];
  }

  return {
    totalSessions: sorted.length,
    totalDurationSeconds,
    totalMinutes: Math.round(totalDurationSeconds / 60),
    todayCount,
    playedToday: todayCount > 0,
    currentStreakDays: currentStreakDays(sorted, now),
    averageAccuracyPercent:
      accuracies.length > 0
        ? Math.round(accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length)
        : null,
    playedGameIds: new Set(sorted.map((session) => session.gameId)),
    lastResults,
    perGame,
    recent: sorted.slice(0, Math.max(0, recentLimit)),
  };
}
