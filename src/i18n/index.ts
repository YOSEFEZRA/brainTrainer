/**
 * Minimal i18n structure. Hebrew (RTL) is the only shipped locale in Phase 1;
 * English strings will be added alongside the Phase 2 games. UI copy that is
 * shared across screens lives here so adding a locale is a data change, not
 * a screen rewrite.
 */
export type Locale = 'he' | 'en';

export const supportedLocales: { id: Locale; label: string; available: boolean }[] = [
  { id: 'he', label: 'עברית', available: true },
  { id: 'en', label: 'English', available: false },
];

export const he = {
  appName: 'BrainTrainer',
  tabs: {
    home: 'בית',
    games: 'משחקים',
    progress: 'התקדמות',
    challenges: 'אתגרים',
    profile: 'פרופיל',
  },
  common: {
    comingInPhase: (phase: number) => `המשחק יתווסף בשלב ${phase}`,
    noSessionsYet: 'עדיין אין אימונים',
    minutes: (n: number) => `כ־${n} דקות`,
  },
} as const;

export type Strings = typeof he;
