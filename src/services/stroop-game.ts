import type { DifficultyId } from '../types/game';

/**
 * Pure Stroop logic (Phase 6): a color word is shown in an ink color and
 * the player must tap the ink color, not the word's meaning. Congruent
 * trials (word = ink) are easy; incongruent trials create the classic
 * Stroop interference. Randomness is injectable so unit tests can seed it.
 *
 * Accessibility note: the game inherently requires telling colors apart.
 * Answer buttons carry Hebrew labels and the hues are chosen to be as
 * distinct as possible on the dark theme, but that does not make the game
 * playable for every color-vision deficiency — the UI and docs say so
 * honestly instead of pretending otherwise.
 */

export interface StroopColor {
  id: string;
  nameHe: string;
  nameEn: string;
  /** Ink/button color, tuned for the dark theme. */
  hex: string;
  /** Readable label color on top of `hex`. */
  textOn: string;
}

export const STROOP_COLORS: StroopColor[] = [
  { id: 'red', nameHe: 'אדום', nameEn: 'Red', hex: '#FF5A5A', textOn: '#1A0505' },
  { id: 'blue', nameHe: 'כחול', nameEn: 'Blue', hex: '#4DA3FF', textOn: '#04101F' },
  { id: 'green', nameHe: 'ירוק', nameEn: 'Green', hex: '#3DDC84', textOn: '#04150B' },
  { id: 'yellow', nameHe: 'צהוב', nameEn: 'Yellow', hex: '#FFC24D', textOn: '#1F1503' },
  { id: 'purple', nameHe: 'סגול', nameEn: 'Purple', hex: '#B388FF', textOn: '#150826' },
  { id: 'orange', nameHe: 'כתום', nameEn: 'Orange', hex: '#FF8A3D', textOn: '#1F0E03' },
];

export interface StroopConfig {
  /** Length of one timed round, in seconds. */
  durationSeconds: number;
  /** How many of STROOP_COLORS are in play (the first N). */
  colorCount: number;
  /** Share of trials where word and ink disagree (0–1). */
  incongruentRatio: number;
}

export const STROOP_CONFIG: Record<DifficultyId, StroopConfig> = {
  easy: { durationSeconds: 30, colorCount: 4, incongruentRatio: 0.5 },
  medium: { durationSeconds: 30, colorCount: 4, incongruentRatio: 0.75 },
  hard: { durationSeconds: 30, colorCount: 6, incongruentRatio: 0.85 },
};

export function stroopColorsFor(difficulty: DifficultyId): StroopColor[] {
  return STROOP_COLORS.slice(0, STROOP_CONFIG[difficulty].colorCount);
}

export interface StroopTrial {
  /** The color the word names (the trap). */
  wordColorId: string;
  /** The ink color — the correct answer. */
  inkColorId: string;
  congruent: boolean;
}

type Rng = () => number;

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export function generateStroopTrial(
  difficulty: DifficultyId,
  rng: Rng = Math.random,
  previous?: StroopTrial | null,
): StroopTrial {
  const colors = stroopColorsFor(difficulty);
  const { incongruentRatio } = STROOP_CONFIG[difficulty];
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const ink = pick(rng, colors);
    const congruent = rng() >= incongruentRatio;
    const word = congruent
      ? ink
      : pick(
          rng,
          colors.filter((color) => color.id !== ink.id),
        );
    const trial: StroopTrial = {
      wordColorId: word.id,
      inkColorId: ink.id,
      congruent,
    };
    // Avoid showing the exact same stimulus twice in a row.
    if (
      previous &&
      previous.wordColorId === trial.wordColorId &&
      previous.inkColorId === trial.inkColorId
    ) {
      continue;
    }
    return trial;
  }
  // Extremely unlikely fallback: any valid trial.
  const ink = colors[0];
  return { wordColorId: colors[1].id, inkColorId: ink.id, congruent: false };
}

/**
 * Points for one answer: 100 for correct, plus a streak bonus of 10 per
 * consecutive correct answer already banked, capped at +50. Wrong = 0.
 */
export function stroopTrialScore(correct: boolean, streakBefore: number): number {
  if (!correct) return 0;
  return 100 + 10 * Math.min(Math.max(0, streakBefore), 5);
}

export interface StroopAnswer {
  correct: boolean;
  /** Milliseconds from trial shown to tap. */
  ms: number;
  congruent: boolean;
}

export interface StroopSummary {
  trials: number;
  correct: number;
  accuracyPercent: number;
  /** Median answer time over all answered trials; 0 when none. */
  medianMs: number;
  bestStreak: number;
  score: number;
  incongruentTrials: number;
  incongruentCorrect: number;
  /** Accuracy on incongruent trials only; 0 when there were none. */
  incongruentAccuracyPercent: number;
}

function median(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function summarizeStroop(answers: readonly StroopAnswer[]): StroopSummary {
  const trials = answers.length;
  const correct = answers.filter((answer) => answer.correct).length;
  const incongruent = answers.filter((answer) => !answer.congruent);
  const incongruentCorrect = incongruent.filter((answer) => answer.correct).length;

  let streak = 0;
  let bestStreak = 0;
  let score = 0;
  for (const answer of answers) {
    score += stroopTrialScore(answer.correct, streak);
    streak = answer.correct ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
  }

  const times = answers.map((answer) => answer.ms).sort((a, b) => a - b);
  return {
    trials,
    correct,
    accuracyPercent: trials > 0 ? Math.round((correct / trials) * 100) : 0,
    medianMs: median(times),
    bestStreak,
    score,
    incongruentTrials: incongruent.length,
    incongruentCorrect,
    incongruentAccuracyPercent:
      incongruent.length > 0
        ? Math.round((incongruentCorrect / incongruent.length) * 100)
        : 0,
  };
}
