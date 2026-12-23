import type { GameSession } from '../types/game.ts';
import { parseWebStore } from './web-store.ts';

/**
 * Backup export/import (Phase 7 — PWA).
 *
 * In the PWA the data lives in the browser's localStorage, which the user
 * (or the browser) can clear — so a one-tap JSON backup in Settings is the
 * safety net. The format wraps the same validated store shape the web
 * backend uses, so importing reuses the defensive parser: unknown games,
 * corrupted rows and non-string settings are dropped, never fatal.
 */
export interface BackupData {
  sessions: GameSession[];
  settings: Record<string, string>;
}

export const BACKUP_APP_ID = 'braintrainer';
export const BACKUP_VERSION = 1;

export function createBackupJson(data: BackupData, now: number): string {
  const nextId = data.sessions.reduce((max, session) => Math.max(max, session.id), 0) + 1;
  return JSON.stringify(
    {
      app: BACKUP_APP_ID,
      backupVersion: BACKUP_VERSION,
      exportedAt: new Date(now).toISOString(),
      data: { version: 1, nextId, sessions: data.sessions, settings: data.settings },
    },
    null,
    2,
  );
}

/**
 * Parse a backup file. Returns null when the file is not a BrainTrainer
 * backup at all (wrong app / not JSON / no data object) so the UI can say
 * so instead of wiping current data with an empty import. A valid backup
 * with zero sessions is allowed (it is a deliberate restore-to-empty).
 */
export function parseBackupJson(json: string): BackupData | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const raw = parsed as Record<string, unknown>;
  if (raw.app !== BACKUP_APP_ID || !raw.data || typeof raw.data !== 'object') return null;
  const store = parseWebStore(JSON.stringify(raw.data));
  // Guarantee unique positive ids even if the file was hand-edited.
  const seen = new Set<number>();
  let nextFree = store.sessions.reduce((max, s) => Math.max(max, s.id), 0) + 1;
  const sessions = store.sessions.map((session) => {
    if (session.id > 0 && !seen.has(session.id)) {
      seen.add(session.id);
      return session;
    }
    const id = nextFree++;
    seen.add(id);
    return { ...session, id };
  });
  return { sessions, settings: store.settings };
}

export function backupFileName(now: number): string {
  const date = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `braintrainer-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}
