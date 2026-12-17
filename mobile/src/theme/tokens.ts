import { useColorScheme } from 'react-native';

export const lightColors = {
  primary: '#0F766E',
  primarySoft: '#CCFBF1',
  accent: '#14B8A6',
  bg: '#F4F7F6',
  surface: '#FFFFFF',
  surfaceAlt: '#F8FAF9',
  text: '#0F172A',
  textSecondary: '#475569',
  muted: '#64748B',
  border: '#E2E8F0',
  success: '#059669',
  successSoft: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  info: '#2563EB',
  infoSoft: '#DBEAFE',
} as const;

export const darkColors = {
  primary: '#14B8A6',
  primarySoft: 'rgba(20, 184, 166, 0.18)',
  accent: '#5EEAD4',
  bg: '#090F0E',
  surface: '#111C1A',
  surfaceAlt: '#162421',
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  muted: '#94A3B8',
  border: '#1E322E',
  success: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.18)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.18)',
  danger: '#EF4444',
  dangerSoft: 'rgba(239, 68, 68, 0.18)',
  info: '#60A5FA',
  infoSoft: 'rgba(96, 165, 250, 0.18)',
} as const;

export type ThemeColors = typeof lightColors | typeof darkColors;

export function useThemeColors(): { colors: ThemeColors; isDark: boolean } {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { colors: isDark ? darkColors : lightColors, isDark };
}

export const colors = lightColors;
