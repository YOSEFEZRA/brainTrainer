/**
 * Pure Code Breaker logic (Phase 9): the computer hides a secret code of
 * exactly 4 unique digits (0–9, leading zero allowed) and the player
 * guesses 4 different digits at a time. Every guessed digit gets one
 * feedback color:
 *   green  — right digit, right position
 *   yellow — digit is in the code, wrong position
 *   red    — digit is not in the code at all
 *
 * Both the secret and every guess hold unique digits, so a digit can
 * never be counted twice: each guessed digit matches at most one secret
 * digit. Randomness is injectable so unit tests can seed it.
 */

export const CODE_LENGTH = 4;

export type DigitFeedback = 'green' | 'yellow' | 'red';

export interface CodeGuess {
  /** The 4 guessed digits, in position order. */
  digits: number[];
  /** One feedback color per guessed digit, same order. */
  feedback: DigitFeedback[];
}

type Rng = () => number;

/** A fresh secret: 4 unique digits 0–9 in random order (0 may lead). */
export function generateSecretCode(rng: Rng = Math.random): number[] {
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  // Fisher–Yates shuffle, then take the first CODE_LENGTH digits.
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, CODE_LENGTH);
}

/** True when `digits` is a submittable guess: 4 unique digits 0–9. */
export function isValidGuess(digits: readonly (number | null)[]): digits is number[] {
  if (digits.length !== CODE_LENGTH) return false;
  const seen = new Set<number>();
  for (const digit of digits) {
    if (digit === null || !Number.isInteger(digit) || digit < 0 || digit > 9) return false;
    if (seen.has(digit)) return false;
    seen.add(digit);
  }
  return true;
}

/**
 * Per-digit feedback for one guess. Green is checked first; a non-green
 * digit is yellow only if it appears elsewhere in the secret. Because
 * digits are unique on both sides, no secret digit is ever matched by
 * two guessed digits.
 */
export function evaluateGuess(secret: readonly number[], guess: readonly number[]): DigitFeedback[] {
  return guess.map((digit, index) => {
    if (secret[index] === digit) return 'green';
    if (secret.includes(digit)) return 'yellow';
    return 'red';
  });
}

export function isWinningFeedback(feedback: readonly DigitFeedback[]): boolean {
  return feedback.length === CODE_LENGTH && feedback.every((color) => color === 'green');
}

export interface PerformanceLevel {
  id: 'excellent' | 'very-good' | 'good' | 'average' | 'needs-improvement';
  labelHe: string;
  labelEn: string;
}

/** Performance by attempts used: fewer is better. */
export function performanceLevel(attempts: number): PerformanceLevel {
  if (attempts <= 3) return { id: 'excellent', labelHe: 'מצוין', labelEn: 'Excellent' };
  if (attempts <= 5) return { id: 'very-good', labelHe: 'טוב מאוד', labelEn: 'Very Good' };
  if (attempts <= 7) return { id: 'good', labelHe: 'טוב', labelEn: 'Good' };
  if (attempts <= 10) return { id: 'average', labelHe: 'ממוצע', labelEn: 'Average' };
  return { id: 'needs-improvement', labelHe: 'צריך שיפור', labelEn: 'Needs Improvement' };
}

/**
 * Session score, on the same rough scale as the other games: attempts
 * dominate (100 points each), with a small capped time penalty so a
 * faster crack of the same length scores a little more. Never below 50 —
 * finishing always counts.
 */
export function codeBreakerScore(attempts: number, durationSeconds: number): number {
  const attemptsPart = 1050 - 100 * Math.max(1, attempts);
  const timePenalty = Math.min(100, Math.floor(Math.max(0, durationSeconds) / 10) * 5);
  return Math.max(50, attemptsPart - timePenalty);
}

export interface CodeBreakerStats {
  /** Completed games counted. */
  games: number;
  /** Fewest attempts ever needed, or null when no game finished yet. */
  bestAttempts: number | null;
  /** Mean attempts across completed games (1 decimal), or null. */
  averageAttempts: number | null;
}

/** Best + average attempts from stored sessions' metrics. */
export function codeBreakerStats(
  sessions: readonly { gameId: string; metrics?: Record<string, number> }[],
): CodeBreakerStats {
  const attemptsList = sessions
    .filter((session) => session.gameId === 'code-breaker')
    .map((session) => session.metrics?.attempts)
    .filter((attempts): attempts is number => typeof attempts === 'number' && attempts > 0);
  if (attemptsList.length === 0) return { games: 0, bestAttempts: null, averageAttempts: null };
  const total = attemptsList.reduce((sum, attempts) => sum + attempts, 0);
  return {
    games: attemptsList.length,
    bestAttempts: Math.min(...attemptsList),
    averageAttempts: Math.round((total / attemptsList.length) * 10) / 10,
  };
}
