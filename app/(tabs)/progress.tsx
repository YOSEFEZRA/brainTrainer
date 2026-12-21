import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ActivityBarChart, ScoreTrendChart } from '../../src/components/charts';
import { Card, Chip, EmptyState, Screen, SectionTitle } from '../../src/components/ui';
import { GAMES } from '../../src/constants/games';
import { colors, radius, spacing } from '../../src/constants/theme';
import {
  dailyActivity,
  gameTrend,
  personalRecords,
  weeklyComparison,
} from '../../src/services/analytics';
import { formatPlayedAtHe } from '../../src/services/format';
import { STORAGE_KIND_LABEL_HE } from '../../src/services/storage';
import { useAppState } from '../../src/store/app-context';
import type { GameId } from '../../src/types/game';

const DIFFICULTY_LABEL_HE = { easy: 'קל', medium: 'בינוני', hard: 'קשה' } as const;

export default function ProgressScreen() {
  const { sessions, summary, storageKind } = useAppState();
  const [trendGameId, setTrendGameId] = useState<GameId>('memory-match');

  const activity = useMemo(() => dailyActivity(sessions, 14), [sessions]);
  const comparison = useMemo(() => weeklyComparison(sessions), [sessions]);
  const records = useMemo(() => personalRecords(sessions), [sessions]);
  const trend = useMemo(() => gameTrend(sessions, trendGameId, 12), [sessions, trendGameId]);
  const trendGame = GAMES.find((game) => game.id === trendGameId) ?? GAMES[0];
  const hasSessions = summary.totalSessions > 0;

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
        <SectionTitle title="פעילות לאורך זמן" hint="14 הימים האחרונים" />
        {hasSessions ? (
          <Card>
            <ActivityBarChart days={activity} />
            <Text style={styles.insight}>
              {records.activeDaysLast28} ימי אימון פעילים ב־28 הימים האחרונים ·{' '}
              {records.totalActiveDays} ימים פעילים בסך הכול
            </Text>
          </Card>
        ) : (
          <EmptyState
            icon="stats-chart-outline"
            title="עדיין אין נתונים לגרף"
            message="אחרי האימון הראשון יופיע כאן גרף הפעילות שלכם, בנוי מההיסטוריה האמיתית שנשמרת במכשיר."
          />
        )}
      </View>

      {hasSessions ? (
        <View style={styles.section}>
          <SectionTitle title="השבוע מול שבוע שעבר" hint="7 ימים אחרונים מול 7 הימים שלפניהם" />
          <Card style={styles.comparisonCard}>
            <ComparisonRow
              label="אימונים"
              current={comparison.current.sessions}
              previous={comparison.previous.sessions}
              delta={comparison.sessionsDelta}
            />
            <ComparisonRow
              label="דקות אימון"
              current={comparison.current.minutes}
              previous={comparison.previous.minutes}
              delta={comparison.minutesDelta}
            />
            <ComparisonRow
              label="ימים פעילים"
              current={comparison.current.activeDays}
              previous={comparison.previous.activeDays}
              delta={comparison.current.activeDays - comparison.previous.activeDays}
            />
            {comparison.accuracyDeltaPoints !== null ? (
              <ComparisonRow
                label="דיוק ממוצע"
                current={`${comparison.current.averageAccuracyPercent}%`}
                previous={`${comparison.previous.averageAccuracyPercent}%`}
                delta={comparison.accuracyDeltaPoints}
                deltaSuffix=" נק׳"
              />
            ) : null}
          </Card>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="מגמת ניקוד לפי משחק" hint="12 האימונים האחרונים במשחק" />
        <View style={styles.chipsRow}>
          {GAMES.map((game) => (
            <Chip
              key={game.id}
              label={game.titleHe}
              selected={trendGameId === game.id}
              onPress={() => setTrendGameId(game.id)}
            />
          ))}
        </View>
        {trend.points.length > 0 ? (
          <Card>
            <ScoreTrendChart
              points={trend.points}
              accent={trendGame.accent}
              bestScore={trend.bestScore}
            />
            <Text style={styles.insight}>
              {trend.totalSessions} אימונים · שיא {trend.bestScore} · ממוצע {trend.averageScore}
              {trend.improvementPercent !== null
                ? trend.improvementPercent > 0
                  ? ` · שיפור של ${trend.improvementPercent}% בין המחצית הראשונה לשנייה של האימונים המוצגים`
                  : trend.improvementPercent < 0
                    ? ` · ירידה של ${Math.abs(trend.improvementPercent)}% בין המחצית הראשונה לשנייה של האימונים המוצגים`
                    : ' · הניקוד יציב בין המחצית הראשונה לשנייה של האימונים המוצגים'
                : ' · מגמה תחושב אחרי 4 אימונים לפחות במשחק'}
            </Text>
          </Card>
        ) : (
          <EmptyState
            icon="trending-up-outline"
            title={`עדיין לא שיחקתם ב${trendGame.titleHe}`}
            message="אחרי האימון הראשון במשחק תופיע כאן מגמת הניקוד שלו."
          />
        )}
      </View>

      {hasSessions ? (
        <View style={styles.section}>
          <SectionTitle title="שיאים אישיים" />
          <View style={styles.list}>
            {records.perGame.map((record) => {
              const game = GAMES.find((g) => g.id === record.gameId);
              if (!game) return null;
              return (
                <Card key={record.gameId} style={styles.gameRow}>
                  <View style={[styles.gameIcon, { backgroundColor: `${game.accent}26` }]}>
                    <Ionicons name="trophy-outline" size={22} color={game.accent} />
                  </View>
                  <View style={styles.gameBody}>
                    <Text style={styles.gameTitle}>
                      {game.titleHe} · שיא {record.session.score}
                    </Text>
                    <Text style={styles.gameMeta}>
                      {record.session.headlineHe} · רמת{' '}
                      {DIFFICULTY_LABEL_HE[record.session.difficulty]} ·{' '}
                      {formatPlayedAtHe(record.session.playedAt)}
                    </Text>
                  </View>
                </Card>
              );
            })}
            {records.bestDay ? (
              <Card style={styles.gameRow}>
                <View style={[styles.gameIcon, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name="flame-outline" size={22} color={colors.accent} />
                </View>
                <View style={styles.gameBody}>
                  <Text style={styles.gameTitle}>
                    היום האינטנסיבי ביותר · {records.bestDay.minutes} דקות
                  </Text>
                  <Text style={styles.gameMeta}>
                    {records.bestDay.sessions} אימונים ב־
                    {formatDayKeyHe(records.bestDay.dayKey)}
                  </Text>
                </View>
              </Card>
            ) : null}
          </View>
          <Text style={styles.insight}>
            חלוקה לפי רמת קושי: קל {records.byDifficulty.easy} · בינוני{' '}
            {records.byDifficulty.medium} · קשה {records.byDifficulty.hard}
            {records.mostPlayedGameId
              ? ` · המשחק המשוחק ביותר: ${GAMES.find((g) => g.id === records.mostPlayedGameId)?.titleHe}`
              : ''}
          </Text>
        </View>
      ) : null}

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
                    ? `${summary.perGame[game.id].count} אימונים · שיא ${summary.perGame[game.id].bestScore} · ממוצע ${summary.perGame[game.id].averageScore} · אחרון: ${summary.perGame[game.id].last?.headlineHe} (${formatPlayedAtHe(summary.perGame[game.id].last?.playedAt ?? 0)})`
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

function formatDayKeyHe(key: string): string {
  const [year, month, day] = key.split('-').map(Number);
  return `${day}/${month}/${year}`;
}

function ComparisonRow({
  label,
  current,
  previous,
  delta,
  deltaSuffix = '',
}: {
  label: string;
  current: number | string;
  previous: number | string;
  delta: number;
  deltaSuffix?: string;
}) {
  const deltaText =
    delta > 0 ? `+${delta}${deltaSuffix}` : delta < 0 ? `${delta}${deltaSuffix}` : 'ללא שינוי';
  return (
    <View style={styles.comparisonRow}>
      <Text style={styles.comparisonLabel}>{label}</Text>
      <Text style={styles.comparisonValues}>
        השבוע {current} · שבוע שעבר {previous}
      </Text>
      <Text
        style={[
          styles.comparisonDelta,
          delta > 0 && styles.deltaUp,
          delta < 0 && styles.deltaDown,
        ]}>
        {deltaText}
      </Text>
    </View>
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
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  insight: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'right' },
  comparisonCard: { gap: spacing.md },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  comparisonLabel: { color: colors.text, fontSize: 14, fontWeight: '700' },
  comparisonValues: { flex: 1, color: colors.textMuted, fontSize: 13, textAlign: 'center' },
  comparisonDelta: { color: colors.textMuted, fontSize: 13, fontWeight: '700', minWidth: 64, textAlign: 'left' },
  deltaUp: { color: colors.accent },
  deltaDown: { color: colors.highlight },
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
