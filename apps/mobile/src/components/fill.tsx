import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

import { CheckerFill, GrainFill } from './pixel';

/**
 * Superfície cheia do botão primário e das barras (escolha em aberto no protótipo):
 * granulado = cor + grão de 4 px; marrom = cor lisa; gradiente = 3 tons
 * (grafite, marrom, roxo suave) que deslizam uma vez em 6 s e param, com grão
 * sutil e brilho de espelho no topo. Alto contraste fica liso.
 */
export function SurfaceFill() {
  const t = useTheme();
  if (t.fill === 'granulado') return <CheckerFill color={t.colors.grao} />;
  if (t.fill === 'gradiente') return <GradientSlide />;
  return null;
}

function GradientSlide() {
  const t = useTheme();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!w) return;
    if (t.reduceMotion) {
      x.setValue(1);
      return;
    }
    x.setValue(0);
    Animated.timing(x, {
      toValue: 1,
      duration: 6000,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [w, t.reduceMotion, x]);

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Animated.View
          style={{
            width: w * 2,
            height: '100%',
            transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, -w] }) }],
          }}
        >
          {/* faixa de 200%: a janela mostra só uma transição por vez (grafite→marrom, depois marrom→roxo) */}
          <LinearGradient
            colors={t.colors.gradiente as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 1, y: 0.6 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
      <GrainFill color={t.colors.graoSutil} />
      {/* espelho: brilho que some antes da linha do texto (não reduz o contraste do rótulo) */}
      <LinearGradient
        colors={[t.colors.brilho, 'transparent']}
        locations={[0, 0.42]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
