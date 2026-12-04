import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthHeader } from '@/components/auth-header';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { Brand, Space, Type } from '@/constants/theme';
import { useAuth } from '@/lib/auth';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      // Signed in: the root layout now switches to the tabs by itself.
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <AuthHeader heading="Find your spark" subtitle="Welcome back. Sign in to keep swiping." />

        <View style={styles.form}>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            secureTextEntry
            autoComplete="current-password"
            onSubmitEditing={handleSignIn}
          />
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <PrimaryButton title="Sign In" onPress={handleSignIn} loading={loading} />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New to Spark? </Text>
          <Link href="/sign-up" replace style={styles.link}>
            Create an account
          </Link>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.background },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: Space.xxl },
  form: { gap: Space.xl, marginTop: Space.xxxl + 4 },
  error: { ...Type.subheadline, color: Brand.error, textAlign: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: Space.l },
  footerText: { ...Type.subheadline, color: Brand.textMuted },
  // Padded so the link is a full-size touch target, not just the height of the text.
  link: { ...Type.subheadline, fontWeight: '600', color: Brand.text, textDecorationLine: 'underline', paddingVertical: Space.m, paddingHorizontal: Space.xs },
});
