import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import { xpForSession } from '../../services/engagement';
import {
  REACTION_ROUND_COUNT,
  randomDelayMs,
  reactionStats,
} from '../../services/reaction-game';
import type { DifficultyId, GameDefinition, GameResult } from '../../types/game';
import { LiveStats, ReadyCard, ResultCard } from './GameShell';

type Phase = 'ready' | 'waiting' | 'stimulus' | 'tooSoon' | 'roundResult' | 'finished';

export function ReactionTestGame({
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
  const totalRounds = REACTION_ROUND_COUNT[difficulty];
  const [phase, setPhase] = useState<Phase>('ready');
  const [times, setTimes] = useState<number[]>([]);
  const [falseStarts, setFalseStarts] = useState(0);
  const [lastTime, setLastTime] = useState<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stimulusAtRef = useRef(0);
  const startedAtRef = useRef(0);
  const reportedRef = useRef(false);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  function clearTimer() {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  function beginWaiting() {
    clearTimer();
    setPhase('waiting');
    timeoutRef.current = setTimeout(() => {
      stimulusAtRef.current = Date.now();
      setPhase('stimulus');
    }, randomDelayMs(difficulty));
  }

  function start() {
    setTimes([]);
    setFalseStarts(0);
    setLastTime(null);
    reportedRef.current = false;
    startedAtRef.current = Date.now();
    beginWaiting();
  }

  function finish(finalTimes: number[], finalFalseStarts: number) {
    setPhase('finished');
    if (reportedRef.current) return;
    reportedRef.current = true;
    const stats = reactionStats(finalTimes, finalFalseStarts);
    const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    onFinish({
      gameId: game.id,
      difficulty,
      score: stats.score,
      headlineHe: `ניקוד ${stats.score}`,
      detailHe: `חציון ${stats.medianMs} מ״ש · הטוב ביותר ${stats.bestMs} מ״ש · ${finalTimes.length} סבבים`,
      durationSeconds: seconds,
      playedAt: Date.now(),
      metrics: {
        rounds: finalTimes.length,
        medianMs: stats.medianMs,
        meanMs: stats.meanMs,
        bestMs: stats.bestMs,
        worstMs: stats.worstMs,
        falseStarts: stats.falseStarts,
      },
    });
  }

  function press() {
    if (phase === 'waiting') {
      clearTimer();
      setFalseStarts((count) => count + 1);
      setPhase('tooSoon');
      return;
    }
    if (phase === 'tooSoon') {
      beginWaiting();
      return;
    }
    if (phase === 'stimulus') {
      const reactionMs = Math.max(1, Date.now() - stimulusAtRef.current);
      const nextTimes = [...times, reactionMs];
      setTimes(nextTimes);
      setLastTime(reactionMs);
      setPhase('roundResult');
      clearTimer();
      timeoutRef.current = setTimeout(() => {
        if (nextTimes.length >= totalRounds) {
          finish(nextTimes, falseStarts);
        } else {
          beginWaiting();
        }
      }, 1100);
    }
  }

  if (phase === 'ready') {
    return (
      <ReadyCard
        game={game}
        detailHe={`${totalRounds} סבבים · המתינו לירוק ולחצו מהר ככל האפשר`}
        onStart={start}
      />
    );
  }

  if (phase === 'finished') {
    const stats = reactionStats(times, falseStarts);
    return (
      <ResultCard
        score={stats.score}
        xpEarned={xpForSession({ difficulty, metrics: { medianMs: stats.medianMs } })}
        stats={[
          { label: 'חציון', value: `${stats.medianMs} מ״ש` },
          { label: 'ממוצע', value: `${stats.meanMs} מ״ש` },
          { label: 'הטוב ביותר', value: `${stats.bestMs} מ״ש` },
          { label: 'החלש ביותר', value: `${stats.worstMs} מ״ש` },
          { label: 'לחיצות מוקדמות', value: String(stats.falseStarts) },
        ]}
        onReplay={start}
        onExit={onExit}
      />
    );
  }

  const roundNumber = Math.min(times.length + 1, totalRounds);

  return (
    <View style={styles.wrap}>
      <LiveStats
        stats={[
          { label: 'סבב', value: `${roundNumber}/${totalRounds}` },
          { label: 'אחרון', value: lastTime ? `${lastTime} מ״ש` : '—' },
          {
            label: 'חציון עד כה',
            value: times.length ? `${reactionStats(times, falseStarts).medianMs} מ״ש` : '—',
          },
          { label: 'מוקדמות', value: String(falseStarts) },
        ]}
      />

      <Pressable
        testID="reaction-arena"
        accessibilityRole="button"
        accessibilityLabel={
          phase === 'stimulus' ? 'לחצו עכשיו' : phase === 'tooSoon' ? 'לחצו לניסיון נוסף' : 'המתינו'
        }
        onPress={press}
        style={[
          styles.arena,
          phase === 'waiting' && styles.arenaWaiting,
          phase === 'stimulus' && styles.arenaStimulus,
          phase === 'tooSoon' && styles.arenaTooSoon,
        ]}>
        {phase === 'waiting' ? (
          <>
            <Ionicons name="hourglass-outline" size={52} color={colors.highlight} />
            <Text style={styles.arenaTitle}>המתינו…</Text>
            <Text style={styles.arenaHint}>לחצו רק כשהמסך יהפוך לירוק</Text>
          </>
        ) : null}
        {phase === 'stimulus' ? (
          <>
            <Ionicons name="flash" size={64} color="#06281F" />
            <Text style={[styles.arenaTitle, styles.arenaTitleDark]}>לחצו!</Text>
          </>
        ) : null}
        {phase === 'tooSoon' ? (
          <>
            <Ionicons name="alert-circle" size={52} color={colors.highlight} />
            <Text style={styles.arenaTitle}>מוקדם מדי!</Text>
            <Text style={styles.arenaHint}>הלחיצה תועדה. לחצו כאן לניסיון נוסף באותו סבב</Text>
          </>
        ) : null}
        {phase === 'roundResult' && lastTime ? (
          <>
            <Text style={styles.roundTime}>{lastTime}</Text>
            <Text style={styles.arenaHint}>מילישניות · הסבב הבא מתחיל מיד</Text>
          </>
        ) : null}
      </Pressable>

      {times.length > 0 ? (
        <View style={styles.timesRow}>
          {times.map((time, index) => (
            <View key={`${index}-${time}`} style={styles.timeChip}>
              <Text style={styles.timeChipText}>{time}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  arena: {
    minHeight: 420,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  arenaWaiting: { backgroundColor: colors.highlightSoft, borderColor: colors.highlight },
  arenaStimulus: { backgroundColor: colors.accent, borderColor: colors.accent },
  arenaTooSoon: { backgroundColor: colors.surface, borderColor: colors.highlight },
  arenaTitle: { color: colors.text, fontSize: 34, fontWeight: '800', textAlign: 'center' },
  arenaTitleDark: { color: '#06281F' },
  arenaHint: { color: colors.textMuted, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  roundTime: { color: colors.accent, fontSize: 64, fontWeight: '800', textAlign: 'center' },
  timesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  timeChip: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  timeChipText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
});
