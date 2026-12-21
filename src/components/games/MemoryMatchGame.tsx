import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import { xpForSession } from '../../services/engagement';
import { formatClock, formatDurationHe } from '../../services/format';
import {
  MEMORY_COLUMNS,
  MEMORY_PAIR_COUNT,
  MEMORY_SYMBOLS,
  createMemoryDeck,
  memoryAccuracy,
  memoryScore,
  type MemoryCard,
} from '../../services/memory-game';
import type { DifficultyId, GameDefinition, GameResult } from '../../types/game';
import { LiveStats, ReadyCard, ResultCard } from './GameShell';

type Phase = 'ready' | 'playing' | 'finished';

export function MemoryMatchGame({
  game,
  difficulty,
  onFinish,
  onExit,
}: {
  game: GameDefinition;
  difficulty: DifficultyId;
  onFinish: (result: GameResult) => void;
  onExit: () => void;
}) {
  const pairs = MEMORY_PAIR_COUNT[difficulty];
  const columns = MEMORY_COLUMNS[difficulty];
  const [phase, setPhase] = useState<Phase>('ready');
  const [deck, setDeck] = useState<MemoryCard[]>(() => createMemoryDeck(difficulty));
  const [faceUp, setFaceUp] = useState<number[]>([]);
  const [matched, setMatched] = useState<ReadonlySet<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const startedAtRef = useRef(0);
  const lockRef = useRef(false);
  const reportedRef = useRef(false);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, [phase]);

  function start() {
    setDeck(createMemoryDeck(difficulty));
    setFaceUp([]);
    setMatched(new Set());
    setMoves(0);
    setMistakes(0);
    setElapsed(0);
    lockRef.current = false;
    reportedRef.current = false;
    startedAtRef.current = Date.now();
    setPhase('playing');
  }

  function flip(index: number) {
    if (phase !== 'playing' || lockRef.current) return;
    const card = deck[index];
    if (matched.has(card.pairId) || faceUp.includes(index)) return;

    if (faceUp.length === 0) {
      setFaceUp([index]);
      return;
    }

    const firstIndex = faceUp[0];
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    setFaceUp([firstIndex, index]);

    if (deck[firstIndex].pairId === card.pairId) {
      const nextMatched = new Set(matched);
      nextMatched.add(card.pairId);
      setMatched(nextMatched);
      setFaceUp([]);
      if (nextMatched.size === pairs) {
        const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        setElapsed(seconds);
        setPhase('finished');
        if (!reportedRef.current) {
          reportedRef.current = true;
          const score = memoryScore({ pairs, moves: nextMoves, mistakes, seconds });
          onFinish({
            gameId: game.id,
            difficulty,
            score,
            headlineHe: `ניקוד ${score}`,
            detailHe: `${pairs} זוגות ב־${nextMoves} ניסיונות · ${formatDurationHe(seconds)}`,
            durationSeconds: seconds,
            playedAt: Date.now(),
            metrics: {
              pairs,
              moves: nextMoves,
              mistakes,
              accuracyPercent: memoryAccuracy(pairs, nextMoves),
            },
          });
        }
      }
      return;
    }

    setMistakes((count) => count + 1);
    lockRef.current = true;
    setTimeout(() => {
      setFaceUp([]);
      lockRef.current = false;
    }, 850);
  }

  if (phase === 'ready') {
    return (
      <ReadyCard
        game={game}
        detailHe={`${pairs} זוגות · מצאו את כולם בכמה שפחות ניסיונות וזמן`}
        onStart={start}
      />
    );
  }

  if (phase === 'finished') {
    const score = memoryScore({ pairs, moves, mistakes, seconds: elapsed });
    return (
      <ResultCard
        score={score}
        xpEarned={xpForSession({
          difficulty,
          metrics: { accuracyPercent: memoryAccuracy(pairs, moves) },
        })}
        stats={[
          { label: 'זמן', value: formatClock(elapsed) },
          { label: 'ניסיונות', value: String(moves) },
          { label: 'טעויות', value: String(mistakes) },
          { label: 'דיוק', value: `${memoryAccuracy(pairs, moves)}%` },
          { label: 'זוגות', value: `${pairs}/${pairs}` },
        ]}
        onReplay={start}
        onExit={onExit}
      />
    );
  }

  return (
    <View style={styles.wrap}>
      <LiveStats
        stats={[
          { label: 'זמן', value: formatClock(elapsed) },
          { label: 'זוגות', value: `${matched.size}/${pairs}` },
          { label: 'ניסיונות', value: String(moves) },
          { label: 'טעויות', value: String(mistakes) },
        ]}
      />
      <View style={styles.grid}>
        {deck.map((card, index) => {
          const symbol = MEMORY_SYMBOLS[card.pairId];
          const isMatched = matched.has(card.pairId);
          const isFaceUp = isMatched || faceUp.includes(index);
          return (
            <View key={card.id} style={[styles.cell, { width: `${100 / columns}%` }]}>
              <Pressable
                testID={`memory-card-${index}`}
                accessibilityRole="button"
                accessibilityLabel={
                  isFaceUp ? `קלף ${symbol.labelHe}` : 'קלף הפוך'
                }
                accessibilityState={{ disabled: isMatched }}
                disabled={isMatched}
                onPress={() => flip(index)}
                style={({ pressed }) => [
                  styles.card,
                  isFaceUp && styles.cardFaceUp,
                  isMatched && styles.cardMatched,
                  pressed && !isFaceUp && styles.pressed,
                ]}>
                {isFaceUp ? (
                  <Ionicons
                    name={symbol.icon as keyof typeof Ionicons.glyphMap}
                    size={34}
                    color={symbol.color}
                  />
                ) : (
                  <Ionicons name="sparkles-outline" size={26} color={colors.textFaint} />
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
      <Text style={styles.hint}>הפכו שני קלפים בכל תור וזכרו את מיקומם.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  cell: { padding: spacing.xs },
  card: {
    aspectRatio: 0.82,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardFaceUp: { backgroundColor: colors.surface, borderColor: colors.primary },
  cardMatched: { backgroundColor: colors.accentSoft, borderColor: colors.accent, opacity: 0.9 },
  pressed: { opacity: 0.75 },
  hint: { color: colors.textFaint, fontSize: 13, textAlign: 'center' },
});
