import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import { xpForSession } from '../../services/engagement';
import { formatClock, formatDurationHe } from '../../services/format';
import {
  SUDOKU_MAX_HINTS,
  boxOf,
  colOf,
  createSudokuState,
  eraseCell,
  generatePuzzle,
  placeDigit,
  remainingCells,
  restartSudoku,
  rowOf,
  sudokuAccuracy,
  sudokuScore,
  sudokuStats,
  toggleNote,
  useHint,
  wrongCells,
  type SudokuState,
} from '../../services/sudoku-game';
import { useAppState } from '../../store/app-context';
import type { DifficultyId, GameDefinition, GameResult } from '../../types/game';
import { Card, Chip, PrimaryButton } from '../ui';
import { LiveStats, ReadyCard } from './GameShell';

type Phase = 'ready' | 'playing' | 'finished';

const DIFFICULTY_LABEL: Record<DifficultyId, string> = {
  easy: 'קל',
  medium: 'בינוני',
  hard: 'קשה',
};

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Sudoku (Phase 11): a genuine generated puzzle with a unique solution,
 * notes mode, limited hints, mistake tracking and a timer — in the app's
 * existing design language. All rules live in services/sudoku-game.ts;
 * this component only renders state and forwards input. Difficulty is
 * chosen on the game detail screen and can be re-picked on the ready
 * card before starting; the header stays in sync via onDifficultyChange.
 */
export function SudokuGame({
  game,
  difficulty,
  onFinish,
  onExit,
  onDifficultyChange,
}: {
  game: GameDefinition;
  difficulty: DifficultyId;
  onFinish: (result: GameResult) => void;
  onExit: () => void;
  onDifficultyChange?: (difficulty: DifficultyId) => void;
}) {
  const { sessions } = useAppState();
  const stats = sudokuStats(sessions);
  const [phase, setPhase] = useState<Phase>('ready');
  const [chosen, setChosen] = useState<DifficultyId>(difficulty);
  const [state, setState] = useState<SudokuState | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [notesMode, setNotesMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [finalSeconds, setFinalSeconds] = useState(0);

  const startedAtRef = useRef(0);
  const reportedRef = useRef(false);

  // Timer: starts when a puzzle begins, stops on victory.
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [phase]);

  function pickDifficulty(next: DifficultyId) {
    setChosen(next);
    onDifficultyChange?.(next);
  }

  function start(nextDifficulty: DifficultyId = chosen) {
    const puzzle = generatePuzzle(nextDifficulty);
    const fresh = createSudokuState(puzzle);
    reportedRef.current = false;
    startedAtRef.current = Date.now();
    setState(fresh);
    setSelected(fresh.values.findIndex((value) => value === 0));
    setNotesMode(false);
    setElapsed(0);
    setFeedback('');
    setPhase('playing');
  }

  function finish(finalState: SudokuState) {
    if (reportedRef.current) return; // victory is recorded exactly once
    reportedRef.current = true;
    const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const score = sudokuScore({
      difficulty: finalState.difficulty,
      seconds,
      mistakes: finalState.mistakes,
      hintsUsed: finalState.hintsUsed,
    });
    setFinalSeconds(seconds);
    setPhase('finished');
    onFinish({
      gameId: game.id,
      difficulty: finalState.difficulty,
      score,
      headlineHe: `סודוקו ${DIFFICULTY_LABEL[finalState.difficulty]} הושלם`,
      detailHe: `${formatDurationHe(seconds)} · ${finalState.mistakes} טעויות · ${finalState.hintsUsed} רמזים`,
      durationSeconds: seconds,
      playedAt: Date.now(),
      metrics: {
        solveSeconds: seconds,
        mistakes: finalState.mistakes,
        hintsUsed: finalState.hintsUsed,
        givens: finalState.givens.filter((value) => value !== 0).length,
        accuracyPercent: sudokuAccuracy(finalState),
      },
    });
  }

  function apply(next: SudokuState) {
    setState(next);
    if (next.completed) finish(next);
  }

  function pressDigit(digit: number) {
    if (!state || selected === null || phase !== 'playing') return;
    if (state.givens[selected] !== 0) {
      setFeedback('אי אפשר לשנות מספר נתון');
      return;
    }
    if (notesMode) {
      apply(toggleNote(state, selected, digit));
      setFeedback('');
      return;
    }
    const next = placeDigit(state, selected, digit);
    if (next.mistakes > state.mistakes) {
      setFeedback('טעות — הספרה הזו לא שייכת כאן');
    } else if (next !== state) {
      setFeedback('');
    }
    apply(next);
  }

  function pressErase() {
    if (!state || selected === null) return;
    apply(eraseCell(state, selected));
    setFeedback('');
  }

  function pressHint() {
    if (!state) return;
    if (state.hintsUsed >= SUDOKU_MAX_HINTS) {
      setFeedback('נגמרו הרמזים לחידה הזו');
      return;
    }
    const next = useHint(state, selected ?? undefined);
    if (next !== state) {
      setFeedback(`רמז: נותרו ${SUDOKU_MAX_HINTS - next.hintsUsed} רמזים`);
      apply(next);
    }
  }

  function pressRestart() {
    if (!state) return;
    reportedRef.current = false;
    startedAtRef.current = Date.now();
    const fresh = restartSudoku(state);
    setState(fresh);
    setSelected(fresh.values.findIndex((value) => value === 0));
    setElapsed(0);
    setFeedback('החידה אותחלה');
    setPhase('playing');
  }

  if (phase === 'ready') {
    return (
      <View style={styles.wrap}>
        <ReadyCard
          game={game}
          detailHe="חידת סודוקו אמיתית עם פתרון יחיד, שנוצרת מחדש בכל משחק. בחרו דרגת קושי והתחילו — השעון מתחיל עם החידה."
          onStart={() => start()}
        />
        <Card style={styles.readyExtra}>
          <Text style={styles.readyExtraTitle}>דרגת קושי</Text>
          <View style={styles.chips}>
            {game.difficulties.map((option) => (
              <Chip
                key={option.id}
                label={`${option.labelHe} · ${option.detailHe}`}
                selected={chosen === option.id}
                onPress={() => pickDifficulty(option.id)}
              />
            ))}
          </View>
          {stats.completed > 0 ? (
            <View style={styles.statsBlock}>
              <Text style={styles.readyExtraTitle}>הסטטיסטיקה שלי</Text>
              <Text testID="sudoku-stats" style={styles.statsText}>
                הושלמו {stats.completed} חידות · זמן ממוצע {formatClock(stats.averageSeconds)} ·
                טעויות בסך הכול {stats.totalMistakes} · רמזים בממוצע {stats.averageHints}
              </Text>
              <Text style={styles.statsText}>
                שיאים:{' '}
                {(['easy', 'medium', 'hard'] as DifficultyId[])
                  .map(
                    (id) =>
                      `${DIFFICULTY_LABEL[id]} ${
                        stats.bestSecondsByDifficulty[id] === null
                          ? '—'
                          : formatClock(stats.bestSecondsByDifficulty[id] as number)
                      }`,
                  )
                  .join(' · ')}
              </Text>
            </View>
          ) : (
            <Text style={styles.statsText}>
              עדיין לא הושלמו חידות — הסטטיסטיקה תיבנה מהמשחקים שלכם.
            </Text>
          )}
        </Card>
      </View>
    );
  }

  if (phase === 'finished' && state) {
    const score = sudokuScore({
      difficulty: state.difficulty,
      seconds: finalSeconds,
      mistakes: state.mistakes,
      hintsUsed: state.hintsUsed,
    });
    return (
      <View style={styles.wrap}>
        <VictoryCard
          score={score}
          xpEarned={xpForSession({
            difficulty: state.difficulty,
            metrics: { accuracyPercent: sudokuAccuracy(state) },
          })}
          stats={[
            { label: 'זמן', value: formatClock(finalSeconds) },
            { label: 'דרגת קושי', value: DIFFICULTY_LABEL[state.difficulty] },
            { label: 'טעויות', value: String(state.mistakes) },
            { label: 'רמזים', value: `${state.hintsUsed}/${SUDOKU_MAX_HINTS}` },
          ]}
          onNewPuzzle={() => start(state.difficulty)}
          onExitToGames={() => router.replace('/games')}
          onExit={onExit}
        />
      </View>
    );
  }

  if (!state) return null;

  const wrong = wrongCells(state);
  const selectedValue = selected === null ? 0 : state.values[selected];
  const placedCount = (digit: number) =>
    state.values.filter((value) => value === digit).length;

  return (
    <View style={styles.wrap}>
      <LiveStats
        stats={[
          { label: 'זמן', value: formatClock(elapsed) },
          { label: 'טעויות', value: String(state.mistakes) },
          { label: 'רמזים', value: `${SUDOKU_MAX_HINTS - state.hintsUsed} נותרו` },
          { label: 'נשארו', value: String(remainingCells(state)) },
        ]}
      />

      <Card style={styles.boardCard}>
        <View testID="sudoku-board" style={styles.board}>
          {state.values.map((value, index) => {
            const isGiven = state.givens[index] !== 0;
            const isSelected = selected === index;
            const isPeer =
              selected !== null &&
              !isSelected &&
              (rowOf(index) === rowOf(selected) ||
                colOf(index) === colOf(selected) ||
                boxOf(index) === boxOf(selected));
            const isSameNumber =
              selectedValue !== 0 && value === selectedValue && !isSelected;
            const isWrong = wrong.has(index);
            return (
              <Pressable
                key={index}
                testID={`sudoku-cell-${index}`}
                accessibilityRole="button"
                accessibilityLabel={`שורה ${rowOf(index) + 1} עמודה ${colOf(index) + 1} ${
                  value === 0 ? 'ריק' : isGiven ? `נתון ${value}` : `הוזן ${value}`
                }`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => setSelected(index)}
                style={[
                  styles.cell,
                  colOf(index) % 3 === 2 && colOf(index) < 8 ? styles.cellBoxRight : null,
                  rowOf(index) % 3 === 2 && rowOf(index) < 8 ? styles.cellBoxBottom : null,
                  isPeer ? styles.cellPeer : null,
                  isSameNumber ? styles.cellSameNumber : null,
                  isSelected ? styles.cellSelected : null,
                  isWrong ? styles.cellWrong : null,
                ]}>
                {value !== 0 ? (
                  <Text
                    style={[
                      styles.cellText,
                      isGiven ? styles.cellGiven : styles.cellUser,
                      state.hinted[index] ? styles.cellHinted : null,
                      isWrong ? styles.cellWrongText : null,
                    ]}>
                    {value}
                  </Text>
                ) : state.notes[index].length > 0 ? (
                  <View style={styles.notesGrid}>
                    {DIGITS.map((digit) => (
                      <Text key={digit} style={styles.noteText}>
                        {state.notes[index].includes(digit) ? digit : ' '}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <Text testID="sudoku-feedback" style={styles.feedback}>
          {feedback ||
            (notesMode
              ? 'מצב הערות: הספרות ייכנסו כמועמדות קטנות'
              : 'בחרו תא ולחצו על ספרה')}
        </Text>
      </Card>

      <View style={styles.pad}>
        {DIGITS.map((digit) => {
          const done = placedCount(digit) >= 9;
          return (
            <Pressable
              key={digit}
              testID={`sudoku-digit-${digit}`}
              accessibilityRole="button"
              accessibilityLabel={`ספרה ${digit}`}
              disabled={done && !notesMode}
              onPress={() => pressDigit(digit)}
              style={({ pressed }) => [
                styles.padButton,
                notesMode ? styles.padButtonNotes : null,
                done && !notesMode ? styles.padButtonDone : null,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.padText, notesMode ? styles.padTextNotes : null]}>
                {digit}
              </Text>
              <Text style={styles.padRemaining}>{Math.max(0, 9 - placedCount(digit))}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.controls}>
        <ControlButton
          testID="sudoku-notes-toggle"
          icon="pencil-outline"
          label={notesMode ? 'הערות: פעיל' : 'הערות'}
          active={notesMode}
          onPress={() => setNotesMode((value) => !value)}
        />
        <ControlButton
          testID="sudoku-erase"
          icon="backspace-outline"
          label="מחיקה"
          onPress={pressErase}
        />
        <ControlButton
          testID="sudoku-hint"
          icon="bulb-outline"
          label={`רמז (${SUDOKU_MAX_HINTS - state.hintsUsed})`}
          onPress={pressHint}
        />
        <ControlButton
          testID="sudoku-restart"
          icon="refresh-outline"
          label="אתחול"
          onPress={pressRestart}
        />
        <ControlButton
          testID="sudoku-new"
          icon="shuffle-outline"
          label="חידה חדשה"
          onPress={() => start(state.difficulty)}
        />
      </View>
    </View>
  );
}

function ControlButton({
  testID,
  icon,
  label,
  active,
  onPress,
}: {
  testID: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active) }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.controlButton,
        active ? styles.controlButtonActive : null,
        pressed && styles.pressed,
      ]}>
      <Ionicons name={icon} size={20} color={active ? colors.text : colors.accent} />
      <Text style={[styles.controlLabel, active ? styles.controlLabelActive : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Victory screen in the ResultCard spirit, with Sudoku's own stats. */
function VictoryCard({
  score,
  xpEarned,
  stats,
  onNewPuzzle,
  onExitToGames,
  onExit,
}: {
  score: number;
  xpEarned: number;
  stats: { label: string; value: string }[];
  onNewPuzzle: () => void;
  onExitToGames: () => void;
  onExit: () => void;
}) {
  const pop = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
  }, [pop]);
  return (
    <Card style={styles.victoryCard}>
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Ionicons name="trophy" size={48} color="#FFC24D" />
      </Animated.View>
      <Text testID="sudoku-victory" style={styles.victoryTitle}>
        פתרתם את החידה!
      </Text>
      <Text style={styles.scoreValue}>{score}</Text>
      <Text style={styles.scoreLabel}>נקודות</Text>
      <Text style={styles.xpEarned}>+{xpEarned} נקודות ניסיון</Text>
      <View style={styles.statsGrid}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.statBox}>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.memoryNote}>
        התוצאה נשמרה במכשיר ותופיע בהיסטוריית האימונים ובסטטיסטיקת הסודוקו.
      </Text>
      <PrimaryButton label="חידה חדשה" icon="refresh" onPress={onNewPuzzle} />
      <Pressable
        accessibilityRole="button"
        onPress={onExitToGames}
        style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
        <Text style={styles.secondaryButtonText}>חזרה למשחקים</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={onExit}
        style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
        <Text style={styles.secondaryButtonText}>חזרה לפרטי המשחק</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  pressed: { opacity: 0.75 },
  readyExtra: { gap: spacing.md },
  readyExtraTitle: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  statsBlock: { gap: spacing.xs },
  statsText: { color: colors.textMuted, fontSize: 14, lineHeight: 21, textAlign: 'right' },
  boardCard: { gap: spacing.md, paddingVertical: spacing.lg, alignItems: 'center' },
  board: {
    direction: 'ltr',
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    maxWidth: 400,
    aspectRatio: 1,
    borderWidth: 2.5,
    borderColor: colors.textMuted,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  cell: {
    width: '11.111%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 0.5,
    borderBottomWidth: 0.5,
    borderColor: colors.border,
  },
  cellBoxRight: { borderRightWidth: 2, borderRightColor: colors.textMuted },
  cellBoxBottom: { borderBottomWidth: 2, borderBottomColor: colors.textMuted },
  cellPeer: { backgroundColor: colors.surfaceRaised },
  cellSameNumber: { backgroundColor: 'rgba(56, 189, 248, 0.28)' },
  cellSelected: { backgroundColor: 'rgba(109, 94, 252, 0.45)' },
  cellWrong: { backgroundColor: colors.highlightSoft },
  cellText: { fontSize: 20, fontWeight: '700' },
  cellGiven: { color: colors.text, fontWeight: '800' },
  cellUser: { color: '#38BDF8' },
  cellHinted: { color: '#FFC24D' },
  cellWrongText: { color: colors.highlight },
  notesGrid: {
    direction: 'ltr',
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '92%',
    height: '92%',
  },
  noteText: {
    width: '33.333%',
    height: '33.333%',
    fontSize: 10,
    lineHeight: 12,
    textAlign: 'center',
    color: colors.textMuted,
    fontWeight: '600',
  },
  feedback: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    minHeight: 20,
  },
  pad: {
    direction: 'ltr',
    flexDirection: 'row',
    gap: spacing.xs,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 400,
  },
  padButton: {
    flex: 1,
    aspectRatio: 0.82,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padButtonNotes: { borderColor: colors.accent, borderStyle: 'dashed' },
  padButtonDone: { opacity: 0.35 },
  padText: { color: colors.text, fontSize: 22, fontWeight: '800' },
  padTextNotes: { color: colors.accent, fontSize: 17 },
  padRemaining: { color: colors.textFaint, fontSize: 10, fontWeight: '600' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  controlButton: {
    flexGrow: 1,
    flexBasis: '18%',
    minWidth: 64,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  controlButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  controlLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  controlLabelActive: { color: colors.text },
  victoryCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  victoryTitle: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  scoreValue: { color: colors.accent, fontSize: 52, fontWeight: '800', textAlign: 'center' },
  scoreLabel: { color: colors.textMuted, fontSize: 14, fontWeight: '600', marginTop: -6 },
  xpEarned: { color: colors.highlight, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
    alignSelf: 'stretch',
    marginVertical: spacing.md,
  },
  statBox: {
    minWidth: '28%',
    flexGrow: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  statValue: { color: colors.text, fontSize: 19, fontWeight: '800', textAlign: 'center' },
  statLabel: { color: colors.textMuted, fontSize: 12, textAlign: 'center' },
  memoryNote: {
    color: colors.textFaint,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  secondaryButton: { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  secondaryButtonText: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
});
