import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../constants/theme';
import { he } from '../i18n';
import type { GameDefinition } from '../types/game';

export function GameCard({ game, onPress }: { game: GameDefinition; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.titleHe}, ${game.categoryLabelHe}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={[styles.iconWrap, { backgroundColor: `${game.accent}26` }]}>
        <Ionicons
          name={game.icon as keyof typeof Ionicons.glyphMap}
          size={28}
          color={game.accent}
        />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{game.titleHe}</Text>
          <Text style={styles.titleEn}>{game.titleEn}</Text>
        </View>
        <Text style={styles.tagline}>{game.taglineHe}</Text>
        <View style={styles.metaRow}>
          <View style={styles.metaPill}>
            <Text style={styles.metaText}>{game.categoryLabelHe}</Text>
          </View>
          <View style={styles.metaPill}>
            <Ionicons name="time-outline" size={13} color={colors.textMuted} />
            <Text style={styles.metaText}>{he.common.minutes(game.estimatedMinutes)}</Text>
          </View>
          <View style={styles.metaPill}>
            <Text style={styles.metaText}>
              {game.difficulties.map((d) => d.labelHe).join(' · ')}
            </Text>
          </View>
        </View>
      </View>
      <Ionicons name="chevron-back" size={20} color={colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  pressed: { opacity: 0.85 },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, flexWrap: 'wrap' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'right' },
  titleEn: { color: colors.textFaint, fontSize: 12, fontWeight: '600' },
  tagline: { color: colors.textMuted, fontSize: 14, textAlign: 'right' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 2 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  metaText: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
});
