import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { createBackupJson, parseBackupJson } from '../services/backup';
import { SETTING_KEYS } from '../services/database';
import {
  parseDailyGoalTarget,
  summarizeEngagement,
  type EngagementSummary,
} from '../services/engagement';
import { summarizeSessions, type SessionsSummary } from '../services/sessions';
import { openStorage, type StorageBackend, type StorageKind } from '../services/storage';
import type { GameId, GameResult, GameSession } from '../types/game';

/**
 * App state backed by durable storage (Phase 3): sessions and settings are
 * loaded from SQLite on device (localStorage in the web preview, memory if
 * neither is available — see services/storage.ts) and every finished game /
 * settings change is written back. The UI labels the active backend, so a
 * fallback is never mistaken for durable storage.
 */
interface AppState {
  /** False until the initial load from storage finished. */
  isReady: boolean;
  storageKind: StorageKind | null;
  schemaVersion: number | null;
  /** Set when a write failed; the value is kept in memory for this run. */
  storageErrorHe: string | null;
  displayName: string;
  setDisplayName: (name: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  /** Daily-goal target in sessions per day (1/2/3), persisted as a setting. */
  dailyGoalTarget: number;
  setDailyGoalTarget: (target: number) => void;
  /** XP/level/achievements/goal/streaks derived from `sessions` (Phase 5). */
  engagement: EngagementSummary;
  /** All stored sessions, newest first. */
  sessions: GameSession[];
  /** Derived totals/streak/per-game stats over `sessions`. */
  summary: SessionsSummary;
  /** Latest finished session per game. */
  lastResults: Partial<Record<GameId, GameSession>>;
  recordResult: (result: GameResult) => void;
  /** Serialize all sessions+settings as a backup JSON string (Phase 7). */
  exportBackup: () => string;
  /**
   * Restore a backup JSON, replacing current data. Resolves to the number
   * of sessions restored; rejects when the file is not a valid backup.
   */
  importBackup: (json: string) => Promise<number>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [storageKind, setStorageKind] = useState<StorageKind | null>(null);
  const [schemaVersion, setSchemaVersion] = useState<number | null>(null);
  const [storageErrorHe, setStorageErrorHe] = useState<string | null>(null);
  const [displayName, setDisplayNameState] = useState('');
  const [soundEnabled, setSoundEnabledState] = useState(true);
  const [dailyGoalTarget, setDailyGoalTargetState] = useState(1);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const backendRef = useRef<StorageBackend | null>(null);
  // Writes that happen before the initial load finishes are queued and
  // flushed once the backend is open, so an early finish is never lost.
  const pendingRef = useRef<(() => Promise<void>)[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const backend = await openStorage();
      const [loadedSessions, settings] = await Promise.all([
        backend.loadSessions().catch(() => [] as GameSession[]),
        backend.loadSettings().catch(() => ({}) as Record<string, string>),
      ]);
      if (cancelled) return;
      backendRef.current = backend;
      setStorageKind(backend.kind);
      setSchemaVersion(backend.schemaVersion);
      // Keep any optimistic (not yet stored) sessions recorded during load.
      setSessions((current) => [
        ...current.filter((session) => session.id < 0),
        ...loadedSessions,
      ]);
      if (settings[SETTING_KEYS.displayName] !== undefined) {
        setDisplayNameState(settings[SETTING_KEYS.displayName]);
      }
      if (settings[SETTING_KEYS.soundEnabled] !== undefined) {
        setSoundEnabledState(settings[SETTING_KEYS.soundEnabled] === '1');
      }
      setDailyGoalTargetState(parseDailyGoalTarget(settings[SETTING_KEYS.dailyGoalTarget]));
      setIsReady(true);
      const pending = pendingRef.current;
      pendingRef.current = [];
      for (const write of pending) {
        write().catch(() =>
          setStorageErrorHe('שמירה למסד הנתונים נכשלה — הנתון נשמר בזיכרון להפעלה זו בלבד.'),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((write: (backend: StorageBackend) => Promise<void>) => {
    const backend = backendRef.current;
    if (!backend) {
      pendingRef.current.push(() => write(backendRef.current as StorageBackend));
      return;
    }
    write(backend).catch(() =>
      setStorageErrorHe('שמירה למסד הנתונים נכשלה — הנתון נשמר בזיכרון להפעלה זו בלבד.'),
    );
  }, []);

  const setDisplayName = useCallback(
    (name: string) => {
      setDisplayNameState(name);
      persist((backend) => backend.saveSetting(SETTING_KEYS.displayName, name));
    },
    [persist],
  );

  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      setSoundEnabledState(enabled);
      persist((backend) => backend.saveSetting(SETTING_KEYS.soundEnabled, enabled ? '1' : '0'));
    },
    [persist],
  );

  const setDailyGoalTarget = useCallback(
    (target: number) => {
      const parsed = parseDailyGoalTarget(String(target));
      setDailyGoalTargetState(parsed);
      persist((backend) => backend.saveSetting(SETTING_KEYS.dailyGoalTarget, String(parsed)));
    },
    [persist],
  );

  const recordResult = useCallback(
    (result: GameResult) => {
      // Show it immediately with a temporary negative id; the stored row
      // (with its real id) replaces it once the write lands.
      const optimistic: GameSession = { ...result, id: -Date.now() };
      setSessions((current) => [optimistic, ...current]);
      persist(async (backend) => {
        const stored = await backend.insertSession(result);
        setSessions((current) =>
          current.map((session) => (session.id === optimistic.id ? stored : session)),
        );
      });
    },
    [persist],
  );

  const exportBackup = useCallback(() => {
    const settings: Record<string, string> = {
      [SETTING_KEYS.displayName]: displayName,
      [SETTING_KEYS.soundEnabled]: soundEnabled ? '1' : '0',
      [SETTING_KEYS.dailyGoalTarget]: String(dailyGoalTarget),
    };
    return createBackupJson(
      { sessions: sessions.filter((session) => session.id > 0), settings },
      Date.now(),
    );
  }, [sessions, displayName, soundEnabled, dailyGoalTarget]);

  const importBackup = useCallback(async (json: string) => {
    const backup = parseBackupJson(json);
    if (!backup) throw new Error('not-a-backup');
    const backend = backendRef.current;
    if (!backend) throw new Error('storage-not-ready');
    const stored = await backend.replaceAll(backup.sessions, backup.settings);
    setSessions(stored);
    if (backup.settings[SETTING_KEYS.displayName] !== undefined) {
      setDisplayNameState(backup.settings[SETTING_KEYS.displayName]);
    }
    if (backup.settings[SETTING_KEYS.soundEnabled] !== undefined) {
      setSoundEnabledState(backup.settings[SETTING_KEYS.soundEnabled] === '1');
    }
    setDailyGoalTargetState(parseDailyGoalTarget(backup.settings[SETTING_KEYS.dailyGoalTarget]));
    return stored.length;
  }, []);

  const summary = useMemo(() => summarizeSessions(sessions, Date.now(), 10), [sessions]);
  const engagement = useMemo(
    () => summarizeEngagement(sessions, dailyGoalTarget, Date.now()),
    [sessions, dailyGoalTarget],
  );

  const value = useMemo<AppState>(
    () => ({
      isReady,
      storageKind,
      schemaVersion,
      storageErrorHe,
      displayName,
      setDisplayName,
      soundEnabled,
      setSoundEnabled,
      dailyGoalTarget,
      setDailyGoalTarget,
      engagement,
      sessions,
      summary,
      lastResults: summary.lastResults,
      recordResult,
      exportBackup,
      importBackup,
    }),
    [
      isReady,
      storageKind,
      schemaVersion,
      storageErrorHe,
      displayName,
      setDisplayName,
      soundEnabled,
      setSoundEnabled,
      dailyGoalTarget,
      setDailyGoalTarget,
      engagement,
      sessions,
      summary,
      recordResult,
      exportBackup,
      importBackup,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppProvider>');
  return ctx;
}
