import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { PixelIcon, Screen, Text } from '@/components';
import { disciplinaDe, moduloPorId, partes, resumoParte, ROTULO_PARTE, type ParteId } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

/** Recuo da aba de cada pasta (.pasta--2 e --3: 22% e 44%). */
const RECUO = ['0%', '22%', '44%'] as const;

/** Pastas: escolha da parte quando o módulo tem 2 ou 3 (Aula, Questão, Laboratório). */
export function Pastas() {
  const t = useTheme();
  const c = t.colors;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { dados } = useEstadoApp();
  const [escolhida, setEscolhida] = useState<ParteId | null>(null);
  const m = id ? moduloPorId(id) : undefined;
  if (!m) {
    return (
      <Screen chrome={<ChromeTela rota="pastas" />}>
        <Text variant="body">Módulo não encontrado.</Text>
      </Screen>
    );
  }
  const disc = disciplinaDe(m);
  const fundo = [c.surface, c.accentTint, c.surfaceSunken];

  const abrir = (parte: ParteId) => {
    if (escolhida) return;
    const ir = () => router.push({ pathname: '/modulo', params: { id: m.id, aba: parte } });
    if (t.reduceMotion) return ir();
    // Levanta a pasta escolhida e abre só aquele conteúdo.
    setEscolhida(parte);
    setTimeout(() => {
      setEscolhida(null);
      ir();
    }, 320);
  };

  return (
    <Screen chrome={<ChromeTela rota="pastas" titulo={m.titulo} />} tab={`${disc.sigla} ${m.numero}`} contentContainerStyle={{ justifyContent: 'center' }}>
      <Text accessibilityRole="header" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>
        {`${m.titulo}: ${disc.nome}, módulo ${m.numero}. Escolha uma parte.`}
      </Text>
      <View accessibilityRole="list" accessibilityLabel="Partes do módulo" style={{ paddingVertical: t.layout.ritmoBloco }}>
        {partes(m).map((parte, i) => {
          const sobe = escolhida === parte;
          const apaga = escolhida && !sobe && !t.highContrast;
          return (
            <Pressable
              key={parte}
              accessibilityRole="button"
              accessibilityLabel={`${ROTULO_PARTE[parte]}. ${resumoParte(m, parte, dados)}`}
              onPress={() => abrir(parte)}
              style={{
                marginTop: i ? -14 : 0,
                opacity: apaga ? 0.35 : 1,
                transform: sobe ? [{ translateY: -22 }] : [],
                zIndex: sobe ? 2 : 1,
              }}
            >
              <View
                style={{
                  alignSelf: 'flex-start',
                  marginLeft: RECUO[i],
                  minHeight: 40,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: t.spacing[2],
                  paddingHorizontal: t.spacing[4],
                  backgroundColor: fundo[i],
                  borderWidth: t.border.strong,
                  borderBottomWidth: 0,
                  borderColor: c.ink,
                }}
              >
                <PixelIcon name={parte} size={16} color={c.ink} />
                <Text variant="barTitle" style={{ fontSize: Math.round(14 * t.fontScale) }}>
                  {ROTULO_PARTE[parte]}
                </Text>
              </View>
              <View
                style={{
                  minHeight: 96,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  padding: t.layout.cardPad,
                  marginRight: t.layout.sombraOff,
                  backgroundColor: fundo[i],
                  borderWidth: t.border.strong,
                  borderColor: c.ink,
                  boxShadow: sobe ? t.shadows.hard : t.shadows.hardSm,
                }}
              >
                <Text variant="monoStrong" tone="inkSoft">
                  {resumoParte(m, parte, dados)}
                </Text>
                <Text variant="monoStrong" style={{ fontSize: Math.round(18 * t.fontScale) }}>
                  →
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
