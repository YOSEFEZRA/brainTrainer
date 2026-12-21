import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Card, Screen, SectionTitle } from '../../src/components/ui';
import { colors, radius, spacing } from '../../src/constants/theme';
import { useAppState } from '../../src/store/app-context';

/**
 * Achievement definitions are real product data; none are earned yet, and
 * the screen says so. Since Phase 3 the streak and daily goal reflect the
 * stored sessions; XP and achievements land in Phase 5.
 */
const ACHIEVEMENTS = [
  { icon: 'footsteps-outline', title: 'צעד ראשון', detail: 'השלימו את האימון הראשון' },
  { icon: 'flame-outline', title: 'רצף של 3 ימים', detail: 'התאמנו שלושה ימים ברציפות' },
  { icon: 'trophy-outline', title: 'שיא אישי', detail: 'שברו שיא אישי באחד המשחקים' },
  { icon: 'compass-outline', title: 'חוקרים', detail: 'שחקו בכל שלושת המשחקים' },
] as const;

export default function ChallengesScreen() {
  const { summary } = useAppState();
  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>אתגרים</Text>
        <Text style={styles.subtitle}>יעדים, רצפים והישגים</Text>
      </View>

      <View style={styles.statsRow}>
        <SummaryTile icon="flame-outline" value={String(summary.currentStreakDays)} label="ימי רצף" />
        <SummaryTile icon="star-outline" value="0" label="נקודות ניסיון" />
        <SummaryTile icon="medal-outline" value="0/4" label="הישגים" />
      </View>

      <Card style={styles.goalCard}>
        <View style={styles.goalRow}>
          <View>
            <Text style={styles.goalTitle}>היעד היומי</Text>
            <Text style={styles.goalHint}>אימון אחד היום</Text>
          </View>
          <Text style={styles.goalValue}>{summary.playedToday ? '1/1' : '0/1'}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: summary.playedToday ? '100%' : '0%' }]} />
        </View>
        <Text style={styles.note}>
          {summary.playedToday
            ? 'היעד היומי הושלם מהאימונים השמורים במכשיר. הישגים ונקודות ניסיון יופעלו בשלב 5.'
            : 'אימון אחד היום ישלים את היעד. הישגים ונקודות ניסיון יופעלו בשלב 5, על בסיס האימונים השמורים.'}
        </Text>
      </Card>

      <View style={styles.section}>
        <SectionTitle title="הישגים" hint="כולם נעולים עדיין — הם ייפתחו מהאימונים שלכם" />
        <View style={styles.list}>
          {ACHIEVEMENTS.map((achievement) => (
            <Card key={achievement.title} style={styles.achievementRow}>
              <View style={styles.achievementIcon}>
                <Ionicons name={achievement.icon} size={24} color={colors.textFaint} />
              </View>
              <View style={styles.achievementBody}>
                <Text style={styles.achievementTitle}>{achievement.title}</Text>
                <Text style={styles.achievementDetail}>{achievement.detail}</Text>
              </View>
              <Ionicons name="lock-closed-outline" size={18} color={colors.textFaint} />
            </Card>
          ))}
        </View>
      </View>
    </Screen>
  );
}

function SummaryTile({
  icon,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  label: string;
}) {
  return (
    <Card style={styles.summaryTile}>
      <Ionicons name={icon} size={22} color={colors.highlight} />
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
  goalCard: { gap: spacing.md },
  goalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalTitle: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'right' },
  goalHint: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
  goalValue: { color: colors.highlight, fontSize: 24, fontWeight: '800' },
  progressTrack: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.highlight },
  note: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'right' },
  section: { gap: spacing.md },
  list: { gap: spacing.md },
  achievementRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  achievementIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementBody: { flex: 1, gap: 2 },
  achievementTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
  achievementDetail: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
});
