import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/**
 * Barra do app (.barra): grade 48 | 1fr | 48, título sempre na coluna do meio,
 * mesma altura com ou sem botões; o glifo de 20 px cai na margem de 24.
 */
export function AppBar({ title, left, right }: { title: string; left?: React.ReactNode; right?: React.ReactNode }) {
  const t = useTheme();
  const slot = { width: t.touchMin, height: t.touchMin };
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing[2],
        minHeight: t.layout.barraAlto,
        paddingVertical: t.spacing[1],
        paddingHorizontal: t.layout.telaMargem - 14,
        backgroundColor: t.colors.surface,
        borderBottomWidth: t.border.strong,
        borderBottomColor: t.colors.ink,
      }}
    >
      <View style={slot}>{left}</View>
      <Text variant="barTitle" accessibilityRole="header" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>
        {title}
      </Text>
      <View style={slot}>{right}</View>
    </View>
  );
}
