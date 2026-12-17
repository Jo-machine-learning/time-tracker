import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { ScreenShell } from '../src/components/ScreenShell';
import { api } from '../src/lib/api';
import { useAuth } from '../src/lib/auth';
import { useThemeColors } from '../src/theme/tokens';

type Page = { data: Record<string, unknown>[]; page: number; pageSize: number; total: number };

export default function History() {
  const { session } = useAuth();
  const { colors } = useThemeColors();
  const [page, setPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const data = await api<Page>('/time-entries/my?page=1&pageSize=30', session.access_token);
      setPage(data);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load history.');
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

  const rows = page?.data ?? [];

  return (
    <ScreenShell
      title="History"
      subtitle="Recent time entries"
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
      ) : rows.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="time-outline" size={32} color={colors.muted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No entries yet</Text>
          <Text style={[styles.emptyBody, { color: colors.muted }]}>
            Your completed shifts and clock-in records will appear here.
          </Text>
        </View>
      ) : (
        rows.map((row) => {
          const status = String(row['status'] ?? 'pending');
          const badgeBg =
            status === 'approved' ? colors.successSoft : status === 'corrected' ? colors.infoSoft : colors.warningSoft;
          const badgeColor =
            status === 'approved' ? colors.success : status === 'corrected' ? colors.info : colors.warning;
          return (
            <View key={String(row['id'])} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.cardTop}>
                <Text style={[styles.dateText, { color: colors.text }]}>
                  {new Date(String(row['clock_in'])).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
                <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                  <Text style={[styles.badgeText, { color: badgeColor }]}>{status}</Text>
                </View>
              </View>
              <Text style={[styles.timeText, { color: colors.textSecondary }]}>
                {new Date(String(row['clock_in'])).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                {row['clock_out']
                  ? new Date(String(row['clock_out'])).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : 'In progress'}
              </Text>
            </View>
          );
        })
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
});
