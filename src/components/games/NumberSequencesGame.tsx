import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import { Card, PrimaryButton } from '../ui';
import { xpForSession } from '../../services/engagement';
import { formatClock, formatDurationHe } from '../../services/format';
import {
  SEQUENCE_QUESTION_COUNT,
  generateSequenceSession,
  sequenceQuestionScore,
  type SequenceQuestion,
} from '../../services/sequences-game';
import type { DifficultyId, GameDefinition, GameResult } from '../../types/game';
import { LiveStats, ReadyCard, ResultCard } from './GameShell';

type Phase = 'ready' | 'playing' | 'finished';

export function NumberSequencesGame({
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
  const totalQuestions = SEQUENCE_QUESTION_COUNT[difficulty];
  const [phase, setPhase] = useState<Phase>('ready');
  const [questions, setQuestions] = useState<SequenceQuestion[]>(() =>
    generateSequenceSession(difficulty),
  );
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const startedAtRef = useRef(0);
  const questionStartedAtRef = useRef(0);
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
    setQuestions(generateSequenceSession(difficulty));
    setIndex(0);
    setSelected(null);
    setCorrectCount(0);
    setScore(0);
    setElapsed(0);
    reportedRef.current = false;
    startedAtRef.current = Date.now();
    questionStartedAtRef.current = Date.now();
    setPhase('playing');
  }

  const question = questions[index];

  function choose(option: number) {
    if (phase !== 'playing' || selected !== null || !question) return;
    const seconds = (Date.now() - questionStartedAtRef.current) / 1000;
    const correct = option === question.answer;
    setSelected(option);
    if (correct) setCorrectCount((count) => count + 1);
    setScore((current) => current + sequenceQuestionScore(correct, seconds));
  }

  function next() {
    if (index + 1 >= questions.length) {
      const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      setElapsed(seconds);
      setPhase('finished');
      if (!reportedRef.current) {
        reportedRef.current = true;
        onFinish({
          gameId: game.id,
          difficulty,
          score,
          headlineHe: `ניקוד ${score}`,
          detailHe: `${correctCount}/${questions.length} נכונות · ${formatDurationHe(seconds)}`,
          durationSeconds: seconds,
          playedAt: Date.now(),
          metrics: {
            questions: questions.length,
            correct: correctCount,
            accuracyPercent: Math.round((correctCount / questions.length) * 100),
          },
        });
      }
      return;
    }
    setIndex(index + 1);
    setSelected(null);
    questionStartedAtRef.current = Date.now();
  }

  if (phase === 'ready') {
    return (
      <ReadyCard
        game={game}
        detailHe={`${totalQuestions} שאלות · גלו את החוקיות ובחרו את המספר החסר`}
        onStart={start}
      />
    );
  }

  if (phase === 'finished') {
    const accuracy = Math.round((correctCount / questions.length) * 100);
    const avgSeconds = elapsed / questions.length;
    return (
      <ResultCard
        score={score}
        xpEarned={xpForSession({
          difficulty,
          metrics: { accuracyPercent: accuracy },
        })}
        stats={[
          { label: 'תשובות נכונות', value: `${correctCount}/${questions.length}` },
          { label: 'דיוק', value: `${accuracy}%` },
          { label: 'זמן כולל', value: formatClock(elapsed) },
          { label: 'ממוצע לשאלה', value: `${avgSeconds.toFixed(1)} שנ׳` },
        ]}
        onReplay={start}
        onExit={onExit}
      />
    );
  }

  if (!question) return null;
  const answered = selected !== null;
  const wasCorrect = selected === question.answer;

  return (
    <View style={styles.wrap}>
      <LiveStats
        stats={[
          { label: 'שאלה', value: `${index + 1}/${questions.length}` },
          { label: 'ניקוד', value: String(score) },
          { label: 'נכונות', value: String(correctCount) },
          { label: 'זמן', value: formatClock(elapsed) },
        ]}
      />

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${((index + (answered ? 1 : 0)) / questions.length) * 100}%` },
          ]}
        />
      </View>

      <Card style={styles.questionCard}>
        <Text style={styles.questionTitle}>מה המספר החסר?</Text>
        {/* Sequences read left-to-right mathematically, even in the RTL UI. */}
        <View style={styles.sequenceRow}>
          {question.sequence.map((value, position) => (
            <View
              key={position}
              style={[styles.term, value === null && styles.termMissing]}>
              <Text style={[styles.termText, value === null && styles.termMissingText]}>
                {value === null ? (answered ? question.answer : '?') : value}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <View style={styles.optionsGrid}>
        {question.options.map((option) => {
          const isAnswer = option === question.answer;
          const isSelected = option === selected;
          return (
            <View key={option} style={styles.optionCell}>
              <Pressable
                testID={`sequence-option-${option}`}
                accessibilityRole="button"
                accessibilityLabel={`אפשרות ${option}`}
                accessibilityState={{ selected: isSelected, disabled: answered }}
                disabled={answered}
                onPress={() => choose(option)}
                style={({ pressed }) => [
                  styles.option,
                  answered && isAnswer && styles.optionCorrect,
                  answered && isSelected && !isAnswer && styles.optionWrong,
                  pressed && !answered && styles.pressed,
                ]}>
                <Text style={styles.optionText}>{option}</Text>
                {answered && isAnswer ? (
                  <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
                ) : null}
                {answered && isSelected && !isAnswer ? (
                  <Ionicons name="close-circle" size={20} color={colors.highlight} />
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>

      {answered ? (
        <Card style={[styles.feedback, wasCorrect ? styles.feedbackCorrect : styles.feedbackWrong]}>
          <Text style={styles.feedbackTitle}>
            {wasCorrect ? 'נכון מאוד!' : `לא בדיוק — התשובה היא ${question.answer}`}
          </Text>
          <Text style={styles.feedbackText}>
            {question.patternHe}: {question.explanationHe}
          </Text>
          <PrimaryButton
            label={index + 1 >= questions.length ? 'לתוצאות' : 'השאלה הבאה'}
            icon="arrow-back"
            onPress={next}
          />
        </Card>
      ) : (
        <Text style={styles.hint}>התבוננו בסדרה, זהו את החוקיות ובחרו תשובה.</Text>
      )}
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
  progressFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.highlight },
  questionCard: { alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xl },
  questionTitle: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  sequenceRow: {
    direction: 'ltr',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  term: {
    minWidth: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
  },
  termMissing: {
    backgroundColor: colors.highlightSoft,
    borderWidth: 1,
    borderColor: colors.highlight,
  },
  termText: { color: colors.text, fontSize: 22, fontWeight: '800' },
  termMissingText: { color: colors.highlight },
  optionsGrid: { direction: 'ltr', flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  optionCell: { width: '50%', padding: spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionCorrect: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  optionWrong: { borderColor: colors.highlight, backgroundColor: colors.highlightSoft },
  optionText: { color: colors.text, fontSize: 22, fontWeight: '800' },
  pressed: { opacity: 0.8 },
  feedback: { gap: spacing.md },
  feedbackCorrect: { borderColor: colors.accent },
  feedbackWrong: { borderColor: colors.highlight },
  feedbackTitle: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'right' },
  feedbackText: { color: colors.textMuted, fontSize: 15, lineHeight: 22, textAlign: 'right' },
  hint: { color: colors.textFaint, fontSize: 13, textAlign: 'center' },
});
