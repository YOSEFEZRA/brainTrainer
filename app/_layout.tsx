import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { I18nManager } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '../src/constants/theme';
import { registerServiceWorker } from '../src/services/pwa';
import { AppProvider } from '../src/store/app-context';

// Hebrew-first, RTL. Screens also set `direction: 'rtl'` explicitly so the
// web preview lays out correctly before a native restart applies forceRTL.
I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

export default function RootLayout() {
  // Phase 7 (PWA): offline service worker on web; no-op on native.
  useEffect(() => {
    registerServiceWorker();
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="game/[id]" />
          <Stack.Screen name="play/[id]" />
          <Stack.Screen name="settings" />
        </Stack>
      </AppProvider>
    </SafeAreaProvider>
  );
}
