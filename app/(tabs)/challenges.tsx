import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Card, Chip, Screen, SectionTitle } from '../../src/components/ui';
import { colors, radius, spacing } from '../../src/constants/theme';
import { DAILY_GOAL_OPTIONS, type Achievement } from '../../src/services/engagement';
import { formatPlayedAtHe } from '../../src/services/format';
import { useAppState } from '../../src/store/app-context';

/**
 * Engagement (Phase 5): XP, level, daily goal, streaks and achievements —
 * all derived from the stored session history, including sessions recorded
 * before Phase 5 (retroactive unlock, labeled in the UI). Nothing here is
 * stored separately except the daily-goal target setting.
 */
export default function ChallengesScreen() {
  const { summary, engagement, dailyGoalTarget, setDailyGoalTarget } = useAppState();
  const { level, dailyGoal } = engagement;
  const hasSessions = summary.totalSessions > 0;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>אתגרים</Text>
        <Text style={styles.subtitle}>יעדים, רצפים והישגים</Text>
      </View>

      <View style={styles.statsRow}>
        <SummaryTile
          icon="flame-outline"
          value={String(engagement.currentStreakDays)}
          label="ימי רצף"
        />
        <SummaryTile icon="star-outline" value={String(engagement.totalXp)} label="נקודות ניסיון" />
        <SummaryTile
          icon="medal-outline"
          value={`${engagement.unlockedCount}/${engagement.achievements.length}`}
          label="הישגים"
        />
      </View>

      <Card style={styles.levelCard}>
        <View style={styles.goalRow}>
          <View>
            <Text style={styles.goalTitle}>
              רמה {level.level} · {level.titleHe}
            </Text>
            <Text style={styles.goalHint}>
              {engagement.totalXp} נקודות ניסיון · עוד {level.xpToNextLevel} לרמה {level.level + 1}
            </Text>
          </View>
          <Ionicons name="rocket-outline" size={30} color={colors.accent} />
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFillAccent, { width: `${level.progressPercent}%` }]} />
        </View>
        <Text style={styles.note}>
          {hasSessions
            ? 'נקודות הניסיון מחושבות מהאימונים השמורים במכשיר, כולל אימונים משלבים קודמים. כל אימון מזכה ב־20 נקודות, ועוד בונוס לפי רמת קושי וביצועים.'
            : 'עדיין אין אימונים שמורים — האימון הראשון יזכה אתכם בנקודות ניסיון ויפתח את ההישג הראשון.'}
        </Text>
      </Card>

      <Card style={styles.goalCard}>
        <View style={styles.goalRow}>
          <View>
            <Text style={styles.goalTitle}>היעד היומי</Text>
            <Text style={styles.goalHint}>
              {dailyGoal.completed
                ? `הושלם · ${dailyGoal.xpToday} נקודות ניסיון היום`
                : `עוד ${dailyGoal.remaining} ${dailyGoal.remaining === 1 ? 'אימון' : 'אימונים'} היום`}
            </Text>
          </View>
          <Text style={styles.goalValue}>
            {Math.min(dailyGoal.todayCount, dailyGoal.target)}/{dailyGoal.target}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${dailyGoal.progressPercent}%` }]} />
        </View>
        <View style={styles.chips}>
          {DAILY_GOAL_OPTIONS.map((option) => (
            <Chip
              key={option}
              label={`${option} ${option === 1 ? 'אימון' : 'אימונים'} ביום`}
              selected={dailyGoalTarget === option}
              onPress={() => setDailyGoalTarget(option)}
            />
          ))}
        </View>
        <Text style={styles.note}>
          היעד נשמר במכשיר. ב־7 הימים האחרונים עמדתם ביעד הנוכחי ב־{dailyGoal.goalDaysLast7}{' '}
          {dailyGoal.goalDaysLast7 === 1 ? 'יום' : 'ימים'}. הרצף הארוך ביותר עד היום:{' '}
          {engagement.longestStreakDays} {engagement.longestStreakDays === 1 ? 'יום' : 'ימים'}.
        </Text>
      </Card>

      <View style={styles.section}>
        <SectionTitle
          title="הישגים"
          hint={
            engagement.nextAchievement
              ? `הבא בתור: ${engagement.nextAchievement.titleHe} (${Math.min(
                  engagement.nextAchievement.progress,
                  engagement.nextAchievement.target,
                )}/${engagement.nextAchievement.target})`
              : 'כל ההישגים נפתחו — כל הכבוד!'
          }
        />
        <View style={styles.list}>
          {engagement.achievements.map((achievement) => (
            <AchievementRow key={achievement.id} achievement={achievement} />
          ))}
        </View>
        <Text style={styles.note}>
          ההישגים נפתחים מהאימונים השמורים בלבד, כולל אימונים שנרשמו לפני שלב 5 — תאריך הפתיחה
          הוא יום האימון שבו הושג היעד.
        </Text>
      </View>
    </Screen>
  );
}

function AchievementRow({ achievement }: { achievement: Achievement }) {
  const unlocked = achievement.unlocked;
  return (
    <Card style={[styles.achievementRow, unlocked && styles.achievementUnlocked]}>
      <View style={[styles.achievementIcon, unlocked && styles.achievementIconUnlocked]}>
        <Ionicons
          name={achievement.icon as keyof typeof Ionicons.glyphMap}
          size={24}
          color={unlocked ? colors.highlight : colors.textFaint}
        />
      </View>
      <View style={styles.achievementBody}>
        <Text style={[styles.achievementTitle, !unlocked && styles.achievementTitleLocked]}>
          {achievement.titleHe}
        </Text>
        <Text style={styles.achievementDetail}>{achievement.detailHe}</Text>
        <Text style={styles.achievementProgress}>
          {unlocked && achievement.unlockedAt
            ? `נפתח · ${formatPlayedAtHe(achievement.unlockedAt)}`
            : `${Math.min(achievement.progress, achievement.target)}/${achievement.target}`}
        </Text>
      </View>
      <Ionicons
        name={unlocked ? 'checkmark-circle' : 'lock-closed-outline'}
        size={20}
        color={unlocked ? colors.accent : colors.textFaint}
      />
    </Card>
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
  levelCard: { gap: spacing.md },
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
  progressFillAccent: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  note: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'right' },
  section: { gap: spacing.md },
  list: { gap: spacing.md },
  achievementRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  achievementUnlocked: { borderColor: colors.highlight },
  achievementIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementIconUnlocked: { backgroundColor: colors.highlightSoft },
  achievementBody: { flex: 1, gap: 2 },
  achievementTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
  achievementTitleLocked: { color: colors.textMuted },
  achievementDetail: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
  achievementProgress: { color: colors.textFaint, fontSize: 12, textAlign: 'right' },
});
