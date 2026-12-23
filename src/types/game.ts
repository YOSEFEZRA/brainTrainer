export type GameId =
  | 'memory-match'
  | 'reaction-test'
  | 'number-sequences'
  | 'stroop'
  | 'code-breaker'
  | 'reaction-trainer'
  | 'sudoku';

export type GameCategory = 'memory' | 'reaction' | 'logic-math' | 'attention';

export type DifficultyId = 'easy' | 'medium' | 'hard';

export interface DifficultyOption {
  id: DifficultyId;
  labelHe: string;
  detailHe: string;
}

export interface GameDefinition {
  id: GameId;
  titleHe: string;
  titleEn: string;
  category: GameCategory;
  categoryLabelHe: string;
  taglineHe: string;
  descriptionHe: string;
  instructionsHe: string[];
  estimatedMinutes: number;
  accent: string;
  /** Ionicons glyph name, kept as a plain string so catalog data stays UI-light. */
  icon: string;
  difficulties: DifficultyOption[];
  /** Phase in which the playable game lands. MVP: Phase 2; Stroop: 6; Code Breaker: 9; Reaction Trainer: 10; Sudoku: 11. */
  availableInPhase: number;
}

/**
 * One finished game, as shown on result screens. Since Phase 3 every
 * finished game is persisted as a unified session (SQLite on device);
 * `metrics` carries the game-specific numbers behind the headline.
 */
export interface GameResult {
  gameId: GameId;
  difficulty: DifficultyId;
  score: number;
  /** Short Hebrew headline, e.g. "ניקוד 720". */
  headlineHe: string;
  /** One-line Hebrew summary of the key numbers. */
  detailHe: string;
  durationSeconds: number;
  /** Epoch milliseconds when the game finished. */
  playedAt: number;
  /**
   * Game-specific numbers, e.g. memory { pairs, moves, mistakes,
   * accuracyPercent }, reaction { rounds, medianMs, bestMs, falseStarts },
   * sequences { questions, correct, accuracyPercent },
   * stroop { trials, correct, accuracyPercent, medianMs, bestStreak,
   * incongruentTrials, incongruentAccuracyPercent },
   * code-breaker { attempts, codeAttempts, solveSeconds },
   * reaction-trainer { activations, hits, timeouts, wrongClicks,
   * accuracyPercent, averageMs, fastestMs },
   * sudoku { solveSeconds, mistakes, hintsUsed, givens, accuracyPercent }.
   */
  metrics?: Record<string, number>;
}

/** A GameResult as stored: with its database row id. */
export interface GameSession extends GameResult {
  id: number;
}
