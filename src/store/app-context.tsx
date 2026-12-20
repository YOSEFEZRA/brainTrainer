import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

/**
 * Phase 1 in-memory app state (profile name + sound preference).
 *
 * Deliberately NOT persisted yet: durable storage arrives with the SQLite
 * phase (Phase 3), and the UI says so wherever these values are edited.
 * No Zustand yet — React context is enough until shared state grows.
 */
interface AppState {
  displayName: string;
  setDisplayName: (name: string) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [displayName, setDisplayName] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const value = useMemo<AppState>(
    () => ({ displayName, setDisplayName, soundEnabled, setSoundEnabled }),
    [displayName, soundEnabled],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppProvider>');
  return ctx;
}
