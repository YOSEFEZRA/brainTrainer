import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, PrimaryButton, Screen, SectionTitle } from '../../src/components/ui';
import { GAMES } from '../../src/constants/games';
import { colors, radius, spacing } from '../../src/constants/theme';
import { recommendNextGame } from '../../src/services/recommendation';
import { useAppState } from '../../src/store/app-context';

/**
 * Dashboard. Since Phase 2 the games are playable and the latest result per
 * game is kept in memory, so the goal/recent sections reflect this session
 * honestly. Durable history arrives with SQLite in Phase 3 — nothing here
 * pretends results survive a restart.
 */
export default function HomeScreen() {
  const { displayName, lastResults } = useAppState();
  const playedIds = new Set(Object.keys(lastResults) as (keyof typeof lastResults)[]);
  const recommendation = recommendNextGame(GAMES, playedIds);
  const recentResults = Object.values(lastResults)
    .filter((result) => result !== undefined)
    .sort((a, b) => b.playedAt - a.playedAt);
  const playedToday = recentResults.length > 0;
  const totalMinutes = Math.round(
    recentResults.reduce((sum, result) => sum + result.durationSeconds, 0) / 60,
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
            <Text style={styles.goalHint}>אימון אחד ביום שומר על הרצף</Text>
          </View>
          <Text style={styles.goalValue}>{playedToday ? '1/1' : '0/1'}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: playedToday ? '100%' : '0%' }]} />
        </View>
        <Text style={styles.goalNote}>
          {playedToday
            ? 'היעד היומי הושלם. התוצאות נשמרות כרגע בזיכרון בלבד — שמירה קבועה בשלב 3.'
            : 'עדיין לא התאמנתם היום — האימון הראשון יופיע כאן.'}
        </Text>
      </Card>

      <View style={styles.statsRow}>
        <StatTile icon="play-circle-outline" value={String(recentResults.length)} label="משחקים ששוחקו" />
        <StatTile icon="flame-outline" value="0" label="ימי רצף" />
        <StatTile icon="time-outline" value={String(totalMinutes)} label="דקות אימון כולל" />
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
              <Card key={result.gameId} style={styles.resultRow}>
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
                  <Text style={styles.resultDetail}>{result.detailHe}</Text>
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
        <EmptyState
          icon="ribbon-outline"
          title="עדיין אין שיאים"
          message="שיאים אישיים קבועים ייקבעו מהאימונים שיישמרו במכשיר החל משלב 3."
        />
      </View>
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
});
