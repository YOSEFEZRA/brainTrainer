import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import { xpForSession } from '../../services/engagement';
import {
  TRAINER_ACTIVATIONS,
  TRAINER_TARGET_COUNT,
  TRAINER_WINDOW_MS,
  activationsDone,
  applyHit,
  applyTimeout,
  applyWrongClick,
  createTrainerState,
  isTrainerComplete,
  nextTargetIndex,
  trainerStats,
  type TrainerState,
  type TrainerStats,
} from '../../services/reaction-trainer-game';
import type { DifficultyId, GameDefinition, GameResult } from '../../types/game';
import { Card } from '../ui';
import { LiveStats, ReadyCard, ResultCard } from './GameShell';

type Phase = 'ready' | 'playing' | 'finished';

/** Deep-blue arena with neon targets, per the game spec. */
const ARENA = {
  background: '#061A3A',
  panel: '#081F45',
  inactive: '#0E2A52',
  inactiveBorder: '#1B3A66',
  neon: '#FF3B30',
  neonSoft: 'rgba(255, 59, 48, 0.35)',
  orange: '#FF9500',
  text: '#DCE9FF',
  muted: '#8FB0E8',
} as const;

/** Short dark gap between activations so a hit registers visually. */
const GAP_MS = 180;

const TARGETS = Array.from({ length: TRAINER_TARGET_COUNT }, (_, index) => index);

/**
 * One circular target. The lit one glows neon with a rotating, shrinking
 * countdown ring; dark ones are subtle and slightly embossed.
 */
function Target({
  index,
  active,
  windowMs,
  activationKey,
  onPress,
}: {
  index: number;
  active: boolean;
  windowMs: number;
  activationKey: number;
  onPress: (index: number) => void;
}) {
  const pop = useRef(new Animated.Value(1)).current;
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return;
    pop.setValue(0.6);
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 220, useNativeDriver: true }).start();
    ring.setValue(0);
    const countdown = Animated.timing(ring, {
      toValue: 1,
      duration: windowMs,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    countdown.start();
    return () => countdown.stop();
    // activationKey changes on every activation, restarting the ring even
    // if this same target lights again later in the session.
  }, [active, activationKey, pop, ring, windowMs]);

  return (
    <Pressable
      testID={active ? 'rt-active-target' : `rt-target-${index}`}
      accessibilityRole="button"
      accessibilityLabel={active ? `מטרה ${index + 1} דולקת — לחצו עכשיו` : `מטרה ${index + 1}`}
      accessibilityState={{ selected: active }}
      onPress={() => onPress(index)}
      style={styles.targetCell}>
      {active ? (
        <Animated.View
          style={[
            styles.countdownRing,
            {
              opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] }),
              transform: [
                { scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1.22, 1.02] }) },
                {
                  rotate: ring.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      <Animated.View
        style={[
          styles.target,
          active ? styles.targetActive : styles.targetInactive,
          active ? { transform: [{ scale: pop }] } : null,
        ]}>
        {active ? <View style={styles.targetCore} /> : null}
      </Animated.View>
    </Pressable>
  );
}

export function ReactionTrainerGame({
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
  const windowMs = TRAINER_WINDOW_MS[difficulty];
  const [phase, setPhase] = useState<Phase>('ready');
  const [state, setState] = useState<TrainerState>(createTrainerState);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [summary, setSummary] = useState<TrainerStats | null>(null);

  const stateRef = useRef(state);
  const activeRef = useRef<number | null>(null);
  const activatedAtRef = useRef(0);
  const startedAtRef = useRef(0);
  const reportedRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  function later(fn: () => void, ms: number) {
    timersRef.current.push(setTimeout(fn, ms));
  }

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  function setBoth(next: TrainerState) {
    stateRef.current = next;
    setState(next);
  }

  function activate(previous: number | null) {
    const next = nextTargetIndex(previous);
    activeRef.current = next;
    setActiveIndex(next);
    // Reaction time is measured from the activation render: stamp it on
    // the next frame, after the lit target has actually been painted.
    activatedAtRef.current = Date.now();
    requestAnimationFrame(() => {
      if (activeRef.current === next) activatedAtRef.current = Date.now();
    });
    later(() => expire(next), windowMs);
  }

  function advance(nextState: TrainerState, previous: number | null) {
    activeRef.current = null;
    setActiveIndex(null);
    if (isTrainerComplete(nextState)) {
      finish(nextState);
      return;
    }
    later(() => activate(previous), GAP_MS);
  }

  function expire(index: number) {
    if (activeRef.current !== index) return; // already hit in time
    const next = applyTimeout(stateRef.current);
    setBoth(next);
    setFeedback('החמצה — המטרה כבתה');
    advance(next, index);
  }

  function press(index: number) {
    if (phase !== 'playing' || activeRef.current === null) return;
    if (index === activeRef.current) {
      const reactionMs = Date.now() - activatedAtRef.current;
      const next = applyHit(stateRef.current, reactionMs);
      setBoth(next);
      setFeedback(`פגיעה! ${Math.max(0, Math.round(reactionMs))} מ״ש`);
      advance(next, index);
    } else {
      setBoth(applyWrongClick(stateRef.current));
      setFeedback('מטרה שגויה — חפשו את הדולקת');
    }
  }

  function finish(finalState: TrainerState) {
    if (reportedRef.current) return;
    reportedRef.current = true;
    const stats = trainerStats(finalState);
    const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    setSummary(stats);
    setPhase('finished');
    onFinish({
      gameId: game.id,
      difficulty,
      score: stats.score,
      headlineHe: `מאמן התגובה: ${stats.hits}/${TRAINER_ACTIVATIONS} פגיעות`,
      detailHe:
        stats.hits > 0
          ? `ממוצע ${stats.averageMs} מ״ש · המהיר ${stats.fastestMs} מ״ש · דיוק ${stats.accuracyPercent}%`
          : `בלי פגיעות · ${stats.timeouts} החמצות · ${stats.wrongClicks} לחיצות שגויות`,
      durationSeconds: seconds,
      playedAt: Date.now(),
      metrics: {
        activations: stats.activations,
        hits: stats.hits,
        timeouts: stats.timeouts,
        wrongClicks: stats.wrongClicks,
        accuracyPercent: stats.accuracyPercent,
        averageMs: stats.averageMs,
        fastestMs: stats.fastestMs,
      },
    });
  }

  function start() {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    reportedRef.current = false;
    startedAtRef.current = Date.now();
    setBoth(createTrainerState());
    setSummary(null);
    setFeedback('');
    setPhase('playing');
    activate(null);
  }

  if (phase === 'ready') {
    return (
      <View style={styles.wrap}>
        <ReadyCard
          game={game}
          detailHe={`${TRAINER_TARGET_COUNT} מטרות כהות, אחת נדלקת באדום ניאון בכל פעם. לחצו עליה לפני שהטבעת נסגרת — ${TRAINER_ACTIVATIONS} מטרות בסך הכול.`}
          onStart={start}
        />
      </View>
    );
  }

  if (phase === 'finished' && summary) {
    return (
      <View style={styles.wrap}>
        <ResultCard
          score={summary.score}
          xpEarned={xpForSession({
            difficulty,
            metrics: { accuracyPercent: summary.accuracyPercent },
          })}
          stats={[
            {
              label: 'זמן תגובה ממוצע',
              value: summary.hits > 0 ? `${summary.averageMs} מ״ש` : '—',
            },
            {
              label: 'התגובה המהירה',
              value: summary.hits > 0 ? `${summary.fastestMs} מ״ש` : '—',
            },
            { label: 'פגיעות', value: `${summary.hits}/${TRAINER_ACTIVATIONS}` },
            { label: 'החמצות', value: String(summary.timeouts) },
            { label: 'לחיצות שגויות', value: String(summary.wrongClicks) },
            { label: 'דיוק', value: `${summary.accuracyPercent}%` },
          ]}
          onReplay={start}
          onExit={onExit}
        />
      </View>
    );
  }

  const done = activationsDone(state);
  const current = Math.min(done + 1, TRAINER_ACTIVATIONS);

  return (
    <View style={styles.wrap}>
      <LiveStats
        stats={[
          { label: 'מטרה', value: `${current}/${TRAINER_ACTIVATIONS}` },
          { label: 'פגיעות', value: String(state.hits) },
          { label: 'החמצות', value: String(state.timeouts) },
          { label: 'שגויות', value: String(state.wrongClicks) },
        ]}
      />
      <View style={styles.progressTrack}>
        <View
          style={[styles.progressFill, { width: `${(done / TRAINER_ACTIVATIONS) * 100}%` }]}
        />
      </View>

      <Card style={styles.arenaCard}>
        <Text testID="rt-progress" style={styles.progressText}>
          מטרה {current} מתוך {TRAINER_ACTIVATIONS}
        </Text>
        <View style={styles.grid}>
          {TARGETS.map((index) => (
            <Target
              key={index}
              index={index}
              active={activeIndex === index}
              windowMs={windowMs}
              activationKey={done}
              onPress={press}
            />
          ))}
        </View>
        <Text testID="rt-feedback" style={styles.feedbackText}>
          {feedback || 'לחצו על המטרה הדולקת'}
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.pill, backgroundColor: ARENA.orange },
  arenaCard: {
    gap: spacing.lg,
    backgroundColor: ARENA.background,
    borderColor: ARENA.inactiveBorder,
    paddingVertical: spacing.xl,
  },
  progressText: {
    color: ARENA.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  grid: {
    direction: 'ltr',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
  },
  targetCell: {
    width: '25%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  target: {
    width: '68%',
    aspectRatio: 1,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetInactive: {
    backgroundColor: ARENA.inactive,
    borderWidth: 2,
    borderColor: ARENA.inactiveBorder,
    // Slight emboss: light top edge, dark bottom edge.
    borderTopColor: '#27508C',
    borderBottomColor: '#050F24',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 3,
  },
  targetActive: {
    backgroundColor: ARENA.neon,
    borderWidth: 2,
    borderColor: ARENA.orange,
    shadowColor: ARENA.neon,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 18,
    elevation: 8,
  },
  targetCore: {
    width: '38%',
    aspectRatio: 1,
    borderRadius: radius.pill,
    backgroundColor: '#FFE9E6',
  },
  countdownRing: {
    position: 'absolute',
    width: '86%',
    aspectRatio: 1,
    borderRadius: radius.pill,
    borderWidth: 4,
    borderColor: ARENA.orange,
    borderTopColor: 'transparent',
    backgroundColor: ARENA.neonSoft,
  },
  feedbackText: {
    color: ARENA.muted,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    minHeight: 22,
  },
});
