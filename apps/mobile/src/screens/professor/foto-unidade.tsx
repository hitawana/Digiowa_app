import type { ImagemDaAula, PosicaoDaImagem, Unidade } from '@digiowa/contract';
import { Image } from 'expo-image';
import { useRef } from 'react';
import { AccessibilityInfo, Animated, PanResponder, Pressable, View } from 'react-native';

import { Button, Text, TextField } from '@/components';
import { useTheme } from '@/theme';

const ROTULO: Record<PosicaoDaImagem, string> = {
  antes_do_texto: 'Antes do texto',
  depois_do_texto: 'Depois do texto',
  depois_do_esquema: 'Depois do esquema',
};

/** Locais válidos na unidade: "depois do esquema" só existe quando a unidade tem esquema. */
export const locaisDe = (u: Unidade): PosicaoDaImagem[] =>
  u.esquema ? ['antes_do_texto', 'depois_do_texto', 'depois_do_esquema'] : ['antes_do_texto', 'depois_do_texto'];

/**
 * Foto da unidade no editor (P5): local escolhido arrastando a foto até uma vaga,
 * tocando na vaga ou pelos botões Mover para cima / Mover para baixo (D9);
 * descrição obrigatória como texto alternativo (D10).
 */
export function FotoDaUnidade({
  u,
  n,
  onMudar,
  onRemover,
}: {
  u: Unidade & { imagem: ImagemDaAula };
  n: number;
  onMudar: (im: ImagemDaAula) => void;
  onRemover: () => void;
}) {
  const t = useTheme();
  const c = t.colors;
  const locais = locaisDe(u);
  const idx = Math.max(0, locais.indexOf(u.imagem.posicao));
  const vagas = useRef<Partial<Record<PosicaoDaImagem, { y: number; h: number }>>>({});
  const arraste = useRef(new Animated.Value(0)).current;

  const mover = (pos: PosicaoDaImagem) => {
    onMudar({ ...u.imagem, posicao: pos });
    AccessibilityInfo.announceForAccessibility(`Foto: ${ROTULO[pos]}.`);
  };

  // Arrastar: ao soltar, a foto vai para a vaga cujo centro ficou mais perto.
  const atual = useRef({ u, locais });
  atual.current = { u, locais };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: Animated.event([null, { dy: arraste }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        const { u: un, locais: ls } = atual.current;
        const de = vagas.current[un.imagem!.posicao];
        arraste.setValue(0);
        if (!de) return;
        const alvo = de.y + de.h / 2 + g.dy;
        let melhor = un.imagem!.posicao;
        let dist = Infinity;
        for (const l of ls) {
          const v = vagas.current[l];
          if (!v) continue;
          const d = Math.abs(alvo - (v.y + v.h / 2));
          if (d < dist) [dist, melhor] = [d, l];
        }
        if (melhor !== un.imagem!.posicao) mover(melhor);
      },
      onPanResponderTerminate: () => arraste.setValue(0),
    }),
  ).current;

  const bloco = (rotulo: string) => (
    <View style={{ padding: t.spacing[3], borderWidth: t.border.hairline, borderColor: c.ink, backgroundColor: c.surfaceSunken }}>
      <Text variant="mono">{rotulo}</Text>
    </View>
  );

  const vaga = (pos: PosicaoDaImagem) => {
    const aqui = u.imagem.posicao === pos;
    return (
      <View key={pos} onLayout={(e) => (vagas.current[pos] = { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}>
        {aqui ? (
          <Animated.View
            {...pan.panHandlers}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={{ transform: [{ translateY: arraste }], zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: t.spacing[3], padding: t.spacing[2], borderWidth: t.border.strong, borderColor: c.ink, backgroundColor: c.surface }}
          >
            <Image source={{ uri: u.imagem.dados }} contentFit="cover" style={{ width: 72, height: 54 }} />
            <Text variant="mono" style={{ flex: 1 }}>
              Foto · arraste para mudar o local
            </Text>
          </Animated.View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Pôr a foto: ${ROTULO[pos]}`}
            onPress={() => mover(pos)}
            style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: t.spacing[3], borderWidth: t.border.hairline, borderStyle: 'dashed', borderColor: c.ink }}
          >
            <Text variant="small">{ROTULO[pos]}</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={{ gap: t.spacing[3] }}>
      <View accessibilityLabel={`Local da foto na unidade ${n}`} style={{ gap: t.spacing[2] }}>
        {vaga(locais[0])}
        {bloco('Texto da unidade')}
        {vaga(locais[1])}
        {locais[2] ? bloco('Esquema') : null}
        {locais[2] ? vaga(locais[2]) : null}
      </View>
      <Text variant="small">{`Local atual: ${ROTULO[u.imagem.posicao]}.`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing[3] }}>
        <Button title="Mover para cima" variant="secondary" disabled={idx === 0} onPress={() => mover(locais[idx - 1])} accessibilityLabel={`Mover a foto da unidade ${n} para cima`} />
        <Button
          title="Mover para baixo"
          variant="secondary"
          disabled={idx === locais.length - 1}
          onPress={() => mover(locais[idx + 1])}
          accessibilityLabel={`Mover a foto da unidade ${n} para baixo`}
        />
      </View>
      <TextField
        label="Descrição da foto (texto alternativo)"
        accessibilityLabel={`Descrição da foto da unidade ${n}`}
        value={u.imagem.descricao}
        onChangeText={(x) => onMudar({ ...u.imagem, descricao: x })}
      />
      <Button title="Remover foto" variant="link" onPress={onRemover} accessibilityLabel={`Remover a foto da unidade ${n}`} />
    </View>
  );
}
