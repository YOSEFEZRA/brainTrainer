import { Platform } from 'react-native';

import type { GameResult, GameSession } from '../types/game';
import { sanitizeMetrics } from './database';
import { openSqliteBackend } from './sqlite-backend';
import { emptyWebStore, parseWebStore, serializeWebStore, type WebStoreData } from './web-store';

/**
 * Durable storage (Phase 3) with an honest fallback chain:
 *
 * - Android/iOS: Expo SQLite (`braintrainer.db`), migrated to SCHEMA_VERSION.
 * - Web preview: localStorage. expo-sqlite on web needs cross-origin
 *   isolation headers a static preview does not provide, so the preview
 *   persists in the browser instead — and the UI labels it as such.
 * - Anything failing (SQLite unavailable, newer schema, storage blocked):
 *   in-memory only for this run, labeled in the UI. Nothing pretends to be
 *   saved when it is not.
 */
export type StorageKind = 'sqlite' | 'web-local' | 'memory';

export interface StorageBackend {
  kind: StorageKind;
  /** Schema version when kind is sqlite, else null. */
  schemaVersion: number | null;
  loadSessions(): Promise<GameSession[]>;
  loadSettings(): Promise<Record<string, string>>;
  insertSession(result: GameResult): Promise<GameSession>;
  saveSetting(key: string, value: string): Promise<void>;
  /** Replace all sessions+settings (backup restore). Returns stored sessions. */
  replaceAll(sessions: GameSession[], settings: Record<string, string>): Promise<GameSession[]>;
}

export const STORAGE_KIND_LABEL_HE: Record<StorageKind, string> = {
  sqlite: 'נשמר במכשיר (SQLite)',
  'web-local': 'נשמר במכשיר בדפדפן (localStorage) — ניקוי נתוני דפדפן ימחק אותו, לכן כדאי לגבות',
  memory: 'אחסון קבוע לא זמין כרגע — הנתונים נשמרים בזיכרון בלבד בהפעלה זו',
};

const WEB_STORE_KEY = 'braintrainer.store.v1';

function memoryBackend(seed?: WebStoreData): StorageBackend {
  const data = seed ?? emptyWebStore();
  return {
    kind: 'memory',
    schemaVersion: null,
    loadSessions: async () => [...data.sessions],
    loadSettings: async () => ({ ...data.settings }),
    insertSession: async (result) => {
      const session: GameSession = {
        ...result,
        metrics: sanitizeMetrics(result.metrics),
        id: data.nextId++,
      };
      data.sessions = [session, ...data.sessions];
      return session;
    },
    saveSetting: async (key, value) => {
      data.settings[key] = value;
    },
    replaceAll: async (sessions, settings) => {
      data.sessions = [...sessions];
      data.settings = { ...settings };
      data.nextId = sessions.reduce((max, session) => Math.max(max, session.id), 0) + 1;
      return [...data.sessions];
    },
  };
}

function webLocalBackend(): StorageBackend {
  const read = (): WebStoreData => parseWebStore(globalThis.localStorage.getItem(WEB_STORE_KEY));
  const write = (data: WebStoreData) =>
    globalThis.localStorage.setItem(WEB_STORE_KEY, serializeWebStore(data));
  // Probe once: some browsers expose localStorage but throw on write.
  write(read());
  return {
    kind: 'web-local',
    schemaVersion: null,
    loadSessions: async () => read().sessions,
    loadSettings: async () => read().settings,
    insertSession: async (result) => {
      const data = read();
      const session: GameSession = {
        ...result,
        metrics: sanitizeMetrics(result.metrics),
        id: data.nextId++,
      };
      data.sessions = [session, ...data.sessions];
      write(data);
      return session;
    },
    saveSetting: async (key, value) => {
      const data = read();
      data.settings[key] = value;
      write(data);
    },
    replaceAll: async (sessions, settings) => {
      write({
        version: 1,
        nextId: sessions.reduce((max, session) => Math.max(max, session.id), 0) + 1,
        sessions: [...sessions],
        settings: { ...settings },
      });
      return read().sessions;
    },
  };
}

/** Open the best available backend; never throws. */
export async function openStorage(): Promise<StorageBackend> {
  if (Platform.OS === 'web') {
    try {
      return webLocalBackend();
    } catch {
      return memoryBackend();
    }
  }
  try {
    return await openSqliteBackend();
  } catch {
    return memoryBackend();
  }
}
