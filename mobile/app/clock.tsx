import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { ScreenShell } from '../src/components/ScreenShell';
import { api } from '../src/lib/api';
import { useAuth } from '../src/lib/auth';
import { useThemeColors } from '../src/theme/tokens';

type Shift = { planned_start: string; planned_end: string; location: string };
type Current = {
  entry: Record<string, unknown> | null;
  shift: Shift | null;
  serverTime: string;
  breakRulesProgress: { data: unknown[] };
};

const formatTime = (value: unknown) =>
  typeof value === 'string' ? new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—';

export default function Clock() {
  const { session } = useAuth();
  const { colors } = useThemeColors();
  const [data, setData] = useState<Current | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!session) return;
    try {
      const d = await api<Current>('/time-entries/current', session.access_token);
      setData(d);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load clock status.');
    }
  }, [session]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(() => void refresh(), 60_000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      clearInterval(timer);
      clearInterval(poll);
      sub.remove();
    };
  }, [refresh]);

  async function onManualRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  async function action(path: string, method: 'POST' | 'PATCH' = 'POST') {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      await api(path, session.access_token, { method, body: JSON.stringify({}) });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const entry = data?.entry;
  const breaks = Array.isArray(entry?.['breaks']) ? (entry['breaks'] as Record<string, unknown>[]) : [];
  const runningBreak = breaks.find((item) => item['end_at'] === null);
  const elapsed = entry ? Math.max(0, Math.floor((now - new Date(String(entry['clock_in'])).getTime()) / 1000)) : 0;
  const h = String(Math.floor(elapsed / 3600)).padStart(2, '0');
  const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
  const s = String(elapsed % 60).padStart(2, '0');

  function handleClockPress() {
    if (entry) {
      Alert.alert('Clock out?', 'Are you sure you want to end your current shift?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clock out', style: 'destructive', onPress: () => void action('/time-entries/clock-out') },
      ]);
    } else {
      void action('/time-entries/clock-in');
    }
  }

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <ScreenShell
      title="Clock In"
      subtitle={todayLabel}
      refreshing={refreshing}
      onRefresh={() => void onManualRefresh()}
    >
      {error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
          <Ionicons name="alert-circle" size={18} color={colors.danger} />
          <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
        </View>
      ) : null}

      <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View
          style={[
            styles.statusPill,
            { backgroundColor: entry ? (runningBreak ? colors.warningSoft : colors.successSoft) : colors.surfaceAlt },
          ]}
        >
          <View
            style={[
              styles.dot,
              { backgroundColor: entry ? (runningBreak ? colors.warning : colors.success) : colors.muted },
            ]}
          />
          <Text
            style={[
              styles.statusText,
              { color: entry ? (runningBreak ? colors.warning : colors.success) : colors.muted },
            ]}
          >
            {entry ? (runningBreak ? 'ON BREAK' : 'WORKING') : 'READY TO START'}
          </Text>
        </View>

        <Text style={[styles.timer, { color: colors.text }]}>{entry ? `${h}:${m}:${s}` : '00:00:00'}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={entry ? 'Clock out' : 'Clock in'}
          disabled={busy}
          onPress={handleClockPress}
          style={({ pressed }) => [
            styles.outerRing,
            {
              backgroundColor: entry ? colors.dangerSoft : colors.primarySoft,
              borderColor: entry ? colors.danger : colors.primary,
              opacity: busy || pressed ? 0.82 : 1,
            },
          ]}
        >
          <View style={[styles.innerCircle, { backgroundColor: entry ? colors.danger : colors.primary }]}>
            {busy ? (
              <ActivityIndicator color="#FFFFFF" size="large" />
            ) : (
              <>
                <Ionicons name={entry ? 'stop-circle-outline' : 'finger-print'} size={34} color="#FFFFFF" />
                <Text style={styles.circleTitle}>{entry ? 'CLOCK OUT' : 'CLOCK IN'}</Text>
                <Text style={styles.circleSub}>Tap to {entry ? 'end' : 'start'} shift</Text>
              </>
            )}
          </View>
        </Pressable>

        {entry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={runningBreak ? 'End break' : 'Start break'}
            disabled={busy}
            onPress={() =>
              void (runningBreak
                ? action(`/breaks/${String(runningBreak['id'])}/end`, 'PATCH')
                : action(`/time-entries/${String(entry['id'])}/breaks`))
            }
            style={({ pressed }) => [
              styles.breakButton,
              {
                backgroundColor: runningBreak ? colors.info : colors.surfaceAlt,
                borderColor: runningBreak ? colors.info : colors.border,
                opacity: busy || pressed ? 0.8 : 1,
              },
            ]}
          >
            <Ionicons
              name={runningBreak ? 'play-circle-outline' : 'cafe-outline'}
              size={18}
              color={runningBreak ? '#FFFFFF' : colors.text}
            />
            <Text style={[styles.breakButtonText, { color: runningBreak ? '#FFFFFF' : colors.text }]}>
              {runningBreak ? 'End break' : 'Take a break'}
            </Text>
          </Pressable>
        ) : null}

        <Text style={[styles.hint, { color: colors.muted }]}>Server time keeps your hours accurate</Text>
      </View>

      <View style={styles.row}>
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Planned shift</Text>
          <Text style={[styles.cardValue, { color: colors.textSecondary }]}>
            {data?.shift ? `${formatTime(data.shift.planned_start)} – ${formatTime(data.shift.planned_end)}` : 'No planned shift'}
          </Text>
          <Text style={[styles.cardMeta, { color: colors.muted }]}>
            {data?.shift?.location ?? 'You can still clock in'}
          </Text>
        </View>

        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Today so far</Text>
          <Text style={[styles.cardValue, { color: colors.textSecondary }]}>
            {entry ? `Started ${formatTime(entry['clock_in'])}` : 'Not clocked in'}
          </Text>
          <Text style={[styles.cardMeta, { color: colors.muted }]}>Breaks tracked automatically</Text>
        </View>
      </View>

      <View style={[styles.reminderCard, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
        <Ionicons name="information-circle-outline" size={20} color={colors.warning} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.reminderTitle, { color: colors.warning }]}>Break policy reminder</Text>
          <Text style={[styles.reminderBody, { color: colors.textSecondary }]}>
            A 30-minute break is required after 6 hours of work.
          </Text>
        </View>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  errorText: { flex: 1, fontSize: 13, fontWeight: '600' },
  heroCard: {
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  timer: {
    fontSize: 46,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    marginVertical: 18,
  },
  outerRing: {
    width: 192,
    height: 192,
    borderRadius: 96,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCircle: {
    width: 162,
    height: 162,
    borderRadius: 81,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  circleTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginTop: 4 },
  circleSub: { fontSize: 11, color: 'rgba(255,255,255,0.82)' },
  breakButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 18,
  },
  breakButtonText: { fontSize: 14, fontWeight: '700' },
  hint: { fontSize: 12, marginTop: 14 },
  row: { flexDirection: 'row', gap: 12 },
  infoCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
  },
  cardTitle: { fontSize: 13, fontWeight: '700' },
  cardValue: { fontSize: 14, fontWeight: '600', marginTop: 2 },
  cardMeta: { fontSize: 12 },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  reminderTitle: { fontSize: 13, fontWeight: '700' },
  reminderBody: { fontSize: 12, marginTop: 2 },
});
