import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ScreenShell } from '../src/components/ScreenShell';
import { api } from '../src/lib/api';
import { useAuth } from '../src/lib/auth';
import { useThemeColors } from '../src/theme/tokens';

type ProfileData = { name: string; email: string; role: string; weekly_target_hours: number };

export default function Profile() {
  const { session, clear } = useAuth();
  const router = useRouter();
  const { colors } = useThemeColors();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (!session) return;
    void api<ProfileData>('/auth/me', session.access_token)
      .then((p) => {
        setProfile(p);
        setName(p.name);
      })
      .catch(() => {
        setIsError(true);
        setMessage('Profile unavailable');
      });
  }, [session]);

  async function save() {
    if (!session || !name.trim()) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      const p = await api<ProfileData>('/profiles/me', session.access_token, {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim() }),
      });
      setProfile(p);
      setMessage('Profile saved');
    } catch (e) {
      setIsError(true);
      setMessage(e instanceof Error ? e.message : 'Could not update profile');
    } finally {
      setBusy(false);
    }
  }

  function confirmLogout() {
    Alert.alert('Log out?', 'You will need to sign in again to clock in.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => {
          void clear().then(() => router.replace('/login'));
        },
      },
    ]);
  }

  return (
    <ScreenShell title="Profile" subtitle="Account & preferences">
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.muted }]}>Full name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
        />

        <Text style={[styles.label, { color: colors.muted, marginTop: 14 }]}>Email</Text>
        <Text style={[styles.value, { color: colors.text }]}>{profile?.email ?? 'Loading…'}</Text>

        <Text style={[styles.label, { color: colors.muted, marginTop: 14 }]}>Role · Weekly target</Text>
        <Text style={[styles.value, { color: colors.text }]}>
          {profile?.role ?? '—'} · {profile?.weekly_target_hours ?? 40} hours
        </Text>

        {message ? (
          <View style={[styles.msgBox, { backgroundColor: isError ? colors.dangerSoft : colors.successSoft }]}>
            <Text style={[styles.msgText, { color: isError ? colors.danger : colors.success }]}>{message}</Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save profile"
          disabled={busy}
          onPress={() => void save()}
          style={({ pressed }) => [styles.saveBtn, { backgroundColor: colors.primary, opacity: busy || pressed ? 0.8 : 1 }]}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveBtnText}>Save profile</Text>}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log out"
          onPress={confirmLogout}
          style={({ pressed }) => [
            styles.logoutBtn,
            { backgroundColor: colors.dangerSoft, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={[styles.logoutBtnText, { color: colors.danger }]}>Log out</Text>
        </Pressable>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: 18, borderWidth: 1 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  value: { fontSize: 15, fontWeight: '600' },
  msgBox: { padding: 10, borderRadius: 10, marginTop: 14 },
  msgText: { fontSize: 13, fontWeight: '600' },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  logoutBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  logoutBtnText: { fontSize: 15, fontWeight: '700' },
});
