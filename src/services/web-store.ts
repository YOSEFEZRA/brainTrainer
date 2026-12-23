import type { GameSession } from '../types/game.ts';
import { sanitizeMetrics } from './database.ts';

/**
 * Serialization for the Web-preview fallback store (localStorage). Pure and
 * defensive: corrupted or hand-edited data yields an empty/partial store
 * instead of a crash. On Android the real store is SQLite (storage.ts).
 */
export interface WebStoreData {
  version: 1;
  nextId: number;
  sessions: GameSession[];
  settings: Record<string, string>;
}

export function emptyWebStore(): WebStoreData {
  return { version: 1, nextId: 1, sessions: [], settings: {} };
}

const GAME_IDS: readonly string[] = ['memory-match', 'reaction-test', 'number-sequences', 'stroop', 'code-breaker', 'reaction-trainer', 'sudoku'];
const DIFFICULTY_IDS: readonly string[] = ['easy', 'medium', 'hard'];

function parseSession(value: unknown): GameSession | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (
    typeof raw.id !== 'number' ||
    typeof raw.gameId !== 'string' ||
    !GAME_IDS.includes(raw.gameId) ||
    typeof raw.difficulty !== 'string' ||
    !DIFFICULTY_IDS.includes(raw.difficulty) ||
    typeof raw.score !== 'number' ||
    typeof raw.headlineHe !== 'string' ||
    typeof raw.detailHe !== 'string' ||
    typeof raw.durationSeconds !== 'number' ||
    typeof raw.playedAt !== 'number'
  ) {
    return null;
  }
  return {
    id: raw.id,
    gameId: raw.gameId as GameSession['gameId'],
    difficulty: raw.difficulty as GameSession['difficulty'],
    score: Math.round(raw.score),
    headlineHe: raw.headlineHe,
    detailHe: raw.detailHe,
    durationSeconds: Math.max(0, Math.round(raw.durationSeconds)),
    playedAt: raw.playedAt,
    metrics: sanitizeMetrics(raw.metrics),
  };
}

export function parseWebStore(json: string | null | undefined): WebStoreData {
  if (!json) return emptyWebStore();
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return emptyWebStore();
  }
  if (!parsed || typeof parsed !== 'object') return emptyWebStore();
  const raw = parsed as Record<string, unknown>;
  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions
        .map(parseSession)
        .filter((session): session is GameSession => session !== null)
        .sort((a, b) => b.playedAt - a.playedAt || b.id - a.id)
    : [];
  const settings: Record<string, string> = {};
  if (raw.settings && typeof raw.settings === 'object' && !Array.isArray(raw.settings)) {
    for (const [key, value] of Object.entries(raw.settings as Record<string, unknown>)) {
      if (typeof value === 'string') settings[key] = value;
    }
  }
  const maxId = sessions.reduce((max, session) => Math.max(max, session.id), 0);
  const nextId =
    typeof raw.nextId === 'number' && raw.nextId > maxId ? Math.floor(raw.nextId) : maxId + 1;
  return { version: 1, nextId, sessions, settings };
}

export function serializeWebStore(data: WebStoreData): string {
  return JSON.stringify(data);
}
