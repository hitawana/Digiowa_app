import { useTheme, type TypeVariant } from '@/theme';

import { Text } from './text';

/**
 * Texto de destaque (marca-texto, .h-mark / .obj-mark) aninhado num parágrafo.
 * Granulado e marrom são fiéis; "gradiente" não tem equivalente em fundo de texto
 * em linha no React Native e cai para grafite (base do gradiente).
 */
export function Mark({ children, variant = 'bodyStrong' }: { children: string; variant?: TypeVariant }) {
  const t = useTheme();
  const bg = t.mark === 'gradiente' ? t.colors.grafite : t.markColor;
  return (
    <Text variant={variant} style={{ backgroundColor: bg, color: t.highContrast ? '#ffffff' : t.colors.paper }}>
      {` ${children} `}
    </Text>
  );
}
