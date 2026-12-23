import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backupFileName, createBackupJson, parseBackupJson } from '../src/services/backup.ts';
import { replaceAllData } from '../src/services/database.ts';

const session = (overrides = {}) => ({
  id: 1,
  gameId: 'stroop',
  difficulty: 'medium',
  score: 4200,
  headlineHe: 'ניקוד 4200',
  detailHe: 'דיוק 90%',
  durationSeconds: 30,
  playedAt: new Date(2026, 11, 23, 19, 0).getTime(),
  metrics: { accuracyPercent: 90 },
  ...overrides,
});

test('backup round-trips sessions and settings', () => {
  const data = {
    sessions: [session({ id: 2, gameId: 'memory-match', score: 500 }), session()],
    settings: { displayName: 'יוסף', dailyGoalTarget: '2' },
  };
  const parsed = parseBackupJson(createBackupJson(data, Date.now()));
  assert.deepEqual(parsed, data);
});

test('parseBackupJson rejects non-backup files instead of wiping data', () => {
  assert.equal(parseBackupJson('not json'), null);
  assert.equal(parseBackupJson('{}'), null);
  assert.equal(parseBackupJson(JSON.stringify({ app: 'other', data: {} })), null);
  assert.equal(parseBackupJson(JSON.stringify({ app: 'braintrainer' })), null);
});

test('parseBackupJson drops invalid rows and dedupes ids', () => {
  const json = JSON.stringify({
    app: 'braintrainer',
    backupVersion: 1,
    data: {
      version: 1,
      nextId: 3,
      sessions: [session(), session({ score: 100 }), session({ id: 3, gameId: 'nope' })],
      settings: { soundEnabled: '1', bad: 42 },
    },
  });
  const parsed = parseBackupJson(json);
  assert.equal(parsed.sessions.length, 2);
  assert.equal(new Set(parsed.sessions.map((s) => s.id)).size, 2);
  assert.deepEqual(parsed.settings, { soundEnabled: '1' });
});

test('empty backup is a valid restore-to-empty', () => {
  const parsed = parseBackupJson(
    createBackupJson({ sessions: [], settings: {} }, Date.now()),
  );
  assert.deepEqual(parsed, { sessions: [], settings: {} });
});

test('backupFileName is dated', () => {
  assert.equal(backupFileName(new Date(2026, 11, 23).getTime()), 'braintrainer-backup-2026-12-23.json');
});

test('replaceAllData rewrites sqlite tables in a transaction', async () => {
  const calls = [];
  let nextRowId = 100;
  const db = {
    async execAsync(sql) {
      calls.push(sql);
    },
    async runAsync(sql, params) {
      calls.push({ sql, params });
      return { lastInsertRowId: nextRowId++ };
    },
    async getAllAsync() {
      return [];
    },
    async getFirstAsync() {
      return { user_version: 1 };
    },
  };
  const stored = await replaceAllData(db, [session()], { displayName: 'יוסף' });
  assert.equal(stored.length, 1);
  assert.equal(stored[0].id, 100);
  assert.equal(stored[0].score, 4200);
  assert.equal(calls[0], 'BEGIN');
  assert.ok(calls.includes('DELETE FROM sessions'));
  assert.ok(calls.includes('DELETE FROM settings'));
  assert.equal(calls[calls.length - 1], 'COMMIT');
});
