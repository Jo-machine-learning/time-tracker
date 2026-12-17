import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { ScreenShell } from '../src/components/ScreenShell';
import { api } from '../src/lib/api';
import { useAuth } from '../src/lib/auth';
import { useThemeColors } from '../src/theme/tokens';

interface Shift {
  id: string;
  planned_start: string;
  planned_end: string;
  location: string;
  status: string;
}

export default function Shifts() {
  const { session } = useAuth();
  const { colors } = useThemeColors();
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const data = await api<Shift[]>('/shifts/my', session.access_token);
      setShifts(data);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load shifts.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <ScreenShell
      title="Shifts"
      subtitle="Your upcoming schedule"
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
    >
      {error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
      ) : shifts.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="calendar-outline" size={32} color={colors.muted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No upcoming shifts</Text>
          <Text style={[styles.emptyBody, { color: colors.muted }]}>
            When your manager schedules shifts for you, they will appear here.
          </Text>
        </View>
      ) : (
        shifts.map((s) => (
          <View key={s.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.cardTop}>
              <Text style={[styles.dateText, { color: colors.text }]}>
                {new Date(s.planned_start).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </Text>
              <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.badgeText, { color: colors.primary }]}>{s.status}</Text>
              </View>
            </View>
            <Text style={[styles.timeText, { color: colors.textSecondary }]}>
              {new Date(s.planned_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
              {new Date(s.planned_end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
            <View style={styles.locRow}>
              <Ionicons name="location-outline" size={14} color={colors.muted} />
              <Text style={[styles.locText, { color: colors.muted }]}>{s.location}</Text>
            </View>
          </View>
        ))
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  errorBox: { padding: 12, borderRadius: 12 },
  errorText: { fontSize: 13, fontWeight: '600' },
  emptyCard: { padding: 28, borderRadius: 16, borderWidth: 1, alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  emptyBody: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 6 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dateText: { fontSize: 15, fontWeight: '700' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  timeText: { fontSize: 14, fontWeight: '600' },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  locText: { fontSize: 12 },
});
