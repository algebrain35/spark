import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { useAuth } from '@/lib/auth';

const MIN_PASSWORD_LENGTH = 8; // same rule as the backend

type FieldErrors = { email?: string; password?: string; confirm?: string };

function validate(email: string, password: string, confirm: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (confirm !== password) {
    errors.confirm = 'Passwords don’t match.';
  }
  return errors;
}

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    const errors = validate(email, password, confirm);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setError(null);
    setLoading(true);
    try {
      await signUp(email.trim(), password);
      // Signed in: the root layout now switches to the tabs by itself.
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign up failed.');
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
        <Text style={styles.title}>Create your account</Text>

        <View style={styles.form}>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={fieldErrors.email}
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
            secureTextEntry
            autoComplete="new-password"
            error={fieldErrors.password}
          />
          <TextField
            label="Confirm password"
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Type it again"
            secureTextEntry
            autoComplete="new-password"
            onSubmitEditing={handleSignUp}
            error={fieldErrors.confirm}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton title="Create account" onPress={handleSignUp} loading={loading} />
        </View>

        <Text style={styles.footer}>
          Already have an account?{' '}
          <Link href="/sign-in" replace style={styles.link}>
            Sign in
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
