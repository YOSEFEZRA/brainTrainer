/** Small shared formatters for game screens and results. */

/** Seconds → "מ:שש" clock text, e.g. 75 → "1:15". */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Hebrew duration phrase for result summaries, e.g. "דקה ו־15 שניות". */
export function formatDurationHe(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  if (minutes === 0) return `${seconds} שניות`;
  const minutePart = minutes === 1 ? 'דקה' : `${minutes} דקות`;
  if (seconds === 0) return minutePart;
  return `${minutePart} ו־${seconds} שניות`;
}

/**
 * Short Hebrew date-time for history rows: "היום 14:32", "אתמול 09:05",
 * otherwise "21/12/2026 14:32". Local time, `now` injectable for tests.
 */
export function formatPlayedAtHe(playedAt: number, now: number = Date.now()): string {
  const date = new Date(playedAt);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const startOfDay = (value: number) => {
    const d = new Date(value);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const dayDiff = Math.round((startOfDay(now) - startOfDay(playedAt)) / 86_400_000);
  if (dayDiff === 0) return `היום ${time}`;
  if (dayDiff === 1) return `אתמול ${time}`;
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()} ${time}`;
}
