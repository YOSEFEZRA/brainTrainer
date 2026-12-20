import type { GameCategory, GameDefinition } from '../types/game';

/** Pure catalog filtering, shared by the Games screen and unit tests. */
export function filterGames(
  games: GameDefinition[],
  category: GameCategory | 'all',
): GameDefinition[] {
  if (category === 'all') return [...games];
  return games.filter((game) => game.category === category);
}
