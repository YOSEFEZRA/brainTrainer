export type GameId = 'memory-match' | 'reaction-test' | 'number-sequences' | 'stroop' | 'code-breaker';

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
  /** Phase in which the playable game lands. MVP games: Phase 2; Stroop: Phase 6; Code Breaker: Phase 9. */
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
   * code-breaker { attempts, codeAttempts, solveSeconds }.
   */
  metrics?: Record<string, number>;
}

/** A GameResult as stored: with its database row id. */
export interface GameSession extends GameResult {
  id: number;
}
