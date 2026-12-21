import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../../constants/theme';
import type { GameDefinition } from '../../types/game';
import { Card, PrimaryButton, Screen } from '../ui';

/** Shared chrome for the three Phase 2 games: header, ready and result states. */

export function GameScreen({
  game,
  difficultyLabel,
  onExit,
  children,
}: {
  game: GameDefinition;
  difficultyLabel: string;
  onExit: () => void;
  children: ReactNode;
}) {
  return (
    <Screen>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="יציאה מהמשחק"
          onPress={onExit}
          style={({ pressed }) => [styles.exit, pressed && styles.pressed]}>
          <Ionicons name="arrow-forward" size={20} color={colors.text} />
          <Text style={styles.exitText}>יציאה</Text>
        </Pressable>
        <View style={styles.headerBody}>
          <Text style={styles.title}>{game.titleHe}</Text>
          <Text style={styles.subtitle}>
            {game.titleEn} · דרגת קושי: {difficultyLabel}
          </Text>
        </View>
        <View style={[styles.headerIcon, { backgroundColor: `${game.accent}26` }]}>
          <Ionicons
            name={game.icon as keyof typeof Ionicons.glyphMap}
            size={24}
            color={game.accent}
          />
        </View>
      </View>
      {children}
    </Screen>
  );
}

export function ReadyCard({
  game,
  detailHe,
  onStart,
}: {
  game: GameDefinition;
  detailHe: string;
  onStart: () => void;
}) {
  return (
    <Card style={styles.readyCard}>
      <Text style={styles.readyTitle}>מוכנים?</Text>
      <Text style={styles.readyDetail}>{detailHe}</Text>
      <View style={styles.instructions}>
        {game.instructionsHe.map((step, index) => (
          <View key={step} style={styles.stepRow}>
            <View style={[styles.stepNumber, { backgroundColor: `${game.accent}26` }]}>
              <Text style={[styles.stepNumberText, { color: game.accent }]}>{index + 1}</Text>
            </View>
            <Text style={styles.stepText}>{step}</Text>
          </View>
        ))}
      </View>
      <PrimaryButton label="התחילו" icon="play" onPress={onStart} />
    </Card>
  );
}

export interface ResultStat {
  label: string;
  value: string;
}

export function ResultCard({
  score,
  stats,
  xpEarned,
  onReplay,
  onExit,
}: {
  score: number;
  stats: ResultStat[];
  /** XP this session earned (Phase 5), shown under the score when present. */
  xpEarned?: number;
  onReplay: () => void;
  onExit: () => void;
}) {
  return (
    <Card style={styles.resultCard}>
      <Ionicons name="trophy" size={44} color="#FFC24D" />
      <Text style={styles.resultTitle}>סיימתם!</Text>
      <Text style={styles.scoreValue}>{score}</Text>
      <Text style={styles.scoreLabel}>נקודות</Text>
      {xpEarned !== undefined ? (
        <Text style={styles.xpEarned}>+{xpEarned} נקודות ניסיון</Text>
      ) : null}
      <View style={styles.statsGrid}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.statBox}>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.memoryNote}>
        התוצאה נשמרה במכשיר ותופיע בהיסטוריית האימונים.
      </Text>
      <PrimaryButton label="שחקו שוב" icon="refresh" onPress={onReplay} />
      <Pressable
        accessibilityRole="button"
        onPress={onExit}
        style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
        <Text style={styles.secondaryButtonText}>חזרה לפרטי המשחק</Text>
      </Pressable>
    </Card>
  );
}

/** Compact live stats row shown while playing. */
export function LiveStats({ stats }: { stats: ResultStat[] }) {
  return (
    <View style={styles.liveRow}>
      {stats.map((stat) => (
        <View key={stat.label} style={styles.liveBox}>
          <Text style={styles.liveValue}>{stat.value}</Text>
          <Text style={styles.liveLabel}>{stat.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  exit: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs },
  exitText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  headerBody: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'right' },
  subtitle: { color: colors.textFaint, fontSize: 13, fontWeight: '600', textAlign: 'right' },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readyCard: { gap: spacing.lg, paddingVertical: spacing.xl },
  readyTitle: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  readyDetail: { color: colors.textMuted, fontSize: 15, textAlign: 'center' },
  instructions: { gap: spacing.sm },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontSize: 14, fontWeight: '800' },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22, textAlign: 'right' },
  resultCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  resultTitle: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center' },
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
  liveRow: { flexDirection: 'row', gap: spacing.sm },
  liveBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    gap: 1,
  },
  liveValue: { color: colors.text, fontSize: 17, fontWeight: '800' },
  liveLabel: { color: colors.textFaint, fontSize: 11, fontWeight: '600' },
});
