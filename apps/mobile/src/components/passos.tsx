import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/** Os 3 passos de "como funciona" (PASSOS do protótipo), usados na apresentação e na ajuda (D11). */
export const PASSOS = ['Estude por partes curtas.', 'Tudo fica salvo no aparelho.', 'Com internet, envie as pendências.'];

/** Lista numerada (.passos): fio forte em cima, número display em marrom, fio fino entre itens. */
export function Passos({ itens = PASSOS }: { itens?: string[] }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <View accessibilityRole="list" style={{ borderTopWidth: t.border.strong, borderTopColor: c.ink }}>
      {itens.map((txt, i) => (
        <View
          key={txt}
          accessible
          accessibilityLabel={`${i + 1}. ${txt}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: t.spacing[3],
            paddingVertical: t.spacing[3],
            borderBottomWidth: t.border.hairline,
            borderBottomColor: c.ink,
          }}
        >
          <Text
            variant="title"
            importantForAccessibility="no"
            style={{ width: 40, color: t.highContrast ? c.ink : c.marrom }}
          >
            {String(i + 1)}
          </Text>
          <Text variant="bodyStrong" style={{ flex: 1 }}>
            {txt}
          </Text>
        </View>
      ))}
    </View>
  );
}
