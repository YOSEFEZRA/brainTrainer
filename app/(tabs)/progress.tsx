import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, Screen, SectionTitle } from '../../src/components/ui';
import { GAMES } from '../../src/constants/games';
import { formatPlayedAtHe } from '../../src/services/format';
import { STORAGE_KIND_LABEL_HE } from '../../src/services/storage';
import { useAppState } from '../../src/store/app-context';
import { colors, radius, spacing } from '../../src/constants/theme';

export default function ProgressScreen() {
  const { summary, storageKind } = useAppState();
  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>התקדמות</Text>
        <Text style={styles.subtitle}>כל האימונים שלכם, במקום אחד</Text>
      </View>

      <View style={styles.statsRow}>
        <SummaryTile value={String(summary.totalSessions)} label="משחקים ששוחקו" />
        <SummaryTile value={String(summary.totalMinutes)} label="דקות אימון כולל" />
        <SummaryTile
          value={
            summary.averageAccuracyPercent !== null
              ? `${summary.averageAccuracyPercent}%`
              : '—'
          }
          label="דיוק ממוצע"
        />
      </View>

      <View style={styles.section}>
        <SectionTitle title="פעילות לאורך זמן" />
        <EmptyState
          icon="stats-chart-outline"
          title="גרפים בשלב 4"
          message={
            summary.totalSessions > 0
              ? `ההיסטוריה נשמרת במכשיר (${summary.totalSessions} אימונים) — גרפי מגמה והשוואות ייבנו עליה בשלב 4.`
              : 'אחרי האימון הראשון ההיסטוריה תישמר במכשיר, וגרפי המגמה ייבנו עליה בשלב 4.'
          }
        />
      </View>

      <View style={styles.section}>
        <SectionTitle title="לפי משחק" />
        <View style={styles.list}>
          {GAMES.map((game) => (
            <Card key={game.id} style={styles.gameRow}>
              <View style={[styles.gameIcon, { backgroundColor: `${game.accent}26` }]}>
                <Ionicons
                  name={game.icon as keyof typeof Ionicons.glyphMap}
                  size={22}
                  color={game.accent}
                />
              </View>
              <View style={styles.gameBody}>
                <Text style={styles.gameTitle}>{game.titleHe}</Text>
                <Text style={styles.gameMeta}>
                  {summary.perGame[game.id].last
                    ? `${summary.perGame[game.id].count} אימונים · שיא ${summary.perGame[game.id].bestScore} · אחרון: ${summary.perGame[game.id].last?.headlineHe} (${formatPlayedAtHe(summary.perGame[game.id].last?.playedAt ?? 0)})`
                    : 'טרם שוחק'}
                </Text>
              </View>
            </Card>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle title="היסטוריית אימונים" hint="האימונים האחרונים שנשמרו במכשיר" />
        {summary.recent.length > 0 ? (
          <View style={styles.list}>
            {summary.recent.map((session) => {
              const game = GAMES.find((g) => g.id === session.gameId);
              if (!game) return null;
              return (
                <Card key={session.id} style={styles.gameRow}>
                  <View style={[styles.gameIcon, { backgroundColor: `${game.accent}26` }]}>
                    <Ionicons
                      name={game.icon as keyof typeof Ionicons.glyphMap}
                      size={22}
                      color={game.accent}
                    />
                  </View>
                  <View style={styles.gameBody}>
                    <Text style={styles.gameTitle}>
                      {game.titleHe} · {session.headlineHe}
                    </Text>
                    <Text style={styles.gameMeta}>
                      {session.detailHe} · {formatPlayedAtHe(session.playedAt)}
                    </Text>
                  </View>
                </Card>
              );
            })}
          </View>
        ) : (
          <EmptyState
            icon="list-outline"
            title="עדיין אין אימונים"
            message="כל משחק שתשלימו יישמר כאן ויישאר גם אחרי סגירת האפליקציה."
          />
        )}
      </View>

      {storageKind ? (
        <Text style={styles.storageNote}>{STORAGE_KIND_LABEL_HE[storageKind]}</Text>
      ) : null}
    </Screen>
  );
}

function SummaryTile({ value, label }: { value: string; label: string }) {
  return (
    <Card style={styles.summaryTile}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'right' },
  subtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'right' },
  statsRow: { flexDirection: 'row', gap: spacing.md },
  summaryTile: { flex: 1, alignItems: 'center', gap: 4 },
  summaryValue: { color: colors.text, fontSize: 20, fontWeight: '800' },
  summaryLabel: { color: colors.textMuted, fontSize: 12, textAlign: 'center' },
  section: { gap: spacing.md },
  list: { gap: spacing.md },
  gameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  gameIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameBody: { flex: 1, gap: 2 },
  gameTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
  gameMeta: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
  storageNote: { color: colors.textFaint, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
