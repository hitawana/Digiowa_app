import type { ModuloNoAparelho as Modulo } from '@digiowa/contract';
import { router } from 'expo-router';
import { AccessibilityInfo, Pressable, View } from 'react-native';

import { Meta, Text } from '@/components';
import { partes, statusCard, tiposTexto, type ParteId } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

/**
 * Abrir módulo (abrirModulo do protótipo): 1 parte → direto nela; 2 ou 3 → tela de pastas.
 * Enquanto o pacote baixa, só avisa o leitor de tela.
 */
export function useAbrirModulo() {
  const { baixas, atualizarDados } = useEstadoApp();
  return (m: Modulo, parte?: ParteId) => {
    const pct = baixas[m.id] ?? 100;
    if (pct < 100) {
      AccessibilityInfo.announceForAccessibility(`${m.titulo} ainda está baixando: ${pct}%.`);
      return;
    }
    atualizarDados((d) => (d.progresso[m.id] ? d : { ...d, progresso: { ...d.progresso, [m.id]: { unidade: 0, respostas: {}, fim: false } } }));
    const ps = partes(m);
    if (!parte && ps.length > 1) router.push({ pathname: '/pastas', params: { id: m.id } });
    else router.push({ pathname: '/modulo', params: { id: m.id, aba: parte ?? ps[0] } });
  };
}

/** Linha do histórico (.historico li): número · título, tipos e status; seta à direita. */
export function LinhaModulo({ m }: { m: Modulo }) {
  const t = useTheme();
  const { dados, baixas, falhas, rede } = useEstadoApp();
  const abrir = useAbrirModulo();
  const pct = baixas[m.id] ?? 100;
  const st = statusCard(m, dados, pct, rede, falhas[m.id]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: pct < 100 }}
      accessibilityLabel={`${m.numero} · ${m.titulo}. ${tiposTexto(m).join(', ')}. ${st.rotulo}`}
      onPress={() => abrir(m)}
      style={({ pressed }) => ({
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.spacing[3],
        paddingVertical: t.spacing[3],
        paddingHorizontal: t.spacing[1],
        borderBottomWidth: t.border.hairline,
        borderBottomColor: t.colors.ink,
        backgroundColor: pressed ? t.colors.surfaceSunken : 'transparent',
      })}
    >
      <View style={{ flex: 1, gap: t.spacing[1] }}>
        <Text variant="bodyStrong">{`${m.numero} · ${m.titulo}`}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: t.spacing[3] }}>
          <Meta items={tiposTexto(m)} />
          <Text variant="monoStrong">{st.rotulo}</Text>
        </View>
      </View>
      <Text variant="monoStrong" importantForAccessibility="no">
        →
      </Text>
    </Pressable>
  );
}

/** Lista com fio forte em cima (.historico). */
export function ListaModulos({ mods }: { mods: Modulo[] }) {
  const t = useTheme();
  return (
    <View style={{ borderTopWidth: t.border.strong, borderTopColor: t.colors.ink }}>
      {mods.map((m) => (
        <LinhaModulo key={m.id} m={m} />
      ))}
    </View>
  );
}
