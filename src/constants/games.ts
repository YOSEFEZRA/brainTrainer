import type { GameCategory, GameDefinition } from '../types/game.ts';
import { colors } from './theme.ts';

const standardDifficulties = (easy: string, medium: string, hard: string) => [
  { id: 'easy' as const, labelHe: 'קל', detailHe: easy },
  { id: 'medium' as const, labelHe: 'בינוני', detailHe: medium },
  { id: 'hard' as const, labelHe: 'קשה', detailHe: hard },
];

/**
 * The games catalog: metadata for the three playable MVP games (Phase 2).
 * Mechanics live in src/services/*-game.ts and src/components/games/.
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
];

export const CATEGORY_FILTERS: { id: GameCategory | 'all'; labelHe: string }[] = [
  { id: 'all', labelHe: 'הכל' },
  { id: 'memory', labelHe: 'זיכרון' },
  { id: 'reaction', labelHe: 'מהירות תגובה' },
  { id: 'logic-math', labelHe: 'לוגיקה ומתמטיקה' },
];

export function getGameById(id: string | undefined): GameDefinition | undefined {
  return GAMES.find((game) => game.id === id);
}
