import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { SurfaceFill } from './fill';
import { PixelIcon } from './pixel';
import { Text } from './text';

function Circle({ size, iconSize, pressed, disabled }: { size: number; iconSize: number; pressed: boolean; disabled?: boolean }) {
  const t = useTheme();
  const c = t.colors;
  const down = pressed && !t.reduceMotion && !disabled;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: t.border.strong,
        borderColor: c.ink,
        backgroundColor: disabled ? c.surfaceSunken : pressed ? c.accentHover : c.accent,
        boxShadow: disabled ? undefined : down ? t.shadows.hardSm : t.shadows.hard,
        transform: down ? [{ translateX: t.pressOffset }, { translateY: t.pressOffset }] : [],
      }}
    >
      {!disabled && <SurfaceFill />}
      <PixelIcon name="seta" size={iconSize} color={disabled ? c.inkSoft : c.onAccent} />
    </View>
  );
}

/** Botão compacto (.btn-roda): rótulo visível + círculo de 64, um só alvo (D9, D10). */
export function RoundButton({ title, onPress, disabled }: { title: string; onPress?: () => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[3], minHeight: 64, paddingLeft: t.spacing[4], alignSelf: 'center' }}
    >
      {({ pressed }) => (
        <>
          <Text variant="button" tone={disabled ? 'inkSoft' : 'ink'} style={{ fontSize: Math.round(15 * t.fontScale), letterSpacing: 1.2 }}>
            {title}
          </Text>
          <Circle size={64} iconSize={24} pressed={pressed} disabled={disabled} />
        </>
      )}
    </Pressable>
  );
}

/** Botão só com seta (.btn-circ), 88 px; exige rótulo acessível. */
export function CircleButton({ accessibilityLabel, onPress }: { accessibilityLabel: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={{ alignSelf: 'center' }}>
      {({ pressed }) => <Circle size={88} iconSize={32} pressed={pressed} />}
    </Pressable>
  );
}
