import { View, type TextStyle } from 'react-native';

import { useTheme, type TypeVariant } from '@/theme';

import { Text } from './text';

/**
 * Metadados (.meta): itens com "•" entre eles; no início de linha o "•" é cortado.
 * Mesma técnica do protótipo: a linha avança 1,5 em para a esquerda e o contêiner recorta.
 */
export function Meta({
  items,
  variant = 'mono',
  colors,
  accessibilityLabel,
}: {
  items: string[];
  variant?: TypeVariant;
  /** Cor por item (ex.: disciplina em marrom no cabeçalho do card). */
  colors?: (string | undefined)[];
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const style = t.type[variant] as TextStyle;
  const sep = Math.round((style.fontSize ?? 13) * 1.5);
  return (
    <View style={{ overflow: 'hidden', flexShrink: 1 }} accessible accessibilityLabel={accessibilityLabel ?? items.join(', ')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', rowGap: 2, marginLeft: -sep }}>
        {items.map((item, i) => (
          <View key={`${i}-${item}`} style={{ marginLeft: sep }}>
            <Text
              variant={variant}
              importantForAccessibility="no"
              style={{ position: 'absolute', left: -sep / 2 - 4, color: t.colors.ink }}
            >
              •
            </Text>
            <Text variant={variant} style={colors?.[i] ? { color: colors[i] } : { color: t.colors.inkSoft }}>
              {item}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
