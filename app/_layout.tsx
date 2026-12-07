import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack as RouterStack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ScrollProvider } from '@/components/system/ScrollContext';
import { StateProvider } from '@/data/StateContext';
import { OpeningOverlay } from '@/features/opening/OpeningOverlay';
import { I18nProvider } from '@/i18n';
import { queryClient } from '@/lib/queryClient';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
// The opening draws the splash's exact frame before hiding it, so Android's
// default 400 ms fade would only ghost the still splash over the zoom.
SplashScreen.setOptions({ duration: 0, fade: false });

export default function RootLayout() {
  const [opening, setOpening] = useState(true);
  const [fontsLoaded] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  // OpeningOverlay hides the native splash once its own first frame is ready.
  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <I18nProvider>
              <StateProvider>
                <ScrollProvider>
                  <AppNavigator />
                </ScrollProvider>
              </StateProvider>
            </I18nProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
      {opening && <OpeningOverlay onDone={() => setOpening(false)} />}
    </GestureHandlerRootView>
  );
}

function AppNavigator() {
  const { theme } = useTheme();

  return (
    <>
      <RouterStack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <RouterStack.Screen name="(tabs)" />
        <RouterStack.Screen
          name="onboarding"
          options={{
            presentation: 'card',
            animation: 'slide_from_bottom',
            gestureEnabled: true,
            gestureDirection: 'vertical',
            contentStyle: { backgroundColor: theme.bg },
          }}
        />
        <RouterStack.Screen
          name="chat"
          options={{
            presentation: 'card',
            animation: 'slide_from_bottom',
            gestureEnabled: true,
            gestureDirection: 'vertical',
            contentStyle: { backgroundColor: theme.bg },
          }}
        />
      </RouterStack>
    </>
  );
}
