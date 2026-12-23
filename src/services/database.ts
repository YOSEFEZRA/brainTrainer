import type { DifficultyId, GameId, GameResult, GameSession } from '../types/game.ts';

/**
 * SQLite schema, migrations and repository (Phase 3).
 *
 * This module is platform-free: it talks to a minimal async driver whose
 * shape matches expo-sqlite's SQLiteDatabase (execAsync / runAsync /
 * getAllAsync / getFirstAsync), so the migration and mapping logic is
 * unit-testable in Node with a fake driver. The real database is opened in
 * storage.ts.
 *
 * Schema versioning uses SQLite's built-in PRAGMA user_version. Migrations
 * are append-only: never edit a shipped migration, add the next one.
 */
export interface SqlDriver {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: readonly (string | number | null)[]): Promise<{ lastInsertRowId: number }>;
  getAllAsync<T>(sql: string, params?: readonly (string | number | null)[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: readonly (string | number | null)[]): Promise<T | null>;
}

export interface Migration {
  version: number;
  statements: string[];
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        score INTEGER NOT NULL,
        headline_he TEXT NOT NULL,
        detail_he TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL,
        played_at INTEGER NOT NULL,
        metrics_json TEXT
      )`,
      'CREATE INDEX IF NOT EXISTS idx_sessions_played_at ON sessions (played_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_sessions_game_played ON sessions (game_id, played_at DESC)',
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
    ],
  },
];

export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/** Migrations still to apply for a database at `currentVersion`, in order. */
export function pendingMigrations(currentVersion: number): Migration[] {
  return MIGRATIONS.filter((migration) => migration.version > currentVersion).sort(
    (a, b) => a.version - b.version,
  );
}

/**
 * Bring the database to SCHEMA_VERSION. Each migration runs in its own
 * transaction together with the user_version bump, so a crash mid-migration
 * cannot leave a half-applied schema marked as done. A database newer than
 * this build understands is left untouched and reported as an error by the
 * caller (storage falls back instead of destroying data).
 */
export async function runMigrations(db: SqlDriver): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > SCHEMA_VERSION) {
    throw new Error(
      `Database schema v${current} is newer than this build supports (v${SCHEMA_VERSION})`,
    );
  }
  for (const migration of pendingMigrations(current)) {
    await db.execAsync('BEGIN');
    try {
      for (const statement of migration.statements) {
        await db.execAsync(statement);
      }
      // PRAGMA does not accept bound parameters; version is our own integer.
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
      await db.execAsync('COMMIT');
    } catch (error) {
      await db.execAsync('ROLLBACK').catch(() => undefined);
      throw error;
    }
  }
  return SCHEMA_VERSION;
}

// --- Sessions ---------------------------------------------------------------

export interface SessionRow {
  id: number;
  game_id: string;
  difficulty: string;
  score: number;
  headline_he: string;
  detail_he: string;
  duration_seconds: number;
  played_at: number;
  metrics_json: string | null;
}

const GAME_IDS: readonly string[] = ['memory-match', 'reaction-test', 'number-sequences', 'stroop', 'code-breaker', 'reaction-trainer', 'sudoku'];
const DIFFICULTY_IDS: readonly string[] = ['easy', 'medium', 'hard'];

/** Keep only finite numeric metrics; anything else is dropped, never fatal. */
export function sanitizeMetrics(value: unknown): Record<string, number> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const metrics: Record<string, number> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === 'number' && Number.isFinite(entry)) metrics[key] = entry;
  }
  return Object.keys(metrics).length > 0 ? metrics : undefined;
}

export function parseMetricsJson(json: string | null | undefined): Record<string, number> | undefined {
  if (!json) return undefined;
  try {
    return sanitizeMetrics(JSON.parse(json));
  } catch {
    return undefined;
  }
}

/** Row → session, or null for a row this build cannot interpret. */
export function rowToSession(row: SessionRow): GameSession | null {
  if (!GAME_IDS.includes(row.game_id) || !DIFFICULTY_IDS.includes(row.difficulty)) return null;
  if (!Number.isFinite(row.id) || !Number.isFinite(row.played_at)) return null;
  return {
    id: row.id,
    gameId: row.game_id as GameId,
    difficulty: row.difficulty as DifficultyId,
    score: Math.round(row.score),
    headlineHe: row.headline_he,
    detailHe: row.detail_he,
    durationSeconds: Math.max(0, Math.round(row.duration_seconds)),
    playedAt: row.played_at,
    metrics: parseMetricsJson(row.metrics_json),
  };
}

export async function insertSession(db: SqlDriver, result: GameResult): Promise<GameSession> {
  const metrics = sanitizeMetrics(result.metrics);
  const inserted = await db.runAsync(
    `INSERT INTO sessions
       (game_id, difficulty, score, headline_he, detail_he, duration_seconds, played_at, metrics_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      result.gameId,
      result.difficulty,
      Math.round(result.score),
      result.headlineHe,
      result.detailHe,
      Math.max(0, Math.round(result.durationSeconds)),
      Math.round(result.playedAt),
      metrics ? JSON.stringify(metrics) : null,
    ],
  );
  return { ...result, metrics, id: inserted.lastInsertRowId };
}

/** All sessions, newest first. Uninterpretable rows are skipped, not fatal. */
export async function listSessions(db: SqlDriver): Promise<GameSession[]> {
  const rows = await db.getAllAsync<SessionRow>(
    `SELECT id, game_id, difficulty, score, headline_he, detail_he,
            duration_seconds, played_at, metrics_json
       FROM sessions
      ORDER BY played_at DESC, id DESC`,
  );
  return rows
    .map(rowToSession)
    .filter((session): session is GameSession => session !== null);
}

// --- Settings ---------------------------------------------------------------

export const SETTING_KEYS = {
  displayName: 'displayName',
  soundEnabled: 'soundEnabled',
  /** Phase 5: daily-goal target, sessions per day ("1" | "2" | "3"). */
  dailyGoalTarget: 'dailyGoalTarget',
} as const;

export async function getAllSettings(db: SqlDriver): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const settings: Record<string, string> = {};
  for (const row of rows) settings[row.key] = row.value;
  return settings;
}

export async function setSetting(db: SqlDriver, key: string, value: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}

/**
 * Replace all sessions and settings with a restored backup, atomically.
 * Sessions get fresh row ids (the backup ids are not preserved in SQLite);
 * played_at and every other field are kept as-is.
 */
export async function replaceAllData(
  db: SqlDriver,
  sessions: readonly GameSession[],
  settings: Record<string, string>,
): Promise<GameSession[]> {
  await db.execAsync('BEGIN');
  try {
    await db.execAsync('DELETE FROM sessions');
    await db.execAsync('DELETE FROM settings');
    const stored: GameSession[] = [];
    for (const session of sessions) {
      stored.push(await insertSession(db, session));
    }
    for (const [key, value] of Object.entries(settings)) {
      await setSetting(db, key, value);
    }
    await db.execAsync('COMMIT');
    return stored.sort((a, b) => b.playedAt - a.playedAt || b.id - a.id);
  } catch (error) {
    await db.execAsync('ROLLBACK').catch(() => undefined);
    throw error;
  }
}
