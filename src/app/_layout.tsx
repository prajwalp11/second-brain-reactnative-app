import { DarkTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Sora_400Regular, Sora_500Medium, Sora_600SemiBold } from '@expo-google-fonts/sora';
import { AuthProvider, useAuth } from '@/store/auth-context';
import { getDomains } from '@/services/domains';
import { isBuilt } from '@/types/domain';
import { isSetupInProgress } from '@/services/setupProgress';
import { addNotificationTapListener } from '@/services/push';
import { AuroraBackground, Screen } from '@/components/glass';
import { colors } from '@/theme/tokens';

// Disable OS-level font scaling globally so text renders at a consistent size
// on all devices (prevents text clipping on Android/Samsung with large font settings).
// @ts-expect-error - defaultProps is valid at runtime for RN core Text
Text.defaultProps = Text.defaultProps || {};
// @ts-expect-error
Text.defaultProps.allowFontScaling = false;
// @ts-expect-error
TextInput.defaultProps = TextInput.defaultProps || {};
// @ts-expect-error
TextInput.defaultProps.allowFontScaling = false;

function RootLayoutNav() {
  const { token, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [checkingDomains, setCheckingDomains] = useState(false);

  // Deep-link on notification tap: navigate to the route the server put in the payload.
  useEffect(() => {
    const cleanup = addNotificationTapListener((route, params) => {
      try {
        router.push({ pathname: route as any, params: params as any });
      } catch {
        router.push('/(tabs)' as any);
      }
    });
    return cleanup;
  }, []);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const onSetupScreen =
      segments[1] === 'setup' || segments[1] === 'setup-review' || segments[1] === 'setup-building';
    // Screens a logged-OUT user is allowed to be on.
    const onPublicAuthScreen =
      segments[1] === 'login' || segments[1] === 'register' ||
      segments[1] === 'forgot-password' || segments[1] === 'verify-email';

    if (!token) {
      // Logged out: only login/register/forgot are allowed. Anything else (incl. the
      // (auth) group's default initial route, or setup) must bounce to login.
      if (!onPublicAuthScreen) {
        router.replace('/(auth)/login');
      }
    } else if (token && inAuthGroup && !onSetupScreen) {
      setCheckingDomains(true);
      Promise.all([getDomains(), isSetupInProgress()])
        .then(([domains, setupInProgress]) => {
          if (setupInProgress) {
            // Setup was submitted and may still be building (app left or closed mid-setup).
            router.replace('/(auth)/setup-building');
          } else if (domains.length === 0) {
            router.replace('/(auth)/setup');
          } else if (!domains.some(isBuilt)) {
            // First-time setup still building in the background (app was left or closed mid-setup).
            router.replace('/(auth)/setup-building');
          } else {
            router.replace('/(tabs)');
          }
        })
        .catch(() => {
          router.replace('/(auth)/setup');
        })
        .finally(() => setCheckingDomains(false));
    }
  }, [token, isLoading, segments]);

  if (isLoading || checkingDomains) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
      </Screen>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="settings"
        options={{
          presentation: 'card',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="log-modal"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="domain-detail"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="add-domain"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Sora_400Regular, Sora_500Medium, Sora_600SemiBold });

  return (
    <View style={styles.root}>
      {/* Mounted once behind the navigator: never re-renders on navigation, never moves in transitions. */}
      <AuroraBackground />
      {/* Hold on the backdrop until the type is ready, so text never re-flows from a fallback font. */}
      {fontsLoaded ? (
        <ThemeProvider value={NAV_THEME}>
          <AuthProvider>
            <StatusBar style="light" />
            <RootLayoutNav />
          </AuthProvider>
        </ThemeProvider>
      ) : null}
    </View>
  );
}

/** Dark navigation theme with transparent surfaces so the aurora shows through every navigator. */
const NAV_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', primary: colors.accent, text: colors.text, border: colors.hairline },
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgTop },
  center: { justifyContent: 'center', alignItems: 'center' },
});
