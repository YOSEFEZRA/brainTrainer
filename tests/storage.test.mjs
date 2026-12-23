import assert from 'node:assert/strict';
import { test } from 'node:test';

// Node 24 strips TypeScript types natively, so the pure data-layer modules
// can be unit-tested with zero extra dependencies. The SQLite driver is
// faked here; the real expo-sqlite runtime is verified on device only.
import {
  MIGRATIONS,
  SCHEMA_VERSION,
  getAllSettings,
  insertSession,
  listSessions,
  parseMetricsJson,
  pendingMigrations,
  rowToSession,
  runMigrations,
  sanitizeMetrics,
  setSetting,
} from '../src/services/database.ts';
import { formatPlayedAtHe } from '../src/services/format.ts';
import { currentStreakDays, dayKey, summarizeSessions } from '../src/services/sessions.ts';
import { emptyWebStore, parseWebStore, serializeWebStore } from '../src/services/web-store.ts';

/** Minimal in-memory SqlDriver recording what the repository asked it to do. */
function fakeDriver({ userVersion = 0, rows = [], settings = [] } = {}) {
  const calls = { exec: [], run: [] };
  let version = userVersion;
  return {
    calls,
    get version() {
      return version;
    },
    async execAsync(sql) {
      calls.exec.push(sql);
      const match = sql.match(/PRAGMA user_version = (\d+)/);
      if (match) version = Number(match[1]);
    },
    async runAsync(sql, params) {
      calls.run.push({ sql, params });
      return { lastInsertRowId: 42 };
    },
    async getAllAsync(sql) {
      return sql.includes('FROM settings') ? settings : rows;
    },
    async getFirstAsync() {
      return { user_version: version };
    },
  };
}

const session = (overrides = {}) => ({
  id: 1,
  gameId: 'memory-match',
  difficulty: 'easy',
  score: 500,
  headlineHe: 'ניקוד 500',
  detailHe: '6 זוגות',
  durationSeconds: 60,
  playedAt: new Date(2026, 11, 21, 10, 0).getTime(),
  metrics: { accuracyPercent: 80 },
  ...overrides,
});

// --- Migrations -------------------------------------------------------------

test('schema version matches the last migration', () => {
  assert.equal(SCHEMA_VERSION, MIGRATIONS[MIGRATIONS.length - 1].version);
  assert.ok(SCHEMA_VERSION >= 1);
});

test('pendingMigrations returns only newer migrations, in order', () => {
  assert.deepEqual(
    pendingMigrations(0).map((m) => m.version),
    MIGRATIONS.map((m) => m.version),
  );
  assert.deepEqual(pendingMigrations(SCHEMA_VERSION), []);
});

test('runMigrations creates tables and bumps user_version on a fresh database', async () => {
  const db = fakeDriver({ userVersion: 0 });
  const version = await runMigrations(db);
  assert.equal(version, SCHEMA_VERSION);
  assert.equal(db.version, SCHEMA_VERSION);
  assert.ok(db.calls.exec.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS sessions')));
  assert.ok(db.calls.exec.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS settings')));
  assert.ok(db.calls.exec.includes('BEGIN') && db.calls.exec.includes('COMMIT'));
});

test('runMigrations is a no-op when already at the current version', async () => {
  const db = fakeDriver({ userVersion: SCHEMA_VERSION });
  await runMigrations(db);
  assert.deepEqual(db.calls.exec, []);
});

test('runMigrations refuses a database newer than this build', async () => {
  const db = fakeDriver({ userVersion: SCHEMA_VERSION + 1 });
  await assert.rejects(() => runMigrations(db), /newer than this build/);
  assert.deepEqual(db.calls.exec, []);
});

// --- Row mapping / repository ----------------------------------------------

test('insertSession binds every field and serializes metrics', async () => {
  const db = fakeDriver();
  const stored = await insertSession(db, session({ id: undefined }));
  assert.equal(stored.id, 42);
  const { sql, params } = db.calls.run[0];
  assert.match(sql, /INSERT INTO sessions/);
  assert.deepEqual(params.slice(0, 4), ['memory-match', 'easy', 500, 'ניקוד 500']);
  assert.equal(params[7], JSON.stringify({ accuracyPercent: 80 }));
});

test('insertSession stores null metrics when none are usable', async () => {
  const db = fakeDriver();
  await insertSession(db, session({ metrics: { bad: 'x' } }));
  assert.equal(db.calls.run[0].params[7], null);
});

test('rowToSession maps a stored row back to a session', () => {
  const mapped = rowToSession({
    id: 7,
    game_id: 'reaction-test',
    difficulty: 'hard',
    score: 812.4,
    headline_he: 'ניקוד 812',
    detail_he: 'חציון 210 מ״ש',
    duration_seconds: 33,
    played_at: 123456,
    metrics_json: '{"medianMs":210,"junk":"no"}',
  });
  assert.equal(mapped.gameId, 'reaction-test');
  assert.equal(mapped.score, 812);
  assert.deepEqual(mapped.metrics, { medianMs: 210 });
});

test('rowToSession rejects unknown games/difficulties instead of crashing', () => {
  const base = {
    id: 1, game_id: 'unknown-game', difficulty: 'easy', score: 1,
    headline_he: '', detail_he: '', duration_seconds: 1, played_at: 1, metrics_json: null,
  };
  assert.equal(rowToSession(base), null);
  assert.equal(rowToSession({ ...base, game_id: 'memory-match', difficulty: 'extreme' }), null);
});

test('listSessions skips uninterpretable rows', async () => {
  const good = {
    id: 2, game_id: 'memory-match', difficulty: 'easy', score: 500,
    headline_he: 'ניקוד 500', detail_he: '', duration_seconds: 60,
    played_at: 2000, metrics_json: null,
  };
  const db = fakeDriver({ rows: [good, { ...good, id: 3, game_id: 'unknown-game' }] });
  const sessions = await listSessions(db);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].id, 2);
});

test('settings round-trip through the repository', async () => {
  const db = fakeDriver({ settings: [{ key: 'displayName', value: 'יוסף' }] });
  assert.deepEqual(await getAllSettings(db), { displayName: 'יוסף' });
  await setSetting(db, 'soundEnabled', '0');
  assert.match(db.calls.run[0].sql, /ON CONFLICT\(key\) DO UPDATE/);
  assert.deepEqual(db.calls.run[0].params, ['soundEnabled', '0']);
});

test('metrics sanitizing keeps only finite numbers', () => {
  assert.deepEqual(sanitizeMetrics({ a: 1, b: '2', c: NaN, d: Infinity }), { a: 1 });
  assert.equal(sanitizeMetrics(null), undefined);
  assert.equal(sanitizeMetrics([1, 2]), undefined);
  assert.equal(parseMetricsJson('not json'), undefined);
  assert.equal(parseMetricsJson(null), undefined);
});

// --- Session summaries ------------------------------------------------------

const NOW = new Date(2026, 11, 21, 14, 0).getTime(); // 21 Dec 2026, local
const daysAgo = (days, hour = 10) => new Date(2026, 11, 21 - days, hour, 0).getTime();

test('empty history summarizes to honest zeros', () => {
  const summary = summarizeSessions([], NOW);
  assert.equal(summary.totalSessions, 0);
  assert.equal(summary.playedToday, false);
  assert.equal(summary.currentStreakDays, 0);
  assert.equal(summary.averageAccuracyPercent, null);
  assert.equal(summary.perGame['memory-match'].bestScore, null);
  assert.deepEqual(summary.recent, []);
});

test('summary derives today, totals, bests and accuracy from real sessions', () => {
  const sessions = [
    session({ id: 1, playedAt: daysAgo(0), score: 500, durationSeconds: 120 }),
    session({ id: 2, playedAt: daysAgo(0, 12), score: 700, durationSeconds: 60, metrics: { accuracyPercent: 100 } }),
    session({
      id: 3, gameId: 'reaction-test', playedAt: daysAgo(1), score: 812,
      durationSeconds: 30, metrics: { medianMs: 210 },
    }),
  ];
  const summary = summarizeSessions(sessions, NOW);
  assert.equal(summary.totalSessions, 3);
  assert.equal(summary.todayCount, 2);
  assert.equal(summary.playedToday, true);
  assert.equal(summary.totalMinutes, 4); // 210s -> 3.5 -> 4
  assert.equal(summary.perGame['memory-match'].count, 2);
  assert.equal(summary.perGame['memory-match'].bestScore, 700);
  assert.equal(summary.perGame['memory-match'].averageScore, 600);
  assert.equal(summary.perGame['number-sequences'].count, 0);
  assert.equal(summary.averageAccuracyPercent, 90); // (80+100)/2, reaction excluded
  assert.equal(summary.lastResults['memory-match'].id, 2);
  assert.deepEqual([...summary.playedGameIds].sort(), ['memory-match', 'reaction-test']);
  assert.deepEqual(summary.recent.map((s) => s.id), [2, 1, 3]); // newest first
});

test('streak counts consecutive days ending today', () => {
  const sessions = [0, 1, 2, 4].map((d, i) => session({ id: i + 1, playedAt: daysAgo(d) }));
  assert.equal(currentStreakDays(sessions, NOW), 3);
});

test('streak stays alive from yesterday until today ends', () => {
  const sessions = [1, 2].map((d, i) => session({ id: i + 1, playedAt: daysAgo(d) }));
  assert.equal(currentStreakDays(sessions, NOW), 2);
  const stale = [session({ playedAt: daysAgo(2) })];
  assert.equal(currentStreakDays(stale, NOW), 0);
});

test('dayKey uses local calendar days', () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59).getTime()), '2026-01-05');
});

// --- Web fallback store -----------------------------------------------------

test('web store round-trips sessions and settings', () => {
  const data = { ...emptyWebStore(), nextId: 3, sessions: [session({ id: 2 })], settings: { displayName: 'יוסף' } };
  const parsed = parseWebStore(serializeWebStore(data));
  assert.equal(parsed.sessions.length, 1);
  assert.equal(parsed.sessions[0].score, 500);
  assert.equal(parsed.settings.displayName, 'יוסף');
  assert.equal(parsed.nextId, 3);
});

test('web store survives corruption and drops invalid entries', () => {
  assert.deepEqual(parseWebStore('{{{').sessions, []);
  assert.deepEqual(parseWebStore(null).sessions, []);
  const parsed = parseWebStore(JSON.stringify({
    version: 1, nextId: 1,
    sessions: [session({ id: 5 }), { id: 6, gameId: 'nope' }, 'junk'],
    settings: { soundEnabled: '0', bad: 3 },
  }));
  assert.equal(parsed.sessions.length, 1);
  assert.deepEqual(parsed.settings, { soundEnabled: '0' });
  assert.equal(parsed.nextId, 6); // never reuses an existing id
});

// --- Date formatting --------------------------------------------------------

test('formatPlayedAtHe labels today/yesterday and dates older sessions', () => {
  assert.match(formatPlayedAtHe(daysAgo(0, 9), NOW), /^היום 09:00$/);
  assert.match(formatPlayedAtHe(daysAgo(1, 9), NOW), /^אתמול 09:00$/);
  assert.match(formatPlayedAtHe(new Date(2026, 10, 3, 9, 5).getTime(), NOW), /^3\/11\/2026 09:05$/);
});
