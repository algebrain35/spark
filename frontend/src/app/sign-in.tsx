import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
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
        <Text style={styles.logo}>Spark</Text>
        <Text style={styles.title}>Welcome back</Text>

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
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton title="Sign in" onPress={handleSignIn} loading={loading} />
        </View>

        <Text style={styles.footer}>
          New to Spark?{' '}
          <Link href="/sign-up" replace style={styles.link}>
            Create an account
          </Link>
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  logo: { fontSize: 40, fontWeight: 'bold', color: '#FF4D6D', textAlign: 'center' },
  title: { fontSize: 22, fontWeight: '600', textAlign: 'center', marginTop: 8, color: '#000000' },
  form: { gap: 16, marginTop: 32 },
  error: { fontSize: 14, color: '#D92D20', textAlign: 'center' },
  footer: { fontSize: 15, color: '#666666', textAlign: 'center', marginTop: 24 },
  link: { color: '#FF4D6D', fontWeight: '700' },
});
