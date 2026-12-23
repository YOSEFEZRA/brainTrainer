import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';

import { Card, Chip, Screen, SectionTitle } from '../src/components/ui';
import { colors, spacing } from '../src/constants/theme';
import { supportedLocales } from '../src/i18n';
import { backupFileName } from '../src/services/backup';
import { usePwaInstall } from '../src/services/pwa';
import { STORAGE_KIND_LABEL_HE } from '../src/services/storage';
import { useAppState } from '../src/store/app-context';

export default function SettingsScreen() {
  const { soundEnabled, setSoundEnabled, storageKind, schemaVersion, summary, exportBackup, importBackup } =
    useAppState();
  const pwa = usePwaInstall();
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  const onExportBackup = async () => {
    const json = exportBackup();
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = backupFileName(Date.now());
      link.click();
      URL.revokeObjectURL(url);
      setBackupMessage('קובץ הגיבוי הורד. שמור אותו במקום בטוח.');
    } else {
      await Share.share({ title: 'גיבוי BrainTrainer', message: json }).catch(() => undefined);
    }
  };

  const onImportBackup = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const count = await importBackup(await file.text());
        setBackupMessage(`הגיבוי שוחזר: ${count} אימונים. הנתונים הקודמים הוחלפו.`);
      } catch {
        setBackupMessage('הקובץ אינו גיבוי תקין של BrainTrainer — שום דבר לא שונה.');
      }
    };
    input.click();
  };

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
            .
          </Text>
          <View style={styles.chips}>
            <Chip label="ייצוא גיבוי (JSON)" selected onPress={onExportBackup} />
            {Platform.OS === 'web' ? (
              <Chip label="שחזור מגיבוי" onPress={onImportBackup} />
            ) : null}
          </View>
          <Text style={styles.note}>
            שחזור מחליף את כל הנתונים הנוכחיים בנתוני הקובץ. בגרסת הדפדפן הנתונים נשמרים
            ב־localStorage, וניקוי נתוני דפדפן ימחק אותם — מומלץ לייצא גיבוי מדי פעם.
          </Text>
          {backupMessage ? <Text style={styles.note}>{backupMessage}</Text> : null}
        </Card>
      </View>

      {pwa.isWeb ? (
        <View style={styles.section}>
          <SectionTitle title="התקנה על הטלפון" />
          <Card style={styles.card}>
            {pwa.installed ? (
              <Text style={styles.note}>האפליקציה כבר מותקנת ורצה ממסך הבית. 🎉</Text>
            ) : pwa.canInstall ? (
              <>
                <Text style={styles.note}>
                  אפשר להתקין את BrainTrainer על מסך הבית, עם אייקון ועבודה אופליין.
                </Text>
                <View style={styles.chips}>
                  <Chip
                    label="התקן את האפליקציה"
                    selected
                    onPress={() => void pwa.promptInstall()}
                  />
                </View>
              </>
            ) : (
              <Text style={styles.note}>
                כדי להתקין: פתח את תפריט הדפדפן (⋮) ובחר «הוסף למסך הבית» / «התקן אפליקציה».
                התקנה מלאה עם עבודה אופליין דורשת כתובת HTTPS (או localhost); מכתובת רשת
                מקומית רגילה (http) זה ייצור קיצור דרך, והאפליקציה תעבוד כשהמחשב דולק ומחובר
                לאותו Wi-Fi.
              </Text>
            )}
          </Card>
        </View>
      ) : null}

      <Text style={styles.version}>BrainTrainer · גרסה 1.0.0 · שלב 7 — PWA</Text>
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
