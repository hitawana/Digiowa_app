import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/** Aviso (h-notice) na paleta sem azul: contorno e ícone na cor de destaque, fundo tint. */
export function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <View
      accessibilityRole="summary"
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: t.spacing[3],
        padding: t.spacing[4],
        backgroundColor: c.accentTint,
        borderWidth: t.border.strong,
        borderColor: c.accent,
      }}
    >
      <View
        style={{ width: 24, height: 24, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}
        importantForAccessibility="no"
      >
        <Text variant="data" tone="onAccent" style={{ fontFamily: t.fonts.monoBold, fontSize: 14, lineHeight: 16 }}>
          i
        </Text>
      </View>
      <View style={{ flex: 1, gap: t.spacing[1] }}>
        <Text variant="label" tone="noticeInk">
          {title}
        </Text>
        <Text variant="small">{children}</Text>
      </View>
    </View>
  );
}
