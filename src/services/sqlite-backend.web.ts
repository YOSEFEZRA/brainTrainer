import type { StorageBackend } from './storage';

/**
 * Web: expo-sqlite needs cross-origin isolation (COOP/COEP) that a static
 * preview does not provide, so storage.ts falls back to localStorage and
 * labels it in the UI. This stub also keeps expo-sqlite's wasm worker out
 * of the web bundle.
 */
export async function openSqliteBackend(): Promise<StorageBackend> {
  throw new Error('SQLite is not used in the web preview');
}
