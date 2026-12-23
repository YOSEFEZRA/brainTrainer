import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import {
  CODE_LENGTH,
  codeBreakerScore,
  codeBreakerStats,
  evaluateGuess,
  generateSecretCode,
  isValidGuess,
  isWinningFeedback,
  performanceLevel,
  type CodeGuess,
  type DigitFeedback,
} from '../../services/code-breaker-game';
import { xpForSession } from '../../services/engagement';
import { formatClock } from '../../services/format';
import { useAppState } from '../../store/app-context';
import type { DifficultyId, GameDefinition, GameResult } from '../../types/game';
import { Card, PrimaryButton } from '../ui';
import { LiveStats, ReadyCard } from './GameShell';

type Phase = 'ready' | 'playing' | 'finished';

/** Neon hacking palette for this game (dark base comes from the theme). */
const NEON = {
  green: '#2BFF88',
  blue: '#38BDF8',
  yellow: '#FFD93D',
  red: '#FF4D6D',
  panel: '#0A1626',
} as const;

const FEEDBACK_STYLE: Record<DigitFeedback, { color: string; labelHe: string }> = {
  green: { color: NEON.green, labelHe: 'ירוק — ספרה נכונה במקום הנכון' },
  yellow: { color: NEON.yellow, labelHe: 'צהוב — הספרה בקוד, במקום אחר' },
  red: { color: NEON.red, labelHe: 'אדום — הספרה לא בקוד' },
};

const KEYPAD_ROWS: number[][] = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];

interface FinishedSummary {
  attempts: number;
  seconds: number;
  score: number;
  secret: number[];
}

/** A digit that pops in when it appears (selection / reveal animation). */
function PopDigit({ digit, color, size = 34 }: { digit: number; color: string; size?: number }) {
  const scale = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
  }, [digit, scale]);
  return (
    <Animated.Text
      style={[styles.slotDigit, { color, fontSize: size, transform: [{ scale }] }]}>
      {digit}
    </Animated.Text>
  );
}

/** One history cell: digit + colored feedback dot, revealed with a stagger. */
function FeedbackCell({
  digit,
  feedback,
  attempt,
  position,
  animate,
}: {
  digit: number;
  feedback: DigitFeedback;
  attempt: number;
  position: number;
  animate: boolean;
}) {
  const progress = useRef(new Animated.Value(animate ? 0 : 1)).current;
  useEffect(() => {
    if (!animate) return;
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      delay: position * 130,
      useNativeDriver: true,
    }).start();
  }, [animate, position, progress]);
  const { color, labelHe } = FEEDBACK_STYLE[feedback];
  return (
    <Animated.View
      testID={`cb-cell-${attempt}-${position}`}
      accessibilityLabel={`ספרה ${digit}: ${labelHe}`}
      style={[
        styles.historyCell,
        { borderColor: color, opacity: progress },
        {
          transform: [
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
          ],
        },
      ]}>
      <Text style={[styles.historyDigit, { color }]}>{digit}</Text>
      <View style={[styles.feedbackDot, { backgroundColor: color }]} />
    </Animated.View>
  );
}

/** Pulsing glow ring behind the revealed code on a win. */
function WinGlow({ children }: { children: React.ReactNode }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View
      style={[
        styles.winGlow,
        {
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }),
          transform: [
            { scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) },
          ],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

export function CodeBreakerGame({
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
  const { sessions } = useAppState();
  const stats = codeBreakerStats(sessions);

  const [phase, setPhase] = useState<Phase>('ready');
  const [guess, setGuess] = useState<(number | null)[]>(Array(CODE_LENGTH).fill(null));
  const [history, setHistory] = useState<CodeGuess[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [summary, setSummary] = useState<FinishedSummary | null>(null);

  const secretRef = useRef<number[]>([]);
  const startedAtRef = useRef(0);
  const reportedRef = useRef(false);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 250);
    return () => clearInterval(timer);
  }, [phase]);

  function start() {
    secretRef.current = generateSecretCode();
    startedAtRef.current = Date.now();
    reportedRef.current = false;
    setGuess(Array(CODE_LENGTH).fill(null));
    setHistory([]);
    setElapsed(0);
    setSummary(null);
    setPhase('playing');
  }

  function pickDigit(digit: number) {
    if (phase !== 'playing' || guess.includes(digit)) return;
    const slot = guess.indexOf(null);
    if (slot === -1) return;
    const next = [...guess];
    next[slot] = digit;
    setGuess(next);
  }

  function clearSlot(index: number) {
    if (phase !== 'playing' || guess[index] === null) return;
    const next = [...guess];
    next[index] = null;
    setGuess(next);
  }

  function backspace() {
    if (phase !== 'playing') return;
    const filled = guess.map((digit, index) => (digit === null ? -1 : index));
    const last = Math.max(...filled);
    if (last >= 0) clearSlot(last);
  }

  function submit() {
    if (phase !== 'playing' || !isValidGuess(guess)) return;
    const feedback = evaluateGuess(secretRef.current, guess);
    const nextHistory = [...history, { digits: [...guess], feedback }];
    setHistory(nextHistory);
    setGuess(Array(CODE_LENGTH).fill(null));

    if (!isWinningFeedback(feedback) || reportedRef.current) return;
    reportedRef.current = true;
    const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const attempts = nextHistory.length;
    const score = codeBreakerScore(attempts, seconds);
    const level = performanceLevel(attempts);
    setElapsed(seconds);
    setSummary({ attempts, seconds, score, secret: [...secretRef.current] });
    setPhase('finished');
    onFinish({
      gameId: game.id,
      difficulty,
      score,
      headlineHe: `הקוד נפרץ ב־${attempts} ניסיונות`,
      detailHe: `${level.labelHe} · ${attempts} ניסיונות · ${formatClock(seconds)}`,
      durationSeconds: seconds,
      playedAt: Date.now(),
      metrics: { attempts, codeAttempts: attempts, solveSeconds: seconds },
    });
  }

  const statsLine =
    stats.games > 0
      ? `שיא: ${stats.bestAttempts} ניסיונות · ממוצע: ${stats.averageAttempts} · ${stats.games} משחקים שהושלמו`
      : 'עוד לא הושלם משחק — השיא והממוצע יופיעו כאן אחרי הפריצה הראשונה';

  const historyList = (
    <View style={styles.historyWrap}>
      <Text style={styles.historyTitle}>היסטוריית ניסיונות</Text>
      {history.length === 0 ? (
        <Text style={styles.historyEmpty}>הניסיון הראשון שלכם יופיע כאן, עם צבע לכל ספרה.</Text>
      ) : (
        [...history].reverse().map((entry, reversedIndex) => {
          const attempt = history.length - reversedIndex;
          return (
            <View key={attempt} testID={`cb-history-row-${attempt}`} style={styles.historyRow}>
              <Text style={styles.attemptNumber}>#{attempt}</Text>
              <View style={styles.historyCells}>
                {entry.digits.map((digit, position) => (
                  <FeedbackCell
                    key={position}
                    digit={digit}
                    feedback={entry.feedback[position]}
                    attempt={attempt}
                    position={position}
                    animate={reversedIndex === 0}
                  />
                ))}
              </View>
            </View>
          );
        })
      )}
    </View>
  );

  if (phase === 'ready') {
    return (
      <View style={styles.wrap}>
        <ReadyCard
          game={game}
          detailHe="קוד סודי של 4 ספרות שונות מסתתר במערכת. פצחו אותו בכמה שפחות ניסיונות."
          onStart={start}
        />
        <Card style={styles.statsCard}>
          <Ionicons name="stats-chart-outline" size={20} color={NEON.blue} />
          <Text style={styles.statsText}>{statsLine}</Text>
        </Card>
      </View>
    );
  }

  if (phase === 'finished' && summary) {
    const level = performanceLevel(summary.attempts);
    return (
      <View style={styles.wrap}>
        <Card style={styles.resultCard}>
          <Ionicons name="lock-open-outline" size={44} color={NEON.green} />
          <Text testID="cb-congrats" style={styles.resultTitle}>
            הקוד נפרץ! 🎉
          </Text>
          <Text style={styles.resultSubtitle}>הגישה אושרה — פיצחתם את המערכת.</Text>
          <WinGlow>
            <View testID="cb-secret" style={styles.secretRow}>
              {summary.secret.map((digit, index) => (
                <View key={index} style={styles.secretCell}>
                  <PopDigit digit={digit} color={NEON.green} />
                </View>
              ))}
            </View>
          </WinGlow>
          <Text testID="cb-level" style={styles.levelText}>
            {level.labelHe} · {level.labelEn}
          </Text>
          <View style={styles.resultStats}>
            <View style={styles.resultStat}>
              <Text testID="cb-attempts" style={styles.resultStatValue}>
                {summary.attempts}
              </Text>
              <Text style={styles.resultStatLabel}>ניסיונות</Text>
            </View>
            <View style={styles.resultStat}>
              <Text style={styles.resultStatValue}>{formatClock(summary.seconds)}</Text>
              <Text style={styles.resultStatLabel}>זמן</Text>
            </View>
            <View style={styles.resultStat}>
              <Text style={styles.resultStatValue}>{summary.score}</Text>
              <Text style={styles.resultStatLabel}>נקודות</Text>
            </View>
          </View>
          <Text style={styles.xpText}>
            +
            {xpForSession({ difficulty, metrics: { codeAttempts: summary.attempts } })}{' '}
            נקודות ניסיון
          </Text>
          <Text style={styles.statsText}>{statsLine}</Text>
          <PrimaryButton label="משחק חדש" icon="refresh" onPress={start} />
          <Pressable
            accessibilityRole="button"
            onPress={onExit}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
            <Text style={styles.secondaryButtonText}>חזרה לפרטי המשחק</Text>
          </Pressable>
        </Card>
        {historyList}
      </View>
    );
  }

  const canSubmit = isValidGuess(guess);

  return (
    <View style={styles.wrap}>
      <LiveStats
        stats={[
          { label: 'ניסיון', value: String(history.length + 1) },
          { label: 'זמן', value: formatClock(elapsed) },
          { label: 'שיא ניסיונות', value: stats.bestAttempts ? String(stats.bestAttempts) : '—' },
          {
            label: 'ממוצע ניסיונות',
            value: stats.averageAttempts ? String(stats.averageAttempts) : '—',
          },
        ]}
      />

      <Card style={styles.terminalCard}>
        <View style={styles.terminalHeader}>
          <Ionicons name="terminal-outline" size={18} color={NEON.green} />
          <Text style={styles.terminalTitle}>SECURE SYSTEM · הקוד מוסתר</Text>
          <Ionicons name="lock-closed-outline" size={18} color={NEON.yellow} />
        </View>

        <View style={styles.slotsRow}>
          {guess.map((digit, index) => (
            <Pressable
              key={index}
              testID={`cb-slot-${index}`}
              accessibilityRole="button"
              accessibilityLabel={
                digit === null ? `משבצת ${index + 1} ריקה` : `משבצת ${index + 1}: ${digit}, לחצו למחיקה`
              }
              onPress={() => clearSlot(index)}
              style={({ pressed }) => [
                styles.slot,
                digit !== null && styles.slotFilled,
                pressed && styles.pressed,
              ]}>
              {digit === null ? (
                <Text style={styles.slotPlaceholder}>•</Text>
              ) : (
                <PopDigit digit={digit} color={NEON.blue} />
              )}
            </Pressable>
          ))}
        </View>

        <View style={styles.legend}>
          {(Object.keys(FEEDBACK_STYLE) as DigitFeedback[]).map((feedback) => (
            <View key={feedback} style={styles.legendItem}>
              <View
                style={[styles.feedbackDot, { backgroundColor: FEEDBACK_STYLE[feedback].color }]}
              />
              <Text style={styles.legendText}>
                {feedback === 'green'
                  ? 'נכון ובמקום'
                  : feedback === 'yellow'
                    ? 'בקוד, מקום אחר'
                    : 'לא בקוד'}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.keypad}>
          {KEYPAD_ROWS.map((row) => (
            <View key={row.join('')} style={styles.keypadRow}>
              {row.map((digit) => {
                const used = guess.includes(digit);
                return (
                  <Pressable
                    key={digit}
                    testID={`cb-key-${digit}`}
                    accessibilityRole="button"
                    accessibilityLabel={`ספרה ${digit}`}
                    accessibilityState={{ disabled: used, selected: used }}
                    disabled={used}
                    onPress={() => pickDigit(digit)}
                    style={({ pressed }) => [
                      styles.key,
                      used && styles.keyUsed,
                      pressed && !used && styles.keyPressed,
                    ]}>
                    <Text style={[styles.keyText, used && styles.keyTextUsed]}>{digit}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
          <View style={styles.keypadRow}>
            <Pressable
              testID="cb-clear"
              accessibilityRole="button"
              accessibilityLabel="ניקוי הבחירה"
              onPress={() => setGuess(Array(CODE_LENGTH).fill(null))}
              style={({ pressed }) => [styles.key, styles.keyAction, pressed && styles.pressed]}>
              <Ionicons name="trash-outline" size={22} color={NEON.yellow} />
            </Pressable>
            <Pressable
              testID="cb-key-0"
              accessibilityRole="button"
              accessibilityLabel="ספרה 0"
              accessibilityState={{ disabled: guess.includes(0), selected: guess.includes(0) }}
              disabled={guess.includes(0)}
              onPress={() => pickDigit(0)}
              style={({ pressed }) => [
                styles.key,
                guess.includes(0) && styles.keyUsed,
                pressed && !guess.includes(0) && styles.keyPressed,
              ]}>
              <Text style={[styles.keyText, guess.includes(0) && styles.keyTextUsed]}>0</Text>
            </Pressable>
            <Pressable
              testID="cb-backspace"
              accessibilityRole="button"
              accessibilityLabel="מחיקת הספרה האחרונה"
              onPress={backspace}
              style={({ pressed }) => [styles.key, styles.keyAction, pressed && styles.pressed]}>
              <Ionicons name="backspace-outline" size={22} color={NEON.yellow} />
            </Pressable>
          </View>
        </View>

        <Pressable
          testID="cb-submit"
          accessibilityRole="button"
          accessibilityLabel="שליחת ניסיון"
          accessibilityState={{ disabled: !canSubmit }}
          disabled={!canSubmit}
          onPress={submit}
          style={({ pressed }) => [
            styles.submit,
            !canSubmit && styles.submitDisabled,
            pressed && canSubmit && styles.submitPressed,
          ]}>
          <Ionicons name="key-outline" size={20} color={canSubmit ? '#04150B' : colors.textFaint} />
          <Text style={[styles.submitText, !canSubmit && styles.submitTextDisabled]}>
            {canSubmit ? 'נסו לפרוץ' : `בחרו עוד ${guess.filter((digit) => digit === null).length} ספרות`}
          </Text>
        </Pressable>
      </Card>

      {historyList}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  pressed: { opacity: 0.75 },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: NEON.panel,
    borderColor: NEON.blue,
  },
  statsText: { flex: 1, color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'right' },
  terminalCard: {
    gap: spacing.lg,
    backgroundColor: NEON.panel,
    borderColor: NEON.green,
    paddingVertical: spacing.xl,
  },
  terminalHeader: {
    direction: 'ltr',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  terminalTitle: { color: NEON.green, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  slotsRow: {
    direction: 'ltr',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  slot: {
    width: 62,
    height: 72,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotFilled: { borderColor: NEON.blue },
  slotDigit: { fontWeight: '900' },
  slotPlaceholder: { color: colors.textFaint, fontSize: 28, fontWeight: '800' },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  feedbackDot: { width: 10, height: 10, borderRadius: radius.pill },
  keypad: { direction: 'ltr', gap: spacing.sm, alignSelf: 'center', width: '100%', maxWidth: 320 },
  keypadRow: { flexDirection: 'row', gap: spacing.sm },
  key: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: NEON.blue,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: { backgroundColor: NEON.blue, transform: [{ scale: 0.96 }] },
  keyUsed: { opacity: 0.3, borderColor: colors.border },
  keyAction: { borderColor: NEON.yellow },
  keyText: { color: colors.text, fontSize: 24, fontWeight: '800' },
  keyTextUsed: { color: colors.textFaint },
  submit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: NEON.green,
    borderRadius: radius.pill,
    paddingVertical: spacing.md + 2,
  },
  submitDisabled: { backgroundColor: colors.surfaceRaised },
  submitPressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  submitText: { color: '#04150B', fontSize: 17, fontWeight: '900' },
  submitTextDisabled: { color: colors.textFaint },
  historyWrap: { gap: spacing.sm },
  historyTitle: { color: colors.text, fontSize: 17, fontWeight: '800', textAlign: 'right' },
  historyEmpty: { color: colors.textFaint, fontSize: 13, textAlign: 'right' },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  attemptNumber: { color: NEON.blue, fontSize: 15, fontWeight: '900' },
  historyCells: { direction: 'ltr', flexDirection: 'row', gap: spacing.sm },
  historyCell: {
    width: 52,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 2,
    backgroundColor: NEON.panel,
    alignItems: 'center',
    gap: 2,
  },
  historyDigit: { fontSize: 22, fontWeight: '900' },
  resultCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    backgroundColor: NEON.panel,
    borderColor: NEON.green,
  },
  resultTitle: { color: NEON.green, fontSize: 28, fontWeight: '900', textAlign: 'center' },
  resultSubtitle: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
  winGlow: {
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: NEON.green,
    padding: spacing.md,
    marginVertical: spacing.sm,
    backgroundColor: 'rgba(43, 255, 136, 0.08)',
  },
  secretRow: { direction: 'ltr', flexDirection: 'row', gap: spacing.md },
  secretCell: {
    width: 56,
    height: 64,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: NEON.green,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  levelText: { color: NEON.yellow, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  resultStats: {
    flexDirection: 'row',
    gap: spacing.md,
    alignSelf: 'stretch',
    marginVertical: spacing.sm,
  },
  resultStat: {
    flex: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  resultStatValue: { color: colors.text, fontSize: 20, fontWeight: '900' },
  resultStatLabel: { color: colors.textMuted, fontSize: 12 },
  xpText: { color: colors.highlight, fontSize: 15, fontWeight: '800' },
  secondaryButton: { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  secondaryButtonText: { color: colors.textMuted, fontSize: 15, fontWeight: '700' },
});
