import type { GameDefinition, GameId } from '../types/game';

export interface Recommendation {
  game: GameDefinition;
  reasonHe: string;
}

/**
 * Deterministic, rule-based recommendation (Phase 1 version).
 *
 * Rule: recommend the first catalog game the user has never played.
 * With no recorded sessions at all that is Memory Match, with an honest
 * "start here" reason. Later phases extend this with accuracy/difficulty
 * rules over real session history — no external AI, no invented scores.
 */
export function recommendNextGame(
  games: GameDefinition[],
  playedGameIds: ReadonlySet<GameId>,
): Recommendation | null {
  if (games.length === 0) return null;

  const unplayed = games.find((game) => !playedGameIds.has(game.id));
  if (unplayed) {
    return {
      game: unplayed,
      reasonHe:
        playedGameIds.size === 0
          ? 'נקודת התחלה טובה לאימון הראשון שלך'
          : 'עדיין לא שיחקת במשחק הזה — שווה לנסות',
    };
  }

  return { game: games[0], reasonHe: 'חזרה למשחק הראשון כדי לעקוב אחר ההתקדמות' };
}
