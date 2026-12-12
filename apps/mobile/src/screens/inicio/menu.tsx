import { router, type Href } from 'expo-router';
import { AccessibilityInfo, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';

import { Button, IconButton, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { MODULO_1_1 } from '@/data/fixtures/modulos';
import { useTheme } from '@/theme';

import { useAbrirModulo } from '../modulo-comum';

/** Miniatura da bancada (MINI_LAB do protótipo), em pixels. Cores da ilustração, não do tema. */
function MiniLab() {
  const r = (x: number, y: number, w: number, h: number, fill: string) => <Rect key={`${x}${y}${w}${fill}`} x={x} y={y} width={w} height={h} fill={fill} />;
  return (
    <Svg width={72} height={36} viewBox="0 0 60 30" style={{ borderWidth: 1 }}>
      {[
        r(0, 0, 60, 30, '#efece2'), r(0, 0, 60, 3, '#b3261e'), r(0, 27, 60, 3, '#2f3134'),
        r(6, 9, 10, 13, '#1a1a1a'), r(6, 9, 10, 3, '#b3261e'),
        r(22, 13, 14, 5, '#d8b98a'), r(25, 13, 2, 5, '#e2b400'), r(29, 13, 2, 5, '#7a3e1d'),
        r(44, 9, 8, 10, '#ff3b30'), r(44, 19, 8, 2, '#0e0e0e'),
        r(16, 15, 6, 1, '#2e6b3f'), r(36, 15, 8, 1, '#2e6b3f'),
      ]}
    </Svg>
  );
}

/**
 * Menu lateral, na ordem do protótipo: nome + Perfil · Disciplinas · Ajustes ·
 * Pendências · Laboratório (último) · ? e Sair.
 */
export function MenuLateral({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const t = useTheme();
  const c = t.colors;
  const { sessao, nomeAluno, dados, sair } = useEstadoApp();
  const abrir = useAbrirModulo();
  if (!sessao) return null;
  const nome = nomeAluno ?? sessao.mat;
  const n = dados.pendencias.length;
  const lab = MODULO_1_1.laboratorio!;

  const ir = (rota: Href) => {
    onFechar();
    router.push(rota);
  };
  const fazerSair = () => {
    onFechar();
    sair();
    router.replace('/acesso');
    AccessibilityInfo.announceForAccessibility('Você saiu. Suas pendências continuam no aparelho.');
  };

  const item = (rotulo: string, rota: Href, direita?: React.ReactNode) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo === 'Pendências' && n ? `Pendências: ${n}` : rotulo}
      onPress={() => ir(rota)}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: t.spacing[4],
        borderBottomWidth: t.border.hairline,
        borderBottomColor: c.ink,
        backgroundColor: pressed ? c.surfaceSunken : 'transparent',
      })}
    >
      <Text variant="barTitle" style={{ fontSize: Math.round(14 * t.fontScale) }}>
        {rotulo}
      </Text>
      {direita ?? <Text variant="monoStrong">→</Text>}
    </Pressable>
  );

  return (
    <Modal transparent visible={aberto} animationType={t.reduceMotion ? 'none' : 'fade'} onRequestClose={onFechar} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <SafeAreaView
          accessibilityViewIsModal
          accessibilityLabel="Menu do aluno"
          style={{ width: '86%', maxWidth: 320, backgroundColor: c.surface, borderRightWidth: t.border.strong, borderRightColor: c.ink }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'stretch', padding: t.spacing[4], borderBottomWidth: t.border.strong, borderBottomColor: c.ink }}>
            <View style={{ width: 64, minHeight: 64, alignItems: 'center', justifyContent: 'center', backgroundColor: c.keyword }} importantForAccessibility="no">
              <Text variant="title" style={{ color: c.onKeyword }}>
                {nome.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1, justifyContent: 'center', marginLeft: t.spacing[3], paddingLeft: t.spacing[3], borderLeftWidth: t.border.strong, borderLeftColor: c.ink }}>
              <Text variant="title" numberOfLines={1}>
                {nome}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Perfil, ${sessao.mat}`} onPress={() => ir('/perfil')} style={{ minHeight: 40, justifyContent: 'center' }}>
                <Text variant="bodyStrong">
                  {'Perfil '}
                  <Text variant="mono" tone="inkSoft">
                    {sessao.mat}
                  </Text>
                </Text>
              </Pressable>
            </View>
            <View style={{ alignSelf: 'center' }}>
              <IconButton icon="fechar" accessibilityLabel="Fechar menu" onPress={onFechar} />
            </View>
          </View>

          <View style={{ flex: 1 }}>
            {item('Disciplinas', '/disciplinas')}
            {item('Ajustes', '/ajustes')}
            {item(
              'Pendências',
              '/pendencias',
              n > 0 ? (
                <View style={{ minWidth: 32, paddingHorizontal: t.spacing[2], backgroundColor: c.ink }}>
                  <Text variant="monoStrong" style={{ color: c.paper, textAlign: 'center' }}>
                    {String(n)}
                  </Text>
                </View>
              ) : undefined,
            )}
            <View style={{ marginTop: 'auto', paddingVertical: t.spacing[3], paddingHorizontal: t.spacing[4], borderTopWidth: t.border.strong, borderTopColor: c.ink }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Laboratório, ${lab.nome}, ${lab.titulo}`}
                onPress={() => {
                  onFechar();
                  abrir(MODULO_1_1, 'lab');
                }}
                style={({ pressed }) => ({
                  minHeight: 72,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: t.spacing[3],
                  paddingVertical: t.spacing[2],
                  paddingHorizontal: t.spacing[3],
                  marginRight: t.layout.sombraOff,
                  borderWidth: t.border.strong,
                  borderColor: c.ink,
                  borderLeftWidth: 6,
                  borderLeftColor: t.highContrast ? c.ink : c.marrom,
                  backgroundColor: pressed ? c.surfaceSunken : c.surface,
                  boxShadow: t.shadows.hardSm,
                })}
              >
                <MiniLab />
                <View style={{ flex: 1 }}>
                  <Text variant="barTitle" style={{ fontSize: Math.round(14 * t.fontScale) }}>
                    Laboratório
                  </Text>
                  <Text variant="mono" tone="inkSoft" numberOfLines={1}>{`${lab.nome} • ${lab.titulo}`}</Text>
                </View>
                <Text variant="monoStrong">→</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: t.spacing[4], borderTopWidth: t.border.strong, borderTopColor: c.ink }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Como funciona"
              onPress={() => ir('/ajuda')}
              style={{ width: t.touchMin, height: t.touchMin, alignItems: 'center', justifyContent: 'center', borderWidth: t.border.strong, borderColor: c.ink, backgroundColor: c.surface }}
            >
              <Text variant="title">?</Text>
            </Pressable>
            <Button title="Sair" onPress={fazerSair} />
          </View>
        </SafeAreaView>
        {/* Fundo: toque fora fecha o menu. */}
        <Pressable accessibilityLabel="Fechar menu" onPress={onFechar} style={{ flex: 1, backgroundColor: c.ink, opacity: 0.55 }} />
      </View>
    </Modal>
  );
}
