import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColors } from '../theme/tokens';

const TABS = [
  { href: '/clock', label: 'Clock', icon: 'time-outline', activeIcon: 'time' },
  { href: '/shifts', label: 'Shifts', icon: 'calendar-outline', activeIcon: 'calendar' },
  { href: '/history', label: 'History', icon: 'list-outline', activeIcon: 'list' },
  { href: '/profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Pressable
            key={tab.href}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={() => {
              if (!active) router.replace(tab.href);
            }}
            style={({ pressed }) => [
              styles.tab,
              active && { backgroundColor: colors.primarySoft },
              pressed && { opacity: 0.75 },
            ]}
          >
            <Ionicons
              name={active ? tab.activeIcon : tab.icon}
              size={22}
              color={active ? colors.primary : colors.muted}
            />
            <Text
              style={[
                styles.label,
                { color: active ? colors.primary : colors.muted, fontWeight: active ? '700' : '500' },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 12,
    gap: 3,
    minHeight: 48,
  },
  label: {
    fontSize: 11,
  },
});
