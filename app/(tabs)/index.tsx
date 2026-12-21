import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, PrimaryButton, Screen, SectionTitle } from '../../src/components/ui';
import { GAMES } from '../../src/constants/games';
import { colors, radius, spacing } from '../../src/constants/theme';
import { formatPlayedAtHe } from '../../src/services/format';
import { recommendNextGame } from '../../src/services/recommendation';
import { STORAGE_KIND_LABEL_HE } from '../../src/services/storage';
import { useAppState } from '../../src/store/app-context';

/**
 * Dashboard (Phase 3): goal, totals, streak, recent sessions and personal
 * bests are all derived from the stored session history (SQLite on device).
 * Before the initial load finishes the numbers are simply the empty state.
 */
export default function HomeScreen() {
  const { displayName, summary, engagement, storageKind, storageErrorHe } = useAppState();
  const recommendation = recommendNextGame(GAMES, summary.playedGameIds);
  const recentResults = summary.recent.slice(0, 5);
  const playedToday = summary.playedToday;
  const bests = GAMES.map((game) => ({ game, stats: summary.perGame[game.id] })).filter(
    (entry) => entry.stats.bestScore !== null,
  );

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.greeting}>
            {displayName ? `שלום, ${displayName}` : 'ברוכים הבאים'}
          </Text>
          <Text style={styles.subtitle}>חדר הכושר האישי שלכם למוח</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="הגדרות"
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [styles.gear, pressed && styles.pressed]}>
          <Ionicons name="settings-outline" size={22} color={colors.textMuted} />
        </Pressable>
      </View>

      <Card style={styles.goalCard}>
        <View style={styles.goalRow}>
          <View>
            <Text style={styles.goalTitle}>היעד היומי</Text>
            <Text style={styles.goalHint}>
              {engagement.dailyGoal.target === 1
                ? 'אימון אחד ביום שומר על הרצף'
                : `${engagement.dailyGoal.target} אימונים ביום שומרים על הרצף`}
            </Text>
          </View>
          <Text style={styles.goalValue}>
            {Math.min(engagement.dailyGoal.todayCount, engagement.dailyGoal.target)}/
            {engagement.dailyGoal.target}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressFill, { width: `${engagement.dailyGoal.progressPercent}%` }]}
          />
        </View>
        <Text style={styles.goalNote}>
          {engagement.dailyGoal.completed
            ? `היעד היומי הושלם — ${summary.todayCount} אימונים היום, ${engagement.dailyGoal.xpToday} נקודות ניסיון. רמה ${engagement.level.level} · ${engagement.totalXp} נקודות ניסיון בסך הכול.`
            : playedToday
              ? `עוד ${engagement.dailyGoal.remaining} אימונים להשלמת היעד היומי. רמה ${engagement.level.level} · ${engagement.totalXp} נקודות ניסיון בסך הכול.`
              : 'עדיין לא התאמנתם היום — האימון הראשון יופיע כאן.'}
        </Text>
      </Card>

      <View style={styles.statsRow}>
        <StatTile icon="play-circle-outline" value={String(summary.totalSessions)} label="משחקים ששוחקו" />
        <StatTile icon="flame-outline" value={String(summary.currentStreakDays)} label="ימי רצף" />
        <StatTile icon="time-outline" value={String(summary.totalMinutes)} label="דקות אימון כולל" />
      </View>

      {recommendation ? (
        <View style={styles.section}>
          <SectionTitle title="מומלץ עבורכם" />
          <Card style={styles.recommendCard}>
            <View style={styles.recommendRow}>
              <View
                style={[
                  styles.recommendIcon,
                  { backgroundColor: `${recommendation.game.accent}26` },
                ]}>
                <Ionicons
                  name={recommendation.game.icon as keyof typeof Ionicons.glyphMap}
                  size={30}
                  color={recommendation.game.accent}
                />
              </View>
              <View style={styles.recommendBody}>
                <Text style={styles.recommendTitle}>{recommendation.game.titleHe}</Text>
                <Text style={styles.recommendReason}>{recommendation.reasonHe}</Text>
              </View>
            </View>
            <PrimaryButton
              label="התחלה מהירה"
              icon="rocket-outline"
              onPress={() => router.push(`/game/${recommendation.game.id}`)}
            />
          </Card>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="תוצאות אחרונות" />
        {recentResults.length > 0 ? (
          recentResults.map((result) => {
            const game = GAMES.find((g) => g.id === result.gameId);
            if (!game) return null;
            return (
              <Card key={result.id} style={styles.resultRow}>
                <View style={[styles.resultIcon, { backgroundColor: `${game.accent}26` }]}>
                  <Ionicons
                    name={game.icon as keyof typeof Ionicons.glyphMap}
                    size={22}
                    color={game.accent}
                  />
                </View>
                <View style={styles.resultBody}>
                  <Text style={styles.resultTitle}>
                    {game.titleHe} · {result.headlineHe}
                  </Text>
                  <Text style={styles.resultDetail}>
                    {result.detailHe} · {formatPlayedAtHe(result.playedAt)}
                  </Text>
                </View>
              </Card>
            );
          })
        ) : (
          <EmptyState
            icon="list-outline"
            title="עדיין אין תוצאות"
            message="אחרי האימון הראשון, התוצאות האחרונות שלכם יופיעו כאן."
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle title="שיאים אישיים" />
        {bests.length > 0 ? (
          bests.map(({ game, stats }) => (
            <Card key={game.id} style={styles.resultRow}>
              <View style={[styles.resultIcon, { backgroundColor: `${game.accent}26` }]}>
                <Ionicons
                  name={game.icon as keyof typeof Ionicons.glyphMap}
                  size={22}
                  color={game.accent}
                />
              </View>
              <View style={styles.resultBody}>
                <Text style={styles.resultTitle}>
                  {game.titleHe} · ניקוד {stats.bestScore}
                </Text>
                <Text style={styles.resultDetail}>
                  {stats.count} אימונים · ממוצע {stats.averageScore}
                </Text>
              </View>
            </Card>
          ))
        ) : (
          <EmptyState
            icon="ribbon-outline"
            title="עדיין אין שיאים"
            message="אחרי האימון הראשון, השיא האישי שלכם בכל משחק יופיע כאן."
          />
        )}
      </View>

      {storageKind && storageKind !== 'sqlite' ? (
        <Text style={styles.storageNote}>{STORAGE_KIND_LABEL_HE[storageKind]}</Text>
      ) : null}
      {storageErrorHe ? <Text style={styles.storageNote}>{storageErrorHe}</Text> : null}
    </Screen>
  );
}

function StatTile({
  icon,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  label: string;
}) {
  return (
    <Card style={styles.statTile}>
      <Ionicons name={icon} size={22} color={colors.accent} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerText: { gap: 2 },
  greeting: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'right' },
  subtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'right' },
  gear: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  goalCard: { gap: spacing.md },
  goalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalTitle: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'right' },
  goalHint: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
  goalValue: { color: colors.accent, fontSize: 24, fontWeight: '800' },
  progressTrack: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
  goalNote: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  statTile: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: spacing.lg },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: 12, textAlign: 'center' },
  section: { gap: spacing.md },
  recommendCard: { gap: spacing.lg },
  recommendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  recommendIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recommendBody: { flex: 1, gap: 2 },
  recommendTitle: { color: colors.text, fontSize: 19, fontWeight: '800', textAlign: 'right' },
  recommendReason: { color: colors.textMuted, fontSize: 14, textAlign: 'right' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  resultIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultBody: { flex: 1, gap: 2 },
  resultTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
  resultDetail: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
  storageNote: { color: colors.textFaint, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
