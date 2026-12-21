import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Card, PrimaryButton, Screen, SectionTitle } from '../../src/components/ui';
import { colors, radius, spacing } from '../../src/constants/theme';
import { useAppState } from '../../src/store/app-context';

export default function ProfileScreen() {
  const { displayName, setDisplayName, summary, engagement, isReady } = useAppState();
  const [draft, setDraft] = useState(displayName);
  const [saved, setSaved] = useState(false);
  const editedRef = useRef(false);

  // The stored name loads asynchronously; reflect it until the user edits.
  useEffect(() => {
    if (isReady && !editedRef.current) setDraft(displayName);
  }, [isReady, displayName]);

  const save = () => {
    setDisplayName(draft.trim());
    setSaved(true);
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>פרופיל</Text>
        <Text style={styles.subtitle}>פרופיל מקומי, על המכשיר בלבד</Text>
      </View>

      <Card style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{displayName.trim().charAt(0) || '?'}</Text>
        </View>
        <Text style={styles.profileName}>{displayName || 'אורח'}</Text>
        <Text style={styles.profileMeta}>
          {summary.totalSessions} אימונים · {summary.currentStreakDays} ימי רצף · רמה{' '}
          {engagement.level.level} · {engagement.totalXp} נקודות ניסיון ·{' '}
          {engagement.unlockedCount}/{engagement.achievements.length} הישגים
        </Text>
      </Card>

      <View style={styles.section}>
        <SectionTitle title="שם תצוגה" />
        <Card style={styles.formCard}>
          <TextInput
            value={draft}
            onChangeText={(text) => {
              editedRef.current = true;
              setDraft(text);
              setSaved(false);
            }}
            placeholder="איך לקרוא לכם?"
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            textAlign="right"
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={save}
          />
          <PrimaryButton label={saved ? 'נשמר ✓' : 'שמירה'} icon="save-outline" onPress={save} />
          <Text style={styles.note}>
            השם נשמר במכשיר ויישאר גם אחרי סגירת האפליקציה.
          </Text>
        </Card>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/settings')}
        style={({ pressed }) => [styles.settingsRow, pressed && styles.pressed]}>
        <Ionicons name="settings-outline" size={22} color={colors.textMuted} />
        <Text style={styles.settingsText}>הגדרות</Text>
        <Ionicons name="chevron-back" size={20} color={colors.textFaint} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'right' },
  subtitle: { color: colors.textMuted, fontSize: 15, textAlign: 'right' },
  profileCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.primary, fontSize: 32, fontWeight: '800' },
  profileName: { color: colors.text, fontSize: 22, fontWeight: '800' },
  profileMeta: { color: colors.textMuted, fontSize: 14 },
  section: { gap: spacing.md },
  formCard: { gap: spacing.md },
  input: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
  },
  note: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'right' },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  settingsText: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
  pressed: { opacity: 0.85 },
});
