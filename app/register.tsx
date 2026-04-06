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

function isValidEmail(value: string): boolean {
  return /\S+@\S+\.\S+/.test(value);
}

function toAuthMessage(error: unknown, fallback: string): string {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code?: string }).code) : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'That email is already registered.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-up is not enabled in Firebase Authentication.';
    default:
      return error instanceof Error ? error.message : fallback;
  }
}

export default function RegisterScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const c = Colors[colorScheme];
  const router = useRouter();
  const { register, isLoading } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onRegister = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!name.trim() || !normalizedEmail || !password || !confirmPassword) {
      setError('Name, email, and password are required.');
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setError(null);
      await register(name.trim(), normalizedEmail, password);
      router.replace('/(tabs)');
    } catch (e) {
      setError(toAuthMessage(e, 'Registration failed'));
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: c.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={[styles.title, { color: c.text }]}>Create Account</Text>
      <Text style={[styles.subtitle, { color: c.textSecondary }]}>Start tracking crashes in minutes</Text>

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Name"
        placeholderTextColor={c.textSecondary}
        style={[styles.input, { borderColor: c.border, color: c.text, backgroundColor: c.surface }]}
      />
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

      <View style={[styles.passwordRow, { borderColor: c.border, backgroundColor: c.surface }]}> 
        <TextInput
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Confirm Password"
          placeholderTextColor={c.textSecondary}
          secureTextEntry={!showConfirmPassword}
          style={[styles.passwordInput, { color: c.text }]}
        />
        <Pressable onPress={() => setShowConfirmPassword((v) => !v)}>
          <Text style={[styles.toggleText, { color: c.textSecondary }]}>{showConfirmPassword ? 'Hide' : 'Show'}</Text>
        </Pressable>
      </View>

      <Text style={[styles.passwordHint, { color: c.textSecondary }]}>Use at least 8 characters for your password.</Text>

      {!!error && <Text style={[styles.error, { color: c.red }]}>{error}</Text>}

      <TouchableOpacity
        style={[styles.button, { backgroundColor: c.text }]}
        disabled={isLoading}
        onPress={onRegister}
      >
        <Text style={[styles.buttonText, { color: c.background }]}>{isLoading ? 'Creating...' : 'Create Account'}</Text>
      </TouchableOpacity>

      <Text style={[styles.footer, { color: c.textSecondary }]}>Already have an account? <Link href={'/login' as any} style={{ color: c.text }}>Sign in</Link></Text>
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
  passwordHint: {
    fontSize: 12,
    marginBottom: 8,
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
  footer: {
    marginTop: 16,
    fontSize: 13,
    textAlign: 'center',
  },
});
