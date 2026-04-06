import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { requestPasswordReset } from '@/services/backend';

function isValidEmail(value: string): boolean {
  return /\S+@\S+\.\S+/.test(value);
}

function toAuthMessage(error: unknown, fallback: string): string {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code?: string }).code) : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/invalid-credential':
      return 'Invalid email or password.';
    case 'auth/wrong-password':
      return 'Wrong password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled in Firebase Authentication.';
    default:
      return error instanceof Error ? error.message : fallback;
  }
}

export default function LoginScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const router = useRouter();
  const { login, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const onLogin = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Email and password are required.');
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      setError(null);
      setInfo(null);
      await login(normalizedEmail, password);
      router.replace('/(tabs)');
    } catch (e) {
      setError(toAuthMessage(e, 'Login failed'));
    }
  };

  const onForgotPassword = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError('Enter your email to reset password.');
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsResetting(true);
    try {
      setError(null);
      await requestPasswordReset(normalizedEmail);
      setInfo('Password reset email sent. Check your inbox.');
    } catch (e) {
      setError(toAuthMessage(e, 'Unable to send password reset email.'));
      setInfo(null);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: c.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={[styles.title, { color: c.text }]}>Sign In</Text>
      <Text style={[styles.subtitle, { color: c.textSecondary }]}>Access your Obliesk dashboard</Text>

      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={c.textSecondary}
        autoCapitalize="none"
        keyboardType="email-address"
        autoCorrect={false}
        style={[styles.input, { borderColor: c.border, color: c.text, backgroundColor: c.surface }]}
      />

      <View style={[styles.passwordRow, { borderColor: c.border, backgroundColor: c.surface }]}> 
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={c.textSecondary}
          secureTextEntry={!showPassword}
          style={[styles.passwordInput, { color: c.text }]}
        />
        <Pressable onPress={() => setShowPassword((v) => !v)}>
          <Text style={[styles.toggleText, { color: c.textSecondary }]}>{showPassword ? 'Hide' : 'Show'}</Text>
        </Pressable>
      </View>

      {!!error && <Text style={[styles.error, { color: c.red }]}>{error}</Text>}
      {!!info && <Text style={[styles.info, { color: c.green }]}>{info}</Text>}

      <TouchableOpacity onPress={onForgotPassword} disabled={isResetting || isLoading}>
        <Text style={[styles.forgotLink, { color: c.textSecondary }]}> 
          {isResetting ? 'Sending reset email...' : 'Forgot password?'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: c.text }]}
        disabled={isLoading || isResetting}
        onPress={onLogin}
      >
        <Text style={[styles.buttonText, { color: c.background }]}>{isLoading ? 'Signing in...' : 'Sign In'}</Text>
      </TouchableOpacity>

      <Text style={[styles.footer, { color: c.textSecondary }]}>No account? <Link href={'/register' as any} style={{ color: c.text }}>Create one</Link></Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    fontSize: 15,
  },
  passwordRow: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  passwordInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 12,
    paddingRight: 12,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  button: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    fontSize: 12,
    marginBottom: 8,
  },
  info: {
    fontSize: 12,
    marginBottom: 8,
  },
  forgotLink: {
    fontSize: 13,
    textAlign: 'right',
    marginBottom: 8,
  },
  footer: {
    marginTop: 16,
    fontSize: 13,
    textAlign: 'center',
  },
});
