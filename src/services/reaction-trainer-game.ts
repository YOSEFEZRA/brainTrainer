import type { DifficultyId } from '../types/game.ts';

/**
 * Pure Reaction Trainer logic (Phase 10): 16 circular targets, one lit at
 * a time. Click the lit target before its window expires; a timeout is a
 * miss, clicking a dark target is a wrong click that does not advance the
 * game. A session is exactly 16 activations (hits + timeouts).
 *
 * This is a distinct game from the Phase 2 Reaction Test (מבחן תגובה),
 * which measures a single stimulus; the Trainer (מאמן התגובה) is a
 * target-hunting reflex drill. Randomness is injectable for tests.
 */

export const TRAINER_TARGET_COUNT = 16;
export const TRAINER_ACTIVATIONS = 16;

/**
 * How long a lit target stays up, per difficulty. The spec has no tiers;
 * mapping the existing difficulty pattern to the reaction window keeps
 * the catalog honest (harder = less time, and the difficulty XP bonus is
 * earned, not free).
 */
export const TRAINER_WINDOW_MS: Record<DifficultyId, number> = {
  easy: 2500,
  medium: 1800,
  hard: 1200,
};

type Rng = () => number;

/**
 * Next target index, uniformly random among all targets except the
 * previous one, so the same target never lights twice in a row.
 */
export function nextTargetIndex(
  previous: number | null,
  targetCount: number = TRAINER_TARGET_COUNT,
  rng: Rng = Math.random,
): number {
  if (targetCount <= 1) return 0;
  if (previous === null || previous < 0 || previous >= targetCount) {
    return Math.floor(rng() * targetCount);
  }
  // Draw from targetCount-1 slots and skip over the previous index.
  const draw = Math.floor(rng() * (targetCount - 1));
  return draw >= previous ? draw + 1 : draw;
}

export interface TrainerState {
  /** Successful clicks on the lit target. */
  hits: number;
  /** Activations that expired unclicked. */
  timeouts: number;
  /** Clicks on dark targets; counted, but never advance the session. */
  wrongClicks: number;
  /** Reaction time of every hit, in order (ms, activation render → tap). */
  timesMs: number[];
}

export function createTrainerState(): TrainerState {
  return { hits: 0, timeouts: 0, wrongClicks: 0, timesMs: [] };
}

/** Activations processed so far; the session ends at TRAINER_ACTIVATIONS. */
export function activationsDone(state: TrainerState): number {
  return state.hits + state.timeouts;
}

export function isTrainerComplete(state: TrainerState): boolean {
  return activationsDone(state) >= TRAINER_ACTIVATIONS;
}

export function applyHit(state: TrainerState, reactionMs: number): TrainerState {
  if (isTrainerComplete(state)) return state;
  const safeMs = Math.max(0, Math.round(reactionMs));
  return { ...state, hits: state.hits + 1, timesMs: [...state.timesMs, safeMs] };
}

export function applyTimeout(state: TrainerState): TrainerState {
  if (isTrainerComplete(state)) return state;
  return { ...state, timeouts: state.timeouts + 1 };
}

export function applyWrongClick(state: TrainerState): TrainerState {
  if (isTrainerComplete(state)) return state;
  return { ...state, wrongClicks: state.wrongClicks + 1 };
}

export interface TrainerStats {
  hits: number;
  timeouts: number;
  wrongClicks: number;
  activations: number;
  /**
   * Hits as a share of every click outcome: hits + timeouts + wrong
   * clicks. A session with no outcomes at all is 0, never a fake 100.
   */
  accuracyPercent: number;
  /** Mean reaction time over hits only (0 when there were no hits). */
  averageMs: number;
  /** Fastest hit (0 when there were no hits). */
  fastestMs: number;
  score: number;
}

/**
 * Score on the same rough 0–1000 scale as the other games: up to 600 for
 * hitting targets (hits/16), up to 400 for speed (average 300ms or faster
 * earns it all, 1100ms or slower earns none), minus 15 per wrong click.
 * Timeouts already cost through the hits share.
 */
export function trainerScore(state: TrainerState): number {
  const stats = rawStats(state);
  const hitsPart = (stats.hits / TRAINER_ACTIVATIONS) * 600;
  const speedPart =
    stats.hits === 0
      ? 0
      : Math.max(0, Math.min(400, ((1100 - stats.averageMs) / 800) * 400));
  const raw = hitsPart + speedPart - stats.wrongClicks * 15;
  return Math.max(0, Math.min(1000, Math.round(raw)));
}

function rawStats(state: TrainerState): Omit<TrainerStats, 'score'> {
  const outcomes = state.hits + state.timeouts + state.wrongClicks;
  const averageMs =
    state.timesMs.length === 0
      ? 0
      : Math.round(state.timesMs.reduce((sum, ms) => sum + ms, 0) / state.timesMs.length);
  return {
    hits: state.hits,
    timeouts: state.timeouts,
    wrongClicks: state.wrongClicks,
    activations: activationsDone(state),
    accuracyPercent: outcomes === 0 ? 0 : Math.round((state.hits / outcomes) * 100),
    averageMs,
    fastestMs: state.timesMs.length === 0 ? 0 : Math.min(...state.timesMs),
  };
}

export function trainerStats(state: TrainerState): TrainerStats {
  return { ...rawStats(state), score: trainerScore(state) };
}
