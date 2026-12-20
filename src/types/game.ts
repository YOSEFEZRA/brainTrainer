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
