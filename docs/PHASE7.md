# שלב 7 — PWA להתקנה מהדפדפן

המשתמש בחר להריץ את BRAINTRAINER על הטלפון דרך הדפדפן ולהתקין אותה
מקומית (הוספה למסך הבית), במקום Expo Go. שלב זה הופך את ייצוא ה־Web
ל־PWA מלאה, בלי לגעת במסלול ה־Android הנייטיבי.

## מה הוטמע

- **Manifest** (`public/manifest.webmanifest`): שם BrainTrainer, עברית RTL,
  `display: standalone`, צבעי רקע/ערכת נושא `#0B1220`, אייקונים
  192/512 + maskable 512.
- **אייקונים** נוצרים מ־`assets/source/icon.svg` הקיים דרך
  `npm run generate-assets` (כולל apple-touch-icon 180). ה־PNG אינם
  בריפו, כמו שאר האייקונים.
- **Service worker** (`public/sw.js`): cache גרסתי (`braintrainer-v1`),
  ניווט network-first עם נפילה ל־app shell שמור, נכסים סטטיים
  cache-first — אחרי ביקור ראשון האפליקציה עובדת אופליין.
  `skipWaiting` + מחיקת caches ישנים ב־activate, כך שגרסה חדשה נכנסת
  בלי ניקוי ידני. הרישום ב־`app/_layout.tsx` דרך `src/services/pwa.ts`,
  no-op בנייטיב.
- **תגי head** מוזרקים ל־`dist/index.html` בסקריפט הבנייה
  (`scripts/build-pwa.mjs`, `npm run build:pwa`): manifest, theme-color,
  תגי Apple, `lang="he" dir="rtl"`. ניסיון עם `app/+html.tsx` + פלט
  static נבדק ונפסל: ה־HTML שנוצר היה בלי חבילת ה־JS (דף מת), ולכן
  נשארנו עם פלט single שעובד + תיקון head.
- **התקנה מהאפליקציה**: מסך ההגדרות מציג כפתור «התקן את האפליקציה»
  כשהדפדפן מציע `beforeinstallprompt`, מצב «כבר מותקנת» ב־standalone,
  והוראות ידניות כנות כשאין הצעה.
- **גיבוי/שחזור JSON** בהגדרות (`src/services/backup.ts`): ייצוא קובץ
  מתוארך, שחזור שמחליף את כל הנתונים עם ולידציה (קובץ שאינו גיבוי
  BrainTrainer נדחה ולא מוחק כלום). עובד גם בנייטיב דרך
  `replaceAllData` טרנזקציוני ב־SQLite; שחזור מקובץ זמין ב־Web.
- תווית האחסון ב־Web עודכנה בכנות: נשמר ב־localStorage, ניקוי נתוני
  דפדפן ימחק — לכן לגבות.

## מגבלות כנות

- התקנה מלאה + אופליין דורשים **HTTPS או localhost** (כלל secure
  context של service workers). מכתובת LAN רגילה (http) זו הוספה למסך
  הבית כקיצור דרך, ותלויה במחשב דולק על אותו Wi-Fi. הפתרון להתקנה
  מלאה: אירוח HTTPS חינמי של `dist/` — הנתונים עדיין רק בטלפון.
- הנתונים ב־PWA הם localStorage לפי origin: שינוי IP/פורט = אחסון
  חדש וריק. הגיבוי הוא הדרך להעביר היסטוריה בין כתובות.
- טרם נבדק על טלפון אמיתי; האימות היה Chromium מובייל מול שרת מקומי.

## אימות

- `npm run typecheck` — נקי.
- `npm test` — 74/74 (68 קודמות + 6 גיבוי/שחזור חדשות).
- `npm run build:pwa` — ייצוא Web + תיקון head; manifest/sw/אייקונים
  ב־`dist/`.
- באנדל Android (`expo export --platform android`) — נבנה, המסלול
  הנייטיבי לא נשבר.
- E2E Chromium (412×915) מול `dist/` מקומי: manifest ו־theme-color,
  service worker פעיל, משחק תגובה מלא עם XP, שרידות ב־localStorage
  אחרי רענון, ייצוא גיבוי שהורד ונבדק, רענון אופליין שמרנדר את
  האפליקציה מה־cache — 15/15, אפס שגיאות JS.
