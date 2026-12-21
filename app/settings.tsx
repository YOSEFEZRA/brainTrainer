import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { Card, Chip, Screen, SectionTitle } from '../src/components/ui';
import { colors, spacing } from '../src/constants/theme';
import { supportedLocales } from '../src/i18n';
import { STORAGE_KIND_LABEL_HE } from '../src/services/storage';
import { useAppState } from '../src/store/app-context';

export default function SettingsScreen() {
  const { soundEnabled, setSoundEnabled, storageKind, schemaVersion, summary } = useAppState();

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="חזרה"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Ionicons name="arrow-forward" size={20} color={colors.text} />
        <Text style={styles.backText}>חזרה</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.title}>הגדרות</Text>
      </View>

      <View style={styles.section}>
        <SectionTitle title="שפה" />
        <Card style={styles.card}>
          <View style={styles.chips}>
            {supportedLocales.map((locale) => (
              <Chip
                key={locale.id}
                label={locale.available ? locale.label : `${locale.label} · בקרוב`}
                selected={locale.id === 'he'}
                disabled={!locale.available}
                onPress={() => undefined}
              />
            ))}
          </View>
          <Text style={styles.note}>
            עברית (מימין לשמאל) היא שפת הממשק כרגע. התשתית מוכנה לאנגלית, שתתווסף עם תרגום
            מלא של כל המסכים.
          </Text>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="מראה" />
        <Card style={styles.card}>
          <View style={styles.chips}>
            <Chip label="כהה" selected onPress={() => undefined} />
            <Chip label="בהיר · בקרוב" disabled />
          </View>
          <Text style={styles.note}>הערכת הנושא הכהה היא ברירת המחדל והאפשרות היחידה כרגע.</Text>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="צלילים" />
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>אפקטי קול במשחקים</Text>
              <Text style={styles.note}>
                המשחקים עדיין בלי צלילים; ההעדפה נשמרת במכשיר ותופעל כשייווספו צלילים.
              </Text>
            </View>
            <View style={{ direction: 'ltr' }}>
              <Switch
              value={soundEnabled}
              onValueChange={setSoundEnabled}
              trackColor={{ false: colors.surfaceRaised, true: colors.primary }}
              thumbColor="#FFFFFF"
                accessibilityLabel="אפקטי קול במשחקים"
              />
            </View>
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="נתונים" />
        <Card style={styles.card}>
          <Text style={styles.rowTitle}>
            {summary.totalSessions > 0
              ? `${summary.totalSessions} אימונים שמורים במכשיר`
              : 'עדיין אין אימונים שמורים'}
          </Text>
          <Text style={styles.note}>
            האפליקציה פועלת בלי חיבור לאינטרנט ואינה שולחת נתונים לשום שרת.{' '}
            {storageKind ? STORAGE_KIND_LABEL_HE[storageKind] : 'טוען אחסון…'}
            {storageKind === 'sqlite' && schemaVersion
              ? ` · גרסת סכמה ${schemaVersion}`
              : ''}
            . גיבוי ושחזור יתווספו בשלב 7.
          </Text>
        </Card>
      </View>

      <Text style={styles.version}>BrainTrainer · גרסה 1.0.0 · שלב 3 — נתונים מקומיים</Text>
    </Screen>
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
  header: { gap: 2 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'right' },
  section: { gap: spacing.md },
  card: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'right' },
  note: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'right' },
  version: { color: colors.textFaint, fontSize: 12, textAlign: 'center' },
});
