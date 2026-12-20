import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { GameId, GameResult } from '../types/game';

/**
 * In-memory app state: profile name, sound preference and — since Phase 2 —
 * the latest result per game.
 *
 * Deliberately NOT persisted yet: durable storage arrives with the SQLite
 * phase (Phase 3), and the UI says so wherever these values are shown.
 * No Zustand yet — React context is enough until shared state grows.
 */
interface AppState {
  displayName: string;
  setDisplayName: (name: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  /** Latest finished result per game, this session only. */
  lastResults: Partial<Record<GameId, GameResult>>;
  recordResult: (result: GameResult) => void;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [displayName, setDisplayName] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastResults, setLastResults] = useState<Partial<Record<GameId, GameResult>>>({});

  const recordResult = useCallback((result: GameResult) => {
    setLastResults((current) => ({ ...current, [result.gameId]: result }));
  }, []);

  const value = useMemo<AppState>(
    () => ({
      displayName,
      setDisplayName,
      soundEnabled,
      setSoundEnabled,
      lastResults,
      recordResult,
    }),
    [displayName, soundEnabled, lastResults, recordResult],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppProvider>');
  return ctx;
}
