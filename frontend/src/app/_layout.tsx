// The app's top level. It decides which part of the app the user can see:
//   sign-in, sign-up                     -> signed out
//   onboarding (profile setup)           -> signed in, setup not finished
//   (tabs) and edit screens              -> signed in and set up
// When any of that changes, Expo Router switches screens automatically.
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { PrimaryButton } from '@/components/primary-button';
import { Brand, Space, Type } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/lib/auth';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

SplashScreen.preventAutoHideAsync();

// Spark always uses its dark style, whatever the phone's light/dark setting is.
const sparkTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: Brand.background, card: Brand.background, primary: Brand.pink },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={sparkTheme}>
        <StatusBar style="light" />
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

// Edit screens slide up over the tabs, with a title bar and a back button.
const editScreen = {
  presentation: 'modal',
  headerShown: true,
  headerTintColor: Brand.text,
  headerStyle: { backgroundColor: Brand.background },
  headerTitleStyle: { fontFamily: Type.headline.fontFamily, fontWeight: '600' },
  headerShadowVisible: false,
} as const;

function RootNavigator() {
  const { isLoading, isSignedIn, isSetUp, profile, loadError, reloadProfile, signOut } = useAuth();

  // Signed in, but the profile couldn't be loaded (usually no internet).
  // Show a retry screen instead of wrongly sending them to setup.
  const showRetry = isSignedIn && !profile && loadError !== null;

  return (
    <>
      {/* Keep the splash screen up until we know whether the user is signed in. */}
      {!isLoading && <AnimatedSplashOverlay />}

      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
        </Stack.Protected>

        <Stack.Protected guard={isSignedIn && !isSetUp}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>

        <Stack.Protected guard={isSignedIn && isSetUp}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="edit/profile" options={{ ...editScreen, title: 'Edit Profile' }} />
          <Stack.Screen name="edit/photos" options={{ ...editScreen, title: 'Photos' }} />
          <Stack.Screen name="edit/preferences" options={{ ...editScreen, title: 'Discovery Settings' }} />
          <Stack.Screen name="chat/[matchId]" options={{ ...editScreen, presentation: 'card', title: 'Chat' }} />
        </Stack.Protected>
      </Stack>

      {showRetry ? (
        <View style={[StyleSheet.absoluteFill, styles.retry]}>
          <Text style={styles.retryTitle}>Couldn’t load Spark</Text>
          <Text style={styles.retryText}>{loadError}</Text>
          <View style={styles.retryButtons}>
            <PrimaryButton title="Try Again" onPress={reloadProfile} />
            <PrimaryButton title="Sign Out" variant="secondary" onPress={signOut} />
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  retry: { backgroundColor: Brand.background, justifyContent: 'center', padding: Space.xxl, gap: Space.s },
  retryTitle: { ...Type.title1, textAlign: 'center', color: Brand.text },
  retryText: { ...Type.body, textAlign: 'center', color: Brand.textMuted },
  retryButtons: { gap: Space.m, marginTop: Space.xxl },
});
