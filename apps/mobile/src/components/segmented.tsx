import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Grupo de opções (.grupo__ops / .seg): caixa com contorno 2, divisórias de 2,
 * selecionado em ink com texto em papel. `columns` 2 vira grade 2 × 2.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  columns,
  accessibilityLabel,
  uppercase,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  columns?: number;
  accessibilityLabel: string;
  /** .seg: caixa alta com espaçamento 0,06 em. */
  uppercase?: boolean;
}) {
  const t = useTheme();
  const c = t.colors;
  const cols = columns ?? options.length;
  const rows = Math.ceil(options.length / cols);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={{ borderWidth: t.border.strong, borderColor: c.ink }}>
      {Array.from({ length: rows }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', borderTopWidth: r ? t.border.strong : 0, borderTopColor: c.ink }}>
          {options.slice(r * cols, r * cols + cols).map((op, i) => {
            const selected = op.value === value;
            return (
              <Pressable
                key={op.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => onChange(op.value)}
                style={{
                  flex: 1,
                  minHeight: t.touchMin,
                  padding: t.spacing[1],
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderLeftWidth: i ? t.border.strong : 0,
                  borderLeftColor: c.ink,
                  backgroundColor: selected ? c.ink : c.surface,
                }}
              >
                <Text
                  variant="monoStrong"
                  style={{
                    color: selected ? c.paper : c.ink,
                    textAlign: 'center',
                    letterSpacing: uppercase ? 0.78 : 0,
                    textTransform: uppercase ? 'uppercase' : 'none',
                  }}
                >
                  {op.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
