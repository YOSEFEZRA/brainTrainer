import type { DifficultyId } from '../types/game';

/**
 * Pure Memory Match logic (Phase 2): deck building and scoring.
 * Randomness is injectable so unit tests can seed it.
 */

export interface MemorySymbol {
  /** Ionicons glyph name. */
  icon: string;
  color: string;
  labelHe: string;
}

/** Twelve distinct symbols — enough for the hardest board (12 pairs). */
export const MEMORY_SYMBOLS: MemorySymbol[] = [
  { icon: 'star', color: '#FFC24D', labelHe: 'כוכב' },
  { icon: 'heart', color: '#FF4D6D', labelHe: 'לב' },
  { icon: 'rocket', color: '#6D5EFC', labelHe: 'טיל' },
  { icon: 'planet', color: '#2DD4BF', labelHe: 'כוכב לכת' },
  { icon: 'leaf', color: '#4ADE80', labelHe: 'עלה' },
  { icon: 'flash', color: '#FACC15', labelHe: 'ברק' },
  { icon: 'diamond', color: '#38BDF8', labelHe: 'יהלום' },
  { icon: 'musical-notes', color: '#F472B6', labelHe: 'תווים' },
  { icon: 'paw', color: '#FB923C', labelHe: 'טביעת כפה' },
  { icon: 'sunny', color: '#FDE047', labelHe: 'שמש' },
  { icon: 'moon', color: '#A5B4FC', labelHe: 'ירח' },
  { icon: 'bicycle', color: '#34D399', labelHe: 'אופניים' },
];

export const MEMORY_PAIR_COUNT: Record<DifficultyId, number> = {
  easy: 6,
  medium: 8,
  hard: 12,
};

export const MEMORY_COLUMNS: Record<DifficultyId, number> = {
  easy: 3,
  medium: 4,
  hard: 4,
};

export interface MemoryCard {
  /** Unique per physical card. */
  id: number;
  /** Index into MEMORY_SYMBOLS; two cards share a pairId. */
  pairId: number;
}

export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** A shuffled deck with exactly two cards per pair. */
export function createMemoryDeck(
  difficulty: DifficultyId,
  rng: () => number = Math.random,
): MemoryCard[] {
  const pairs = MEMORY_PAIR_COUNT[difficulty];
  const pairIds = shuffle(
    MEMORY_SYMBOLS.map((_, index) => index),
    rng,
  ).slice(0, pairs);
  const cards = pairIds.flatMap((pairId, index) => [
    { id: index * 2, pairId },
    { id: index * 2 + 1, pairId },
  ]);
  return shuffle(cards, rng);
}

export interface MemoryScoreInput {
  pairs: number;
  /** Completed two-card attempts. */
  moves: number;
  mistakes: number;
  seconds: number;
}

/**
 * Score: 100 points per pair, minus 20 per mistake, minus a small time
 * penalty beyond a generous par time (4 seconds per pair). Never below
 * 10 points per pair, so finishing always counts.
 */
export function memoryScore({ pairs, mistakes, seconds }: MemoryScoreInput): number {
  const parSeconds = pairs * 4;
  const timePenalty = Math.max(0, seconds - parSeconds) * 2;
  const raw = pairs * 100 - mistakes * 20 - timePenalty;
  return Math.max(pairs * 10, Math.round(raw));
}

/** Share of attempts that found a pair, 0–100. */
export function memoryAccuracy(pairs: number, moves: number): number {
  if (moves <= 0) return 0;
  return Math.round((pairs / moves) * 100);
}
