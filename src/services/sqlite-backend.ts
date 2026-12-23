import {
  getAllSettings,
  insertSession,
  listSessions,
  replaceAllData,
  runMigrations,
  setSetting,
  SCHEMA_VERSION,
  type SqlDriver,
} from './database';
import type { StorageBackend } from './storage';

/**
 * Native (Android/iOS) SQLite backend. Metro resolves sqlite-backend.web.ts
 * instead on web, so expo-sqlite (and its wasm worker) never enters the web
 * bundle — the web preview uses the localStorage fallback in storage.ts.
 */
export async function openSqliteBackend(): Promise<StorageBackend> {
  const SQLite = await import('expo-sqlite');
  const sqlite = await SQLite.openDatabaseAsync('braintrainer.db');
  // Adapt expo-sqlite to the platform-free driver the repository uses.
  const db: SqlDriver = {
    execAsync: (sql) => sqlite.execAsync(sql),
    runAsync: (sql, params) => sqlite.runAsync(sql, params ? [...params] : []),
    getAllAsync: (sql, params) => sqlite.getAllAsync(sql, params ? [...params] : []),
    getFirstAsync: (sql, params) => sqlite.getFirstAsync(sql, params ? [...params] : []),
  };
  const schemaVersion = await runMigrations(db);
  return {
    kind: 'sqlite',
    schemaVersion: schemaVersion ?? SCHEMA_VERSION,
    loadSessions: () => listSessions(db),
    loadSettings: () => getAllSettings(db),
    insertSession: (result) => insertSession(db, result),
    saveSetting: (key, value) => setSetting(db, key, value),
    replaceAll: (sessions, settings) => replaceAllData(db, sessions, settings),
  };
}
