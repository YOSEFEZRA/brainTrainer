import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import { xpForSession } from '../../services/engagement';
import {
  STROOP_CONFIG,
  generateStroopTrial,
  stroopColorsFor,
  stroopTrialScore,
  summarizeStroop,
  type StroopAnswer,
  type StroopSummary,
  type StroopTrial,
} from '../../services/stroop-game';
import type { DifficultyId, GameDefinition, GameResult } from '../../types/game';
import { Card } from '../ui';
import { LiveStats, ReadyCard, ResultCard } from './GameShell';

type Phase = 'ready' | 'playing' | 'finished';

/** How long the correct/wrong flash stays before the next trial. */
const FEEDBACK_MS = 320;

export function StroopGame({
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
  const config = STROOP_CONFIG[difficulty];
  const options = stroopColorsFor(difficulty);
  const [phase, setPhase] = useState<Phase>('ready');
  const [trial, setTrial] = useState<StroopTrial | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(config.durationSeconds);
  const [summary, setSummary] = useState<StroopSummary | null>(null);

  const answersRef = useRef<StroopAnswer[]>([]);
  const streakRef = useRef(0);
  const trialShownAtRef = useRef(0);
  const endsAtRef = useRef(0);
  const reportedRef = useRef(false);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(() => {
      const left = Math.ceil((endsAtRef.current - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, left));
      if (left <= 0) finish();
    }, 100);
    return () => clearInterval(timer);
    // finish is stable enough via refs; re-subscribing per render is waste.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function start() {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    answersRef.current = [];
    streakRef.current = 0;
    reportedRef.current = false;
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setSummary(null);
    setPickedId(null);
    setSecondsLeft(config.durationSeconds);
    endsAtRef.current = Date.now() + config.durationSeconds * 1000;
    trialShownAtRef.current = Date.now();
    setTrial(generateStroopTrial(difficulty));
    setPhase('playing');
  }

  function finish() {
    if (reportedRef.current) return;
    reportedRef.current = true;
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    const result = summarizeStroop(answersRef.current);
    setSummary(result);
    setSecondsLeft(0);
    setPhase('finished');
    onFinish({
      gameId: game.id,
      difficulty,
      score: result.score,
      headlineHe: `ניקוד ${result.score}`,
      detailHe: `${result.correct}/${result.trials} נכונות · דיוק ${result.accuracyPercent}% · חציון ${result.medianMs} מ״ש`,
      durationSeconds: config.durationSeconds,
      playedAt: Date.now(),
      metrics: {
        trials: result.trials,
        correct: result.correct,
        accuracyPercent: result.accuracyPercent,
        medianMs: result.medianMs,
        bestStreak: result.bestStreak,
        incongruentTrials: result.incongruentTrials,
        incongruentAccuracyPercent: result.incongruentAccuracyPercent,
      },
    });
  }

  function choose(colorId: string) {
    if (phase !== 'playing' || !trial || pickedId !== null) return;
    if (Date.now() >= endsAtRef.current) {
      finish();
      return;
    }
    const correct = colorId === trial.inkColorId;
    const ms = Math.max(0, Date.now() - trialShownAtRef.current);
    answersRef.current = [
      ...answersRef.current,
      { correct, ms, congruent: trial.congruent },
    ];
    setScore((current) => current + stroopTrialScore(correct, streakRef.current));
    if (correct) setCorrectCount((count) => count + 1);
    streakRef.current = correct ? streakRef.current + 1 : 0;
    setStreak(streakRef.current);
    setPickedId(colorId);

    feedbackTimerRef.current = setTimeout(() => {
      if (Date.now() >= endsAtRef.current) {
        finish();
        return;
      }
      setPickedId(null);
      trialShownAtRef.current = Date.now();
      setTrial((previous) => generateStroopTrial(difficulty, Math.random, previous));
    }, FEEDBACK_MS);
  }

  if (phase === 'ready') {
    return (
      <ReadyCard
        game={game}
        detailHe={`${config.durationSeconds} שניות · ${options.length} צבעים · לחצו על צבע הדיו, לא על המילה`}
        onStart={start}
      />
    );
  }

  if (phase === 'finished' && summary) {
    return (
      <ResultCard
        score={summary.score}
        xpEarned={xpForSession({
          difficulty,
          metrics: { accuracyPercent: summary.accuracyPercent },
        })}
        stats={[
          { label: 'תשובות נכונות', value: `${summary.correct}/${summary.trials}` },
          { label: 'דיוק', value: `${summary.accuracyPercent}%` },
          { label: 'חציון תגובה', value: `${summary.medianMs} מ״ש` },
          { label: 'רצף מיטבי', value: String(summary.bestStreak) },
          {
            label: 'דיוק במבלבלים',
            value:
              summary.incongruentTrials > 0
                ? `${summary.incongruentAccuracyPercent}%`
                : '—',
          },
        ]}
        onReplay={start}
        onExit={onExit}
      />
    );
  }

  if (!trial) return null;
  const word = options.find((color) => color.id === trial.wordColorId);
  const ink = options.find((color) => color.id === trial.inkColorId);
  const answered = pickedId !== null;
  const wasCorrect = pickedId === trial.inkColorId;

  return (
    <View style={styles.wrap}>
      <LiveStats
        stats={[
          { label: 'זמן נותר', value: `${secondsLeft}` },
          { label: 'ניקוד', value: String(score) },
          { label: 'נכונות', value: String(correctCount) },
          { label: 'רצף', value: String(streak) },
        ]}
      />

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${(secondsLeft / config.durationSeconds) * 100}%` },
          ]}
        />
      </View>

      <Card
        style={[
          styles.stimulusCard,
          answered && (wasCorrect ? styles.stimulusCorrect : styles.stimulusWrong),
        ]}>
        <Text style={styles.prompt}>לחצו על צבע הדיו — לא על המילה</Text>
        <Text
          testID="stroop-word"
          accessibilityLabel={`המילה ${word?.nameHe}`}
          style={[styles.word, { color: ink?.hex }]}>
          {word?.nameHe}
        </Text>
        <Text style={styles.feedbackText}>
          {answered ? (wasCorrect ? 'נכון!' : `טעות — הדיו היה ${ink?.nameHe}`) : ' '}
        </Text>
      </Card>

      <View style={styles.optionsGrid}>
        {options.map((color) => {
          const isAnswer = color.id === trial.inkColorId;
          const isPicked = color.id === pickedId;
          return (
            <View key={color.id} style={styles.optionCell}>
              <Pressable
                testID={`stroop-option-${color.id}`}
                accessibilityRole="button"
                accessibilityLabel={`צבע ${color.nameHe}`}
                accessibilityState={{ selected: isPicked, disabled: answered }}
                disabled={answered}
                onPress={() => choose(color.id)}
                style={({ pressed }) => [
                  styles.option,
                  { backgroundColor: color.hex },
                  answered && isAnswer && styles.optionAnswer,
                  answered && isPicked && !isAnswer && styles.optionWrong,
                  pressed && !answered && styles.pressed,
                ]}>
                <Text style={[styles.optionText, { color: color.textOn }]}>
                  {color.nameHe}
                </Text>
                {answered && isAnswer ? (
                  <Ionicons name="checkmark-circle" size={22} color={color.textOn} />
                ) : null}
                {answered && isPicked && !isAnswer ? (
                  <Ionicons name="close-circle" size={22} color={color.textOn} />
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>

      <Text style={styles.note}>
        הכפתורים מסומנים בשם הצבע, אבל המשחק עצמו דורש הבחנה בין צבעים.
      </Text>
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
  progressFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
  stimulusCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  stimulusCorrect: { borderColor: colors.accent },
  stimulusWrong: { borderColor: colors.highlight },
  prompt: { color: colors.textMuted, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  word: { fontSize: 64, fontWeight: '900', textAlign: 'center', lineHeight: 76 },
  feedbackText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    minHeight: 22,
  },
  optionsGrid: { direction: 'ltr', flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  optionCell: { width: '50%', padding: spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  optionAnswer: { borderColor: colors.text },
  optionWrong: { opacity: 0.55 },
  optionText: { fontSize: 22, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  note: { color: colors.textFaint, fontSize: 12, textAlign: 'center' },
});
