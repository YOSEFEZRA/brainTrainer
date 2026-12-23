import type { GameCategory, GameDefinition } from '../types/game.ts';
import { colors } from './theme.ts';

const standardDifficulties = (easy: string, medium: string, hard: string) => [
  { id: 'easy' as const, labelHe: 'קל', detailHe: easy },
  { id: 'medium' as const, labelHe: 'בינוני', detailHe: medium },
  { id: 'hard' as const, labelHe: 'קשה', detailHe: hard },
];

/**
 * The games catalog: metadata for the playable games (three MVP games from
 * Phase 2, Stroop from Phase 6, Code Breaker from Phase 9, Reaction
 * Trainer from Phase 10, Sudoku from Phase 11). Mechanics live
 * in src/services/*-game.ts
 * and src/components/games/.
 */
export const GAMES: GameDefinition[] = [
  {
    id: 'memory-match',
    titleHe: 'התאמת זיכרון',
    titleEn: 'Memory Match',
    category: 'memory',
    categoryLabelHe: 'זיכרון',
    taglineHe: 'מצאו את כל הזוגות התואמים',
    descriptionHe:
      'משחק קלפים קלאסי לאימון הזיכרון החזותי: הופכים קלפים, זוכרים את מיקומם ומתאימים זוגות זהים בכמה שפחות ניסיונות.',
    instructionsHe: [
      'בכל תור הופכים שני קלפים.',
      'אם שני הקלפים זהים — הם נשארים גלויים.',
      'אם הם שונים — הם מתהפכים בחזרה, וצריך לזכור את מיקומם.',
      'המשחק מסתיים כשכל הזוגות נמצאו. הניקוד מתחשב בזמן, בניסיונות ובטעויות.',
    ],
    estimatedMinutes: 3,
    accent: colors.primary,
    icon: 'albums-outline',
    difficulties: standardDifficulties('6 זוגות', '8 זוגות', '12 זוגות'),
    availableInPhase: 2,
  },
  {
    id: 'reaction-test',
    titleHe: 'מבחן תגובה',
    titleEn: 'Reaction Test',
    category: 'reaction',
    categoryLabelHe: 'מהירות תגובה',
    taglineHe: 'כמה מהר תגיבו לגירוי?',
    descriptionHe:
      'מדידת זמן תגובה חזותי במילישניות: ממתינים לשינוי על המסך ולוחצים ברגע שהוא מופיע, לאורך כמה סבבים.',
    instructionsHe: [
      'המתינו בסבלנות — המסך ישתנה אחרי זמן אקראי.',
      'ברגע שהגירוי מופיע, לחצו על המסך מהר ככל האפשר.',
      'לחיצה מוקדמת מדי נחשבת תגובה מוקדמת ומתועדת.',
      'בסיום תראו ממוצע, חציון, ותוצאה הטובה והחלשה ביותר.',
    ],
    estimatedMinutes: 2,
    accent: colors.accent,
    icon: 'flash-outline',
    difficulties: standardDifficulties('5 סבבים', '8 סבבים', '12 סבבים'),
    availableInPhase: 2,
  },
  {
    id: 'number-sequences',
    titleHe: 'סדרות מספרים',
    titleEn: 'Number Sequences',
    category: 'logic-math',
    categoryLabelHe: 'חשיבה לוגית ומתמטית',
    taglineHe: 'גלו את החוקיות והשלימו את החסר',
    descriptionHe:
      'בכל שאלה מוצגת סדרת מספרים עם איבר חסר. מזהים את הדפוס הלוגי או המתמטי ובוחרים את המספר הנכון.',
    instructionsHe: [
      'התבוננו בסדרת המספרים ונסו לזהות את החוקיות.',
      'בחרו את המספר שמשלים את האיבר החסר.',
      'הדפוסים משתנים: חיבור, כפל, ריבועים, לסירוגין ועוד.',
      'הניקוד מתחשב בדיוק ובזמן התגובה.',
    ],
    estimatedMinutes: 4,
    accent: colors.highlight,
    icon: 'calculator-outline',
    difficulties: standardDifficulties('דפוסים בסיסיים', 'דפוסים משולבים', 'דפוסים מורכבים'),
    availableInPhase: 2,
  },
  {
    id: 'stroop',
    titleHe: 'צבע מול מילה',
    titleEn: 'Stroop',
    category: 'attention',
    categoryLabelHe: 'קשב ובקרה',
    taglineHe: 'לחצו על צבע הדיו, לא על המילה',
    descriptionHe:
      'המילה "אדום" כתובה בכחול — על מה לוחצים? על הכחול. משחק Stroop קלאסי לאימון קשב ובקרה: מתעלמים ממשמעות המילה ובוחרים את צבע הדיו, מהר ככל האפשר, במשך 30 שניות.',
    instructionsHe: [
      'בכל ניסיון מופיעה מילה של צבע, כתובה בצבע דיו כלשהו.',
      'לחצו על הכפתור של צבע הדיו — לא על הצבע שהמילה אומרת.',
      'לפעמים המילה והדיו תואמים, ולפעמים הם מבלבלים בכוונה.',
      'יש 30 שניות: תשובה נכונה שווה 100 נקודות, ורצף נכונות מוסיף בונוס.',
      'שימו לב: הכפתורים מסומנים בשם הצבע, אבל המשחק דורש הבחנה בין צבעים ואינו מתאים לכל לקות ראיית צבעים.',
    ],
    estimatedMinutes: 1,
    accent: '#FF8A3D',
    icon: 'color-palette-outline',
    difficulties: standardDifficulties(
      '4 צבעים · חצי מבלבלים',
      '4 צבעים · רוב מבלבלים',
      '6 צבעים · כמעט הכול מבלבל',
    ),
    availableInPhase: 6,
  },
  {
    id: 'code-breaker',
    titleHe: 'מפצח הקוד',
    titleEn: 'Code Breaker',
    category: 'logic-math',
    categoryLabelHe: 'חשיבה לוגית ומתמטית',
    taglineHe: 'פצחו את הקוד הסודי בכמה שפחות ניסיונות',
    descriptionHe:
      'המחשב מסתיר קוד של 4 ספרות שונות (0–9, גם אפס בהתחלה). בכל ניסיון בוחרים 4 ספרות שונות ומקבלים צבע לכל ספרה: ירוק — נכונה ובמקום הנכון, צהוב — נמצאת בקוד אבל במקום אחר, אדום — לא בקוד. בעזרת הרמזים מצמצמים אפשרויות עד לפריצה, בכמה שפחות ניסיונות.',
    instructionsHe: [
      'בחרו 4 ספרות שונות מהמקלדת — הסדר חשוב, ואפס יכול להיות ראשון.',
      'לחצו "נסו לפרוץ" וקבלו צבע לכל ספרה: ירוק = נכונה ובמקום, צהוב = בקוד במקום אחר, אדום = לא בקוד.',
      'השתמשו ברמזים מההיסטוריה כדי לצמצם אפשרויות בכל ניסיון.',
      'מנצחים כשכל ארבע הספרות ירוקות. פחות ניסיונות ופחות זמן = יותר נקודות.',
    ],
    estimatedMinutes: 3,
    accent: '#2BFF88',
    icon: 'key-outline',
    // Single mode by design (the spec has no difficulty tiers): one option,
    // so no fake easy/hard choice and no free difficulty XP.
    difficulties: [{ id: 'easy' as const, labelHe: 'רגיל', detailHe: 'קוד סודי בן 4 ספרות שונות' }],
    availableInPhase: 9,
  },
  {
    id: 'reaction-trainer',
    titleHe: 'מאמן התגובה',
    titleEn: 'Reaction Trainer',
    category: 'reaction',
    categoryLabelHe: 'מהירות תגובה',
    taglineHe: 'צודו את המטרה הדולקת לפני שתכבה',
    descriptionHe:
      'שש־עשרה מטרות עגולות על רקע כחול עמוק, ורק אחת נדלקת באדום ניאון בכל פעם. לוחצים עליה מהר ככל האפשר לפני שהטבעת נסגרת — 16 מטרות בסך הכול. בניגוד למבחן התגובה, שמודד גירוי אחד, כאן מאמנים חיפוש חזותי ותגובה מהירה שוב ושוב.',
    instructionsHe: [
      'בכל רגע דולקת מטרה אחת בלבד באדום ניאון, עם טבעת שנסגרת סביבה.',
      'לחצו על המטרה הדולקת לפני שהזמן נגמר — אחרת זו החמצה והמטרה הבאה נדלקת.',
      'לחיצה על מטרה כהה היא לחיצה שגויה: היא נספרת, אבל לא מקדמת את המשחק.',
      'יש 16 מטרות בסך הכול. בסיום תראו זמן תגובה ממוצע, המהיר ביותר, פגיעות, החמצות ודיוק.',
    ],
    estimatedMinutes: 1,
    accent: '#FF3B30',
    icon: 'locate-outline',
    // The spec has no difficulty tiers; the existing pattern maps to the
    // reaction window (harder = target stays lit for less time).
    difficulties: standardDifficulties(
      'מטרה דולקת 2.5 שניות',
      'מטרה דולקת 1.8 שניות',
      'מטרה דולקת 1.2 שניות',
    ),
    availableInPhase: 10,
  },
  {
    id: 'sudoku',
    titleHe: 'סודוקו',
    titleEn: 'Sudoku',
    category: 'logic-math',
    categoryLabelHe: 'חשיבה לוגית ומתמטית',
    taglineHe: 'מלאו את הלוח — כל ספרה פעם אחת בכל שורה, עמודה וריבוע',
    descriptionHe:
      'סודוקו קלאסי 9×9 שנוצר מחדש בכל משחק, עם פתרון יחיד מובטח. בוחרים דרגת קושי, ממלאים ספרות, מסמנים מועמדות במצב הערות, ויכולים להשתמש בעד שלושה רמזים. השעון רץ, טעויות נספרות, ובסיום רואים זמן, טעויות ורמזים — והסטטיסטיקה מצטברת לאורך זמן.',
    instructionsHe: [
      'בחרו תא ריק ולחצו על ספרה מהלוח שלמטה. מספרים נתונים אי אפשר לשנות.',
      'בכל שורה, עמודה וריבוע 3×3 כל ספרה 1–9 מופיעה בדיוק פעם אחת.',
      'מצב הערות מאפשר לסמן ספרות מועמדות קטנות בתא לפני שמחליטים.',
      'ספרה שגויה תסומן באדום ותיספר כטעות. יש עד 3 רמזים בכל חידה.',
      'החידה מושלמת כשהלוח מלא ונכון. פחות זמן, טעויות ורמזים = יותר נקודות.',
    ],
    estimatedMinutes: 8,
    accent: '#38BDF8',
    icon: 'grid-outline',
    difficulties: standardDifficulties(
      'כ־42 מספרים נתונים',
      'כ־33 מספרים נתונים',
      'כ־27 מספרים נתונים',
    ),
    availableInPhase: 11,
  },
];


export const CATEGORY_FILTERS: { id: GameCategory | 'all'; labelHe: string }[] = [
  { id: 'all', labelHe: 'הכל' },
  { id: 'memory', labelHe: 'זיכרון' },
  { id: 'reaction', labelHe: 'מהירות תגובה' },
  { id: 'logic-math', labelHe: 'לוגיקה ומתמטיקה' },
  { id: 'attention', labelHe: 'קשב ובקרה' },
];

export function getGameById(id: string | undefined): GameDefinition | undefined {
  return GAMES.find((game) => game.id === id);
}
