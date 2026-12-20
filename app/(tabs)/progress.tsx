import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Card, EmptyState, Screen, SectionTitle } from '../../src/components/ui';
import { GAMES } from '../../src/constants/games';
import { colors, radius, spacing } from '../../src/constants/theme';

export default function ProgressScreen() {
  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>התקדמות</Text>
        <Text style={styles.subtitle}>כל האימונים שלכם, במקום אחד</Text>
      </View>

      <View style={styles.statsRow}>
        <SummaryTile value="0" label="אימונים סך הכל" />
        <SummaryTile value="0" label="דקות אימון כולל" />
        <SummaryTile value="—" label="דיוק ממוצע" />
      </View>

      <View style={styles.section}>
        <SectionTitle title="פעילות לאורך זמן" />
        <EmptyState
          icon="stats-chart-outline"
          title="עדיין אין נתונים לגרף"
          message="הגרפים ייבנו מהאימונים האמיתיים שלכם, החל מהמשחק הראשון בשלב 2 ושמירת הנתונים בשלב 3."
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
                <Text style={styles.gameMeta}>0 אימונים · אין שיא אישי עדיין</Text>
              </View>
            </Card>
          ))}
        </View>
      </View>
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
});
