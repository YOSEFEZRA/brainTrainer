import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, Chip, EmptyState, Screen, SectionTitle } from '../../src/components/ui';
import { getGameById } from '../../src/constants/games';
import { colors, radius, spacing } from '../../src/constants/theme';
import { he } from '../../src/i18n';
import type { DifficultyId } from '../../src/types/game';

export default function GameDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const game = getGameById(id);
  const [difficulty, setDifficulty] = useState<DifficultyId>('easy');

  if (!game) {
    return (
      <Screen>
        <BackButton />
        <EmptyState
          icon="alert-circle-outline"
          title="המשחק לא נמצא"
          message="הקישור הזה לא מוביל למשחק קיים בספרייה."
        />
      </Screen>
    );
  }

  const selected = game.difficulties.find((d) => d.id === difficulty);

  return (
    <Screen>
      <BackButton />

      <View style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: `${game.accent}26` }]}>
          <Ionicons
            name={game.icon as keyof typeof Ionicons.glyphMap}
            size={40}
            color={game.accent}
          />
        </View>
        <Text style={styles.title}>{game.titleHe}</Text>
        <Text style={styles.titleEn}>
          {game.titleEn} · {game.categoryLabelHe} · {he.common.minutes(game.estimatedMinutes)}
        </Text>
        <Text style={styles.description}>{game.descriptionHe}</Text>
      </View>

      <View style={styles.section}>
        <SectionTitle title="איך משחקים" />
        <Card>
          {game.instructionsHe.map((step, index) => (
            <View key={step} style={styles.stepRow}>
              <View style={[styles.stepNumber, { backgroundColor: `${game.accent}26` }]}>
                <Text style={[styles.stepNumberText, { color: game.accent }]}>{index + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="דרגת קושי" hint={selected ? selected.detailHe : undefined} />
        <View style={styles.chips}>
          {game.difficulties.map((option) => (
            <Chip
              key={option.id}
              label={option.labelHe}
              selected={difficulty === option.id}
              onPress={() => setDifficulty(option.id)}
            />
          ))}
        </View>
      </View>

      <Card style={styles.phaseNotice}>
        <Ionicons name="construct-outline" size={22} color={colors.highlight} />
        <View style={styles.phaseNoticeBody}>
          <Text style={styles.phaseNoticeTitle}>{he.common.comingInPhase(game.availableInPhase)}</Text>
          <Text style={styles.phaseNoticeText}>
            בשלב הנוכחי נבנתה התשתית: ניווט, ספריית משחקים ועיצוב. מנגנון המשחק, הניקוד ושמירת
            התוצאות יתווספו בשלבים הבאים — בלי כפתור התחלה מזויף.
          </Text>
        </View>
      </Card>

      <View style={styles.section}>
        <SectionTitle title="היסטוריית ביצועים" />
        <EmptyState
          icon="stats-chart-outline"
          title="עדיין אין היסטוריה"
          message="אחרי שתשחקו במשחק הזה, התוצאות והשיא האישי יופיעו כאן."
        />
      </View>
    </Screen>
  );
}

function BackButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="חזרה"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/games'))}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
      <Ionicons name="arrow-forward" size={20} color={colors.text} />
      <Text style={styles.backText}>חזרה</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  backText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.8 },
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  heroIcon: {
    width: 84,
    height: 84,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', textAlign: 'center' },
  titleEn: { color: colors.textFaint, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  description: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    maxWidth: 460,
  },
  section: { gap: spacing.md },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: 4 },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontSize: 14, fontWeight: '800' },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  phaseNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    borderColor: 'rgba(255, 77, 109, 0.4)',
    backgroundColor: colors.highlightSoft,
  },
  phaseNoticeBody: { flex: 1, gap: 2 },
  phaseNoticeTitle: { color: colors.text, fontSize: 16, fontWeight: '800', textAlign: 'right' },
  phaseNoticeText: { color: colors.textMuted, fontSize: 14, lineHeight: 21, textAlign: 'right' },
});
