import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { GameScreen } from '../../src/components/games/GameShell';
import { MemoryMatchGame } from '../../src/components/games/MemoryMatchGame';
import { NumberSequencesGame } from '../../src/components/games/NumberSequencesGame';
import { ReactionTestGame } from '../../src/components/games/ReactionTestGame';
import { ReactionTrainerGame } from '../../src/components/games/ReactionTrainerGame';
import { CodeBreakerGame } from '../../src/components/games/CodeBreakerGame';
import { StroopGame } from '../../src/components/games/StroopGame';
import { SudokuGame } from '../../src/components/games/SudokuGame';
import { EmptyState, Screen } from '../../src/components/ui';
import { getGameById } from '../../src/constants/games';
import { useAppState } from '../../src/store/app-context';
import type { DifficultyId } from '../../src/types/game';

const DIFFICULTY_IDS: DifficultyId[] = ['easy', 'medium', 'hard'];

export default function PlayScreen() {
  const { id, difficulty: difficultyParam } = useLocalSearchParams<{
    id: string;
    difficulty?: string;
  }>();
  const game = getGameById(id);
  const { recordResult } = useAppState();
  const [difficulty, setDifficulty] = useState<DifficultyId>(
    DIFFICULTY_IDS.includes(difficultyParam as DifficultyId)
      ? (difficultyParam as DifficultyId)
      : 'easy',
  );

  if (!game) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="המשחק לא נמצא"
          message="הקישור הזה לא מוביל למשחק קיים בספרייה."
        />
      </Screen>
    );
  }

  const difficultyLabel =
    game.difficulties.find((option) => option.id === difficulty)?.labelHe ?? 'קל';
  const exit = () => (router.canGoBack() ? router.back() : router.replace(`/game/${game.id}`));
  const shared = { game, difficulty, onFinish: recordResult, onExit: exit };

  return (
    <GameScreen game={game} difficultyLabel={difficultyLabel} onExit={exit}>
      {game.id === 'memory-match' ? <MemoryMatchGame {...shared} /> : null}
      {game.id === 'reaction-test' ? <ReactionTestGame {...shared} /> : null}
      {game.id === 'number-sequences' ? <NumberSequencesGame {...shared} /> : null}
      {game.id === 'stroop' ? <StroopGame {...shared} /> : null}
      {game.id === 'code-breaker' ? <CodeBreakerGame {...shared} /> : null}
      {game.id === 'reaction-trainer' ? <ReactionTrainerGame {...shared} /> : null}
      {game.id === 'sudoku' ? (
        <SudokuGame {...shared} onDifficultyChange={setDifficulty} />
      ) : null}
    </GameScreen>
  );
}
