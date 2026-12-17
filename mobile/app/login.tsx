import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../src/lib/api';
import { useAuth } from '../src/lib/auth';
import { useThemeColors } from '../src/theme/tokens';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { save } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useThemeColors();

  async function submit() {
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await api<{ access_token: string; refresh_token: string; expires_at: number }>(
        '/auth/login',
        undefined,
        { method: 'POST', body: JSON.stringify({ email: email.trim(), password }) },
      );
      await save(result);
      router.replace('/clock');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in. Please check your credentials.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.root, { backgroundColor: colors.bg }]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: Math.max(insets.top, 24), paddingBottom: Math.max(insets.bottom, 24) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.brandRow}>
            <Image source={require('../assets/icon.png')} style={styles.logo} accessibilityLabel="Clock In logo" />
            <View>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>WORKFORCE ATTENDANCE</Text>
              <Text style={[styles.brand, { color: colors.text }]}>Clock In</Text>
            </View>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>Welcome back</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>Sign in to start your shift and track your hours.</Text>

          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            </View>
          ) : null}

          <Text style={[styles.label, { color: colors.textSecondary }]}>Email address</Text>
          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="name@company.com"
            placeholderTextColor={colors.muted}
            value={email}
            onChangeText={setEmail}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
          />

          <Text style={[styles.label, { color: colors.textSecondary }]}>Password</Text>
          <TextInput
            accessibilityLabel="Password"
            secureTextEntry
            autoComplete="password"
            placeholder="Enter your password"
            placeholderTextColor={colors.muted}
            value={password}
            onChangeText={setPassword}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            onPress={() => void submit()}
            disabled={busy}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.primary, opacity: busy || pressed ? 0.8 : 1 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Sign in</Text>
            )}
          </Pressable>

          <View style={styles.linkRow}>
            <Text style={[styles.inviteNote, { color: colors.muted }]}>New here? Ask your administrator for an account.</Text>
            <Link href="/forgot" style={[styles.link, { color: colors.primary }]}>
              Forgot password?
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20 },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  logo: { width: 44, height: 44, borderRadius: 12 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  brand: { fontSize: 22, fontWeight: '800' },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 18, lineHeight: 20 },
  errorBox: { padding: 12, borderRadius: 10, marginBottom: 14 },
  errorText: { fontSize: 13, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 10 },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  button: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  inviteNote: { fontSize: 12, flexShrink: 1 },
  link: { fontSize: 13, fontWeight: '600' },
});
