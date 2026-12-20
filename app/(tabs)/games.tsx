import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GameCard } from '../../src/components/GameCard';
import { Chip, EmptyState, Screen } from '../../src/components/ui';
import { CATEGORY_FILTERS, GAMES } from '../../src/constants/games';
import { colors, spacing } from '../../src/constants/theme';
import { filterGames } from '../../src/services/catalog';
import type { GameCategory } from '../../src/types/game';

export default function GamesScreen() {
  const [category, setCategory] = useState<GameCategory | 'all'>('all');
  const visibleGames = useMemo(() => filterGames(GAMES, category), [category]);

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>ספריית המשחקים</Text>
        <Text style={styles.subtitle}>שלושה משחקי אימון קוגניטיבי — לפי קטגוריה</Text>
      </View>

      <View style={styles.chips}>
        {CATEGORY_FILTERS.map((filter) => (
          <Chip
            key={filter.id}
            label={filter.labelHe}
            selected={category === filter.id}
            onPress={() => setCategory(filter.id)}
          />
        ))}
      </View>

      {visibleGames.length > 0 ? (
        <View style={styles.list}>
          {visibleGames.map((game) => (
            <GameCard key={game.id} game={game} onPress={() => router.push(`/game/${game.id}`)} />
          ))}
        </View>
      ) : (
        <EmptyState
          icon="search-outline"
          title="אין משחקים בקטגוריה הזו"
          message="נסו לבחור קטגוריה אחרת."
        />
      )}

      <Text style={styles.note}>
        כל שלושת המשחקים שחיקים. התוצאות נשמרות כרגע בזיכרון בלבד — שמירה קבועה תגיע בשלב 3.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'right' },
  subtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  list: { gap: spacing.md },
  note: { color: colors.textFaint, fontSize: 13, lineHeight: 19, textAlign: 'right' },
});
