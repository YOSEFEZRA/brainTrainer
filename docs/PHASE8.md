# Phase 8 — PWA בכתובת HTTPS קבועה (GitHub Pages)

## מה הוטמע
- פריסה אוטומטית ל־GitHub Pages בכל דחיפה ל־`main` (וגם ידנית):
  `.github/workflows/deploy-pwa.yml` — `npm ci`, בניית PWA עם
  `EXPO_BASE_URL=/brainTrainer`, והעלאת `dist/` כ־Pages artifact.
- כתובת קבועה: https://yosefezra.github.io/brainTrainer/ — התקנה מלאה
  ואופליין, בלי תלות במחשב הביתי או ב־Wi-Fi.
- תמיכת נתיב־משנה (subpath) באותו קוד:
  - `app.config.js` — הופך את `EXPO_BASE_URL` ל־`experiments.baseUrl`
    של Expo; בלי המשתנה הבנייה המקומית והנייטיב לא משתנים.
  - `public/manifest.webmanifest` — `id`/`start_url`/`scope`/אייקונים
    יחסיים, עובד בשורש וגם תחת `/brainTrainer/`.
  - `public/sw.js` — נכסי ליבה ו־fallback יחסיים ל־scope של ה־worker
    (cache `braintrainer-v2`).
  - `src/services/pwa.ts` — רישום ה־service worker נגזר מקישור
    ה־manifest, כך שה־scope נכון בשני המצבים.
  - `scripts/build-pwa.mjs` — תגי head עם קידומת base, העתקת
    `index.html` ל־`404.html` (fallback לקישורים עמוקים ב־Pages)
    וקובץ `.nojekyll`.
- הבנייה המקומית (LAN, שורש) נשארת כפי שהייתה: `npm run build:pwa`
  בלי משתנה סביבה.

## מעבר נתונים מהקיצור המקומי
ההתקדמות בכתובת הרשת הביתית (origin שונה) לא עוברת אוטומטית:
ייצוא גיבוי מהגדרות הקיצור הישן ← שחזור מגיבוי באפליקציה המותקנת
מהכתובת הקבועה ← מחיקת הקיצור הישן.

## אימות
- typecheck + בדיקות יחידה.
- בנייה מקומית עם `EXPO_BASE_URL=/brainTrainer`, הגשה תחת
  `/brainTrainer/` ובדיקת E2E בדפדפן: טעינה, manifest, service worker,
  משחק ושרידות, רענון אופליין וקישור עמוק.
- אחרי הדחיפה: בדיקת ריצת ה־Actions והכתובת החיה ב־HTTPS.

## פתוח
- אם GitHub Pages לא מופעל בריפו, צריך הפעלה חד־פעמית בהגדרות:
  Settings ← Pages ← Source: GitHub Actions.
- טרם נבדק על טלפון אמיתי מהכתובת הקבועה.
