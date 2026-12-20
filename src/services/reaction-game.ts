import type { DifficultyId } from '../types/game';

/**
 * Pure Reaction Test logic (Phase 2): round counts, stimulus delays and
 * result statistics. Randomness is injectable so unit tests can seed it.
 */

export const REACTION_ROUND_COUNT: Record<DifficultyId, number> = {
  easy: 5,
  medium: 8,
  hard: 12,
};

/** Random wait before the stimulus appears, per difficulty (milliseconds). */
export const REACTION_DELAY_RANGE_MS: Record<DifficultyId, { min: number; max: number }> = {
  easy: { min: 1500, max: 3500 },
  medium: { min: 1200, max: 3000 },
  hard: { min: 900, max: 2500 },
};

export function randomDelayMs(
  difficulty: DifficultyId,
  rng: () => number = Math.random,
): number {
  const { min, max } = REACTION_DELAY_RANGE_MS[difficulty];
  return Math.round(min + rng() * (max - min));
}

export interface ReactionStats {
  count: number;
  meanMs: number;
  medianMs: number;
  bestMs: number;
  worstMs: number;
  falseStarts: number;
  score: number;
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Score is anchored on the median (robust to one lucky/unlucky round):
 * a 150ms median scores 1000, each extra millisecond costs 1.5 points,
 * each false start costs 40. Floored at 0, capped at 1000.
 */
export function reactionScore(medianMs: number, falseStarts: number): number {
  const raw = 1225 - 1.5 * medianMs - falseStarts * 40;
  return Math.max(0, Math.min(1000, Math.round(raw)));
}

export function reactionStats(timesMs: number[], falseStarts: number): ReactionStats {
  if (timesMs.length === 0) {
    return {
      count: 0,
      meanMs: 0,
      medianMs: 0,
      bestMs: 0,
      worstMs: 0,
      falseStarts,
      score: 0,
    };
  }
  const sorted = [...timesMs].sort((a, b) => a - b);
  const mean = timesMs.reduce((sum, t) => sum + t, 0) / timesMs.length;
  const med = median(sorted);
  return {
    count: timesMs.length,
    meanMs: Math.round(mean),
    medianMs: Math.round(med),
    bestMs: sorted[0],
    worstMs: sorted[sorted.length - 1],
    falseStarts,
    score: reactionScore(med, falseStarts),
  };
}
