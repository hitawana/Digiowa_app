import { Pressable } from 'react-native';

import { useTheme } from '@/theme';

import { PixelIcon, type PixelIconName } from './pixel';
import { Text } from './text';

/** Botão de ícone (.icone-btn): 48 × 48, borda aparece ao tocar; rótulo acessível obrigatório (D10). */
export function IconButton({
  icon,
  label,
  accessibilityLabel,
  onPress,
}: {
  icon?: PixelIconName;
  /** Texto curto no lugar do ícone (ex.: "Aa"). */
  label?: string;
  accessibilityLabel: string;
  onPress?: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        width: t.touchMin,
        height: t.touchMin,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: t.border.strong,
        borderColor: pressed ? t.colors.ink : 'transparent',
      })}
    >
      {icon ? (
        <PixelIcon name={icon} size={20} />
      ) : (
        <Text variant="button" style={{ textTransform: 'none', letterSpacing: 0 }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
