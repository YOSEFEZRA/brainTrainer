import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../constants/theme';
import type { DayActivity, TrendPoint } from '../services/analytics';

/**
 * Dependency-free bar charts (Phase 4). Plain Views keep the bundle light and
 * render identically on Android and in the web preview. Time flows right to
 * left (RTL): the oldest day/point is rightmost, today/latest leftmost.
 */

const CHART_HEIGHT = 110;

export function ActivityBarChart({ days }: { days: DayActivity[] }) {
  const maxSessions = Math.max(1, ...days.map((day) => day.sessions));
  return (
    <View>
      <View style={styles.chartRow}>
        {days.map((day) => (
          <View key={day.dayKey} style={styles.barColumn}>
            <Text style={[styles.barValue, day.sessions === 0 && styles.barValueEmpty]}>
              {day.sessions > 0 ? day.sessions : ' '}
            </Text>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.bar,
                  {
                    height:
                      day.sessions === 0
                        ? 3
                        : Math.max(10, (day.sessions / maxSessions) * CHART_HEIGHT),
                    backgroundColor: day.isToday
                      ? colors.accent
                      : day.sessions > 0
                        ? colors.primary
                        : colors.border,
                  },
                ]}
              />
            </View>
            <Text style={[styles.axisLabel, day.isToday && styles.axisLabelToday]}>
              {day.weekdayShortHe}
            </Text>
            <Text style={styles.axisSubLabel}>{day.dayOfMonth}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.chartNote}>אימונים בכל יום · היום מסומן בטורקיז</Text>
    </View>
  );
}

export function ScoreTrendChart({
  points,
  accent,
  bestScore,
}: {
  points: TrendPoint[];
  accent: string;
  bestScore: number | null;
}) {
  const scores = points.map((point) => point.score);
  const max = Math.max(1, ...scores);
  const min = Math.min(...scores);
  // Pad the scale so small differences stay visible without exaggerating:
  // bars start at 80% of the minimum when scores are clustered.
  const base = scores.length > 1 && min > 0 ? Math.floor(min * 0.8) : 0;
  const range = Math.max(1, max - base);
  return (
    <View>
      <View style={styles.chartRow}>
        {points.map((point, index) => {
          const isBest = bestScore !== null && point.score === bestScore;
          const isLatest = index === points.length - 1;
          return (
            <View key={point.sessionId} style={styles.barColumn}>
              <Text
                style={[
                  styles.barValue,
                  isBest && styles.barValueBest,
                  !isBest && !isLatest && index !== 0 && styles.barValueEmpty,
                ]}>
                {isBest || isLatest || index === 0 ? point.score : ' '}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    styles.trendBar,
                    {
                      height: Math.max(8, ((point.score - base) / range) * CHART_HEIGHT),
                      backgroundColor: accent,
                      opacity: isLatest || isBest ? 1 : 0.55,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.trendAxis}>
        <Text style={styles.axisSubLabel}>הראשון מבין המוצגים</Text>
        <Text style={styles.axisSubLabel}>האחרון</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  barColumn: { flex: 1, alignItems: 'center', gap: 3 },
  barTrack: {
    height: CHART_HEIGHT,
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
  },
  bar: {
    width: '78%',
    maxWidth: 22,
    borderTopLeftRadius: radius.sm / 2,
    borderTopRightRadius: radius.sm / 2,
  },
  trendBar: { maxWidth: 30 },
  barValue: { color: colors.text, fontSize: 11, fontWeight: '700' },
  barValueBest: { color: colors.accent },
  barValueEmpty: { color: 'transparent' },
  axisLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  axisLabelToday: { color: colors.accent, fontWeight: '800' },
  axisSubLabel: { color: colors.textFaint, fontSize: 10 },
  chartNote: {
    color: colors.textFaint,
    fontSize: 12,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  trendAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
});
