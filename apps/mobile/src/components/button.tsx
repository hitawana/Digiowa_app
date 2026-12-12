import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { SurfaceFill } from './fill';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'link';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  /** Largura toda menos o deslocamento da sombra (h-btn--full). */
  full?: boolean;
  /** md = 48 (D9); acao = 56 (--btn-alto, par de botões e Lab). */
  size?: 'md' | 'acao';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  variant = 'secondary',
  full,
  size = 'md',
  disabled,
  loading,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const t = useTheme();
  const c = t.colors;
  const inactive = disabled || loading;

  if (variant === 'link') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled: inactive }}
        disabled={inactive}
        onPress={onPress}
        style={[{ minHeight: t.touchMin, justifyContent: 'center', alignSelf: 'flex-start' }, style]}
      >
        {({ pressed }) => (
          // Sublinhado como régua de 2 px: o textDecorationLine do Android some ao trocar de tema.
          <View style={{ alignSelf: 'flex-start', borderBottomWidth: t.border.strong, borderBottomColor: pressed ? c.accentHover : c.accent }}>
            <Text variant="button" style={{ color: pressed ? c.accentHover : c.accent }}>
              {title}
            </Text>
          </View>
        )}
      </Pressable>
    );
  }

  // D7: desabilitado sem opacidade; mantém a geometria com sombra em line-strong.
  const primary = variant === 'primary';
  const fg = disabled ? c.inkSoft : primary ? c.onAccent : c.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => {
        const down = pressed && !t.reduceMotion;
        return [
          styles.base,
          {
            minHeight: size === 'acao' ? t.layout.btnAlto : t.touchMin,
            paddingHorizontal: size === 'acao' ? t.spacing[2] : t.spacing[6],
            gap: t.spacing[2],
            borderWidth: t.border.strong,
            borderColor: disabled ? c.lineStrong : c.ink,
            backgroundColor: disabled ? c.surfaceSunken : primary ? (pressed ? c.accentHover : c.accent) : c.surface,
            boxShadow: disabled ? t.shadows.disabled : down ? t.shadows.hardSm : t.shadows.hard,
            transform: down ? [{ translateX: t.pressOffset }, { translateY: t.pressOffset }] : [],
          },
          full && { alignSelf: 'stretch', marginRight: t.layout.sombraOff },
          style,
        ];
      }}
    >
      {primary && !disabled && <SurfaceFill />}
      {loading && <BusyPixels color={fg} />}
      <Text variant="button" style={{ color: fg, textAlign: 'center' }}>
        {title}
      </Text>
    </Pressable>
  );
}

/** Três pixels piscando (h-btn__px); parados com "Reduzir animações". */
function BusyPixels({ color }: { color: string }) {
  const t = useTheme();
  const step = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (t.reduceMotion) return;
    const loop = Animated.loop(
      Animated.timing(step, { toValue: 3, duration: 1000, useNativeDriver: true, isInteraction: false }),
    );
    loop.start();
    return () => loop.stop();
  }, [t.reduceMotion, step]);

  return (
    <View style={styles.pixels} accessibilityElementsHidden importantForAccessibility="no">
      {[0, 1, 2].map((i) => (
        <Animated.View
          key={i}
          style={{
            width: t.pixel,
            height: t.pixel,
            backgroundColor: color,
            opacity: t.reduceMotion
              ? 1
              : step.interpolate({
                  inputRange: [0, i, i + 0.001, 3],
                  outputRange: [1, 1, 0.2, 0.2],
                  extrapolate: 'clamp',
                }),
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    overflow: 'visible',
  },
  pixels: { flexDirection: 'row', gap: 2 },
});
