export type GameId = 'memory-match' | 'reaction-test' | 'number-sequences';

export type GameCategory = 'memory' | 'reaction' | 'logic-math';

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
  /** Phase in which the playable game lands. All three MVP games: Phase 2. */
  availableInPhase: number;
}

/**
 * One finished game, as shown on result screens and (in Phase 2) kept in
 * memory only. Phase 3 persists these in SQLite as unified sessions; the
 * shape is deliberately close to what that table will need.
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
}
