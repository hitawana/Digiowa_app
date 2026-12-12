import { View } from 'react-native';

import { useTheme } from '@/theme';

import { SurfaceFill } from './fill';
import { Text } from './text';

/** Progresso em pixels (h-progress): célula 12 × fz; feita em ink, ou na cor de destaque com "mais cor". */
export function Progress({ total, done, label }: { total: number; done: number; label?: string }) {
  const t = useTheme();
  const c = t.colors;
  const side = Math.round(12 * t.fontScale);
  const filled = t.maisCor && !t.highContrast ? c.accent : c.ink;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: done }}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.pixel }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{ width: side, height: side, borderWidth: t.border.strong, borderColor: c.ink, backgroundColor: i < done ? filled : c.surface }}
        />
      ))}
      {label ? (
        <Text variant="mono" tone="inkSoft" style={{ marginLeft: t.spacing[2], letterSpacing: 0 }}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Barra contínua: download do módulo (.dl-barra, 10 px, cor de destaque lisa)
 * ou envio (.barra-envio, 16 px, com a superfície cheia do botão).
 */
export function Bar({ value, kind = 'download', label }: { value: number; kind?: 'download' | 'envio'; label: string }) {
  const t = useTheme();
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={{ height: kind === 'envio' ? 16 : 10, borderWidth: t.border.strong, borderColor: t.colors.ink, backgroundColor: t.colors.surface }}
    >
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: t.colors.accent, overflow: 'hidden' }}>
        {kind === 'envio' && <SurfaceFill />}
      </View>
    </View>
  );
}
