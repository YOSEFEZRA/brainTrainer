import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * PWA plumbing (Phase 7): service-worker registration + install prompt.
 * Everything here is a no-op off the web, so the native Android path is
 * untouched.
 *
 * Honest limits: service workers and Chrome's install prompt require a
 * secure context (HTTPS or localhost). On a plain-HTTP LAN address the app
 * still runs and can be added to the home screen as a shortcut, but
 * `canInstall` stays false and the UI shows manual instructions instead.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

function notifyPromptListeners() {
  promptListeners.forEach((listener) => listener());
}

let listenersInstalled = false;
function installPromptListeners() {
  if (listenersInstalled || Platform.OS !== 'web' || typeof window === 'undefined') return;
  listenersInstalled = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyPromptListeners();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyPromptListeners();
  });
}

/** Register the offline service worker (web + secure context only). */
export function registerServiceWorker(): void {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  // Registration failures (e.g. plain-HTTP LAN) are expected and silent:
  // the app keeps working online in the browser.
  // Derive the base path from the manifest link so registration works at
  // the site root (LAN) and under a subpath (GitHub Pages /brainTrainer/).
  const manifestHref = document
    .querySelector('link[rel="manifest"]')
    ?.getAttribute('href');
  const base = manifestHref
    ? new URL(manifestHref, window.location.href).pathname.replace(/manifest\.webmanifest$/, '')
    : '/';
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => undefined);
}

export function isStandaloneDisplay(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS Safari
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export interface PwaInstallState {
  /** True only on web. */
  isWeb: boolean;
  /** Already running as an installed app. */
  installed: boolean;
  /** Chrome offered an install prompt we can trigger. */
  canInstall: boolean;
  /** Trigger the browser install prompt; resolves to the user's choice. */
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function usePwaInstall(): PwaInstallState {
  const [, setTick] = useState(0);
  useEffect(() => {
    installPromptListeners();
    const listener = () => setTick((tick) => tick + 1);
    promptListeners.add(listener);
    return () => {
      promptListeners.delete(listener);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return 'unavailable' as const;
    const prompt = deferredPrompt;
    deferredPrompt = null;
    notifyPromptListeners();
    await prompt.prompt();
    const choice = await prompt.userChoice;
    return choice.outcome;
  }, []);

  return {
    isWeb: Platform.OS === 'web',
    installed: isStandaloneDisplay(),
    canInstall: deferredPrompt !== null,
    promptInstall,
  };
}
