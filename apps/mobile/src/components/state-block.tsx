import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

type Variant = 'default' | 'error' | 'success';

/** Bloco de estado (h-state): vazio, erro (borda e sombra em danger) e sucesso. */
export function StateBlock({
  head,
  title,
  text,
  variant = 'default',
  children,
}: {
  head: string;
  title?: string;
  text?: string;
  variant?: Variant;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const c = t.colors;
  const headColor = variant === 'error' ? c.danger : variant === 'success' ? c.success : c.ink;
  return (
    <View
      accessibilityLiveRegion={variant === 'error' ? 'assertive' : 'polite'}
      style={{
        alignItems: 'flex-start',
        gap: t.spacing[3],
        padding: t.spacing[6],
        backgroundColor: c.surface,
        borderWidth: t.border.strong,
        borderColor: variant === 'error' ? c.danger : c.ink,
        boxShadow: variant === 'error' ? t.shadows.danger : undefined,
        marginRight: variant === 'error' ? t.layout.sombraOff : 0,
        marginBottom: variant === 'error' ? t.layout.sombraOff : 0,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[2] }}>
        <View style={{ width: 9, height: 9, backgroundColor: headColor }} />
        <Text variant="label" style={{ color: headColor }}>
          {head}
        </Text>
      </View>
      {title ? (
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {text ? (
        <Text variant="small" tone="inkSoft">
          {text}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
