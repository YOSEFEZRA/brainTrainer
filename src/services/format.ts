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
