import type { DifficultyId, GameSession } from '../types/game.ts';
import { currentStreakDays, dayKey } from './sessions.ts';

/**
 * Pure engagement derivations over stored sessions (Phase 5): XP, levels,
 * achievements, daily goal and streaks.
 *
 * Everything is computed from the real saved history — nothing is stored
 * separately and nothing is invented. XP and achievements therefore apply
 * retroactively to sessions recorded in earlier phases, which the UI
 * labels as such. Empty history yields 0 XP, level 1 and locked
 * achievements with honest 0 progress.
 *
 * `now` is injectable for tests; day boundaries are local days, matching
 * services/sessions.ts.
 */

// --- XP ---------------------------------------------------------------------

/** Flat XP for finishing any session. */
export const XP_BASE = 20;
/** Extra XP by difficulty. */
export const XP_DIFFICULTY_BONUS: Record<DifficultyId, number> = {
  easy: 0,
  medium: 10,
  hard: 20,
};

/**
 * Performance bonus from the session's own metrics: accuracy for
 * memory/sequences/stroop, attempts for Code Breaker, median reaction
 * time for the reaction test. Sessions
 * without usable metrics earn no bonus — never a guessed one.
 */
export function xpPerformanceBonus(metrics: Record<string, number> | undefined): number {
  const accuracy = metrics?.accuracyPercent;
  if (typeof accuracy === 'number' && Number.isFinite(accuracy)) {
    if (accuracy >= 90) return 15;
    if (accuracy >= 75) return 10;
    if (accuracy >= 50) return 5;
    return 0;
  }
  const codeAttempts = metrics?.codeAttempts;
  if (typeof codeAttempts === 'number' && Number.isFinite(codeAttempts) && codeAttempts > 0) {
    if (codeAttempts <= 3) return 15;
    if (codeAttempts <= 5) return 10;
    if (codeAttempts <= 7) return 5;
    return 0;
  }
  const medianMs = metrics?.medianMs;
  if (typeof medianMs === 'number' && Number.isFinite(medianMs) && medianMs > 0) {
    if (medianMs <= 250) return 15;
    if (medianMs <= 350) return 10;
    if (medianMs <= 450) return 5;
  }
  return 0;
}

/** XP one finished session earns: base + difficulty + performance. */
export function xpForSession(session: {
  difficulty: DifficultyId;
  metrics?: Record<string, number>;
}): number {
  return XP_BASE + XP_DIFFICULTY_BONUS[session.difficulty] + xpPerformanceBonus(session.metrics);
}

export function totalXp(sessions: readonly GameSession[]): number {
  return sessions.reduce((sum, session) => sum + xpForSession(session), 0);
}

// --- Levels -----------------------------------------------------------------

/**
 * Cumulative XP required to reach `level` (level 1 = 0). Each level costs
 * 100 XP more than the previous: L2 at 100, L3 at 300, L4 at 600, L5 at
 * 1000, …
 */
export function xpRequiredForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return (100 * (n - 1) * n) / 2;
}

const LEVEL_TITLES_HE = [
  'מתחילים',
  'מתאמנים',
  'מתמידים',
  'חדים',
  'מנוסים',
  'מומחים',
  'אלופים',
] as const;

export interface LevelInfo {
  level: number;
  titleHe: string;
  totalXp: number;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP span of the current level (from its threshold to the next). */
  xpLevelSpan: number;
  /** XP still needed for the next level. */
  xpToNextLevel: number;
  /** 0–100 progress inside the current level. */
  progressPercent: number;
}

export function levelFromXp(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpRequiredForLevel(level + 1) <= safeXp) level += 1;
  const floor = xpRequiredForLevel(level);
  const ceiling = xpRequiredForLevel(level + 1);
  const span = ceiling - floor;
  const into = safeXp - floor;
  return {
    level,
    titleHe: LEVEL_TITLES_HE[Math.min(level - 1, LEVEL_TITLES_HE.length - 1)],
    totalXp: safeXp,
    xpIntoLevel: into,
    xpLevelSpan: span,
    xpToNextLevel: ceiling - safeXp,
    progressPercent: span > 0 ? Math.round((into / span) * 100) : 0,
  };
}

// --- Streaks ----------------------------------------------------------------

function shiftDayKey(key: string, deltaDays: number): string {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + deltaDays);
  return dayKey(date.getTime());
}

/** Longest run of consecutive local days with at least one session, ever. */
export function longestStreakDays(sessions: readonly GameSession[]): number {
  const days = [...new Set(sessions.map((session) => dayKey(session.playedAt)))].sort();
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    run = previous !== null && shiftDayKey(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  return longest;
}

// --- Daily goal -------------------------------------------------------------

/** Selectable daily-goal targets (sessions per day). */
export const DAILY_GOAL_OPTIONS = [1, 2, 3] as const;
export const DEFAULT_DAILY_GOAL_TARGET = 1;

/** Parse the stored setting; anything unexpected falls back to the default. */
export function parseDailyGoalTarget(value: string | undefined): number {
  const parsed = Number(value);
  return (DAILY_GOAL_OPTIONS as readonly number[]).includes(parsed)
    ? parsed
    : DEFAULT_DAILY_GOAL_TARGET;
}

export interface DailyGoal {
  target: number;
  todayCount: number;
  /** Sessions still needed today (0 once completed). */
  remaining: number;
  completed: boolean;
  /** 0–100, capped. */
  progressPercent: number;
  xpToday: number;
  /**
   * Days in the last 7 (including today) meeting the *current* target.
   * Retroactive by construction, so the UI labels it "לפי היעד הנוכחי".
   */
  goalDaysLast7: number;
}

export function dailyGoal(
  sessions: readonly GameSession[],
  target: number,
  now: number = Date.now(),
): DailyGoal {
  const safeTarget = parseDailyGoalTarget(String(target));
  const today = dayKey(now);
  const todaySessions = sessions.filter((session) => dayKey(session.playedAt) === today);
  const countsByDay = new Map<string, number>();
  for (const session of sessions) {
    const key = dayKey(session.playedAt);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  }
  let goalDaysLast7 = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    if ((countsByDay.get(shiftDayKey(today, -offset)) ?? 0) >= safeTarget) goalDaysLast7 += 1;
  }
  return {
    target: safeTarget,
    todayCount: todaySessions.length,
    remaining: Math.max(0, safeTarget - todaySessions.length),
    completed: todaySessions.length >= safeTarget,
    progressPercent: Math.min(100, Math.round((todaySessions.length / safeTarget) * 100)),
    xpToday: totalXp(todaySessions),
    goalDaysLast7,
  };
}

// --- Achievements -----------------------------------------------------------

export interface Achievement {
  id: string;
  /** Ionicons glyph name, kept as a plain string like the game catalog. */
  icon: string;
  titleHe: string;
  detailHe: string;
  /** Progress value needed to unlock. */
  target: number;
  /** Current progress from the real history (may exceed target). */
  progress: number;
  unlocked: boolean;
  /**
   * When the threshold was first reached, derived by replaying the stored
   * history in chronological order. Null while locked.
   */
  unlockedAt: number | null;
}

interface AchievementDefinition {
  id: string;
  icon: string;
  titleHe: string;
  detailHe: string;
  target: number;
  /** Progress over a chronological prefix of the history. */
  measure: (sessions: readonly GameSession[]) => number;
}

/** Sessions that beat every earlier score in the same game. */
function personalBestCount(sessions: readonly GameSession[]): number {
  const bestByGame = new Map<string, number>();
  let count = 0;
  for (const session of sessions) {
    const best = bestByGame.get(session.gameId);
    if (best !== undefined && session.score > best) count += 1;
    if (best === undefined || session.score > best) bestByGame.set(session.gameId, session.score);
  }
  return count;
}

function maxSessionsInOneDay(sessions: readonly GameSession[]): number {
  const counts = new Map<string, number>();
  let max = 0;
  for (const session of sessions) {
    const key = dayKey(session.playedAt);
    const next = (counts.get(key) ?? 0) + 1;
    counts.set(key, next);
    max = Math.max(max, next);
  }
  return max;
}

const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first-steps',
    icon: 'footsteps-outline',
    titleHe: 'צעד ראשון',
    detailHe: 'השלימו את האימון הראשון',
    target: 1,
    measure: (sessions) => sessions.length,
  },
  {
    id: 'explorer',
    icon: 'compass-outline',
    titleHe: 'חוקרים',
    detailHe: 'שחקו בכל חמשת המשחקים',
    target: 5,
    measure: (sessions) => new Set(sessions.map((session) => session.gameId)).size,
  },
  {
    id: 'streak-3',
    icon: 'flame-outline',
    titleHe: 'רצף של 3 ימים',
    detailHe: 'התאמנו שלושה ימים ברציפות',
    target: 3,
    measure: longestStreakDays,
  },
  {
    id: 'streak-7',
    icon: 'flame',
    titleHe: 'שבוע שלם',
    detailHe: 'התאמנו שבעה ימים ברציפות',
    target: 7,
    measure: longestStreakDays,
  },
  {
    id: 'personal-best',
    icon: 'trophy-outline',
    titleHe: 'שיא אישי',
    detailHe: 'שברו שיא אישי באחד המשחקים',
    target: 1,
    measure: personalBestCount,
  },
  {
    id: 'sharp-90',
    icon: 'locate-outline',
    titleHe: 'דיוק של חדות',
    detailHe: 'סיימו אימון עם דיוק של 90% ומעלה',
    target: 1,
    measure: (sessions) =>
      sessions.filter((session) => (session.metrics?.accuracyPercent ?? 0) >= 90).length,
  },
  {
    id: 'lightning',
    icon: 'flash-outline',
    titleHe: 'ברק',
    detailHe: 'חציון תגובה של 250 מ״ש ומטה',
    target: 1,
    measure: (sessions) =>
      sessions.filter((session) => {
        const median = session.metrics?.medianMs;
        return typeof median === 'number' && median > 0 && median <= 250;
      }).length,
  },
  {
    id: 'hard-mode',
    icon: 'barbell-outline',
    titleHe: 'בלי הנחות',
    detailHe: 'השלימו אימון ברמת קושי גבוהה',
    target: 1,
    measure: (sessions) => sessions.filter((session) => session.difficulty === 'hard').length,
  },
  {
    id: 'marathon-day',
    icon: 'calendar-outline',
    titleHe: 'יום מרוכז',
    detailHe: 'שלושה אימונים ביום אחד',
    target: 3,
    measure: maxSessionsInOneDay,
  },
  {
    id: 'regular-10',
    icon: 'repeat-outline',
    titleHe: 'הרגל נבנה',
    detailHe: 'השלימו 10 אימונים',
    target: 10,
    measure: (sessions) => sessions.length,
  },
  {
    id: 'dedicated-30',
    icon: 'medal-outline',
    titleHe: 'מחויבות',
    detailHe: 'השלימו 30 אימונים',
    target: 30,
    measure: (sessions) => sessions.length,
  },
  {
    id: 'active-days-14',
    icon: 'sunny-outline',
    titleHe: 'שבועיים פעילים',
    detailHe: 'התאמנו ב־14 ימים שונים',
    target: 14,
    measure: (sessions) => new Set(sessions.map((session) => dayKey(session.playedAt))).size,
  },
  {
    id: 'xp-500',
    icon: 'star-outline',
    titleHe: '500 נקודות ניסיון',
    detailHe: 'צברו 500 נקודות ניסיון מהאימונים',
    target: 500,
    measure: totalXp,
  },
];

/**
 * All achievements with progress over the stored history. `unlockedAt` is
 * the playedAt of the session that first crossed the threshold when the
 * history is replayed oldest-first — including sessions from before
 * Phase 5, which is exactly the retroactive unlock the UI labels.
 */
export function achievements(sessions: readonly GameSession[]): Achievement[] {
  const chronological = [...sessions].sort(
    (a, b) => a.playedAt - b.playedAt || a.id - b.id,
  );
  return ACHIEVEMENT_DEFINITIONS.map((definition) => {
    const progress = definition.measure(chronological);
    let unlockedAt: number | null = null;
    if (progress >= definition.target) {
      for (let end = 1; end <= chronological.length; end += 1) {
        if (definition.measure(chronological.slice(0, end)) >= definition.target) {
          unlockedAt = chronological[end - 1].playedAt;
          break;
        }
      }
    }
    return {
      id: definition.id,
      icon: definition.icon,
      titleHe: definition.titleHe,
      detailHe: definition.detailHe,
      target: definition.target,
      progress,
      unlocked: progress >= definition.target,
      unlockedAt,
    };
  });
}

// --- Summary ----------------------------------------------------------------

export interface EngagementSummary {
  totalXp: number;
  level: LevelInfo;
  achievements: Achievement[];
  unlockedCount: number;
  currentStreakDays: number;
  longestStreakDays: number;
  dailyGoal: DailyGoal;
  /** Locked achievement closest to unlocking (by progress ratio), or null. */
  nextAchievement: Achievement | null;
}

export function summarizeEngagement(
  sessions: readonly GameSession[],
  dailyGoalTarget: number = DEFAULT_DAILY_GOAL_TARGET,
  now: number = Date.now(),
): EngagementSummary {
  const xp = totalXp(sessions);
  const all = achievements(sessions);
  const locked = all.filter((achievement) => !achievement.unlocked);
  const nextAchievement =
    locked.length > 0
      ? [...locked].sort(
          (a, b) => b.progress / b.target - a.progress / a.target || a.target - b.target,
        )[0]
      : null;
  return {
    totalXp: xp,
    level: levelFromXp(xp),
    achievements: all,
    unlockedCount: all.filter((achievement) => achievement.unlocked).length,
    currentStreakDays: currentStreakDays(sessions, now),
    longestStreakDays: longestStreakDays(sessions),
    dailyGoal: dailyGoal(sessions, dailyGoalTarget, now),
    nextAchievement,
  };
}
