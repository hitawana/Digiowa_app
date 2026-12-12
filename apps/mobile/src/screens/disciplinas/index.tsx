import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Meta, Screen, Text } from '@/components';
import { disciplinasComModulos, pendenciasDoModulo } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

/** Disciplinas (menu): cada uma abre só os seus módulos. */
export function Disciplinas() {
  const t = useTheme();
  const c = t.colors;
  const { dados } = useEstadoApp();

  return (
    <Screen chrome={<ChromeTela rota="disciplinas" />}>
      <Text variant="title" accessibilityRole="header">
        Disciplinas
      </Text>
      <View style={{ gap: t.layout.ritmoBloco }}>
        {disciplinasComModulos().map(({ disc, mods }) => {
          const feitos = mods.filter((m) => dados.progresso[m.id]?.fim).length;
          const pend = mods.reduce((a, m) => a + pendenciasDoModulo(dados, m.id), 0);
          const info = [`${mods.length} módulos`, `${feitos} concluídos`, ...(pend ? [`${pend} pendente${pend > 1 ? 's' : ''}`] : [])];
          return (
            <Pressable
              key={disc.id}
              accessibilityRole="button"
              accessibilityLabel={`${disc.nome}. ${info.join(', ')}`}
              onPress={() => router.push({ pathname: '/disciplina', params: { id: disc.id } })}
              style={({ pressed }) => ({
                minHeight: 96,
                flexDirection: 'row',
                alignItems: 'center',
                gap: t.layout.cardPad,
                padding: t.layout.cardPad,
                marginRight: t.layout.sombraOff,
                marginBottom: t.layout.sombraOff,
                borderWidth: t.border.strong,
                borderColor: c.ink,
                backgroundColor: pressed ? c.surfaceSunken : c.surface,
                boxShadow: t.shadows.hardSm,
              })}
            >
              <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center', backgroundColor: c.inverse }}>
                <Text variant="monoStrong" tone="onInverse">
                  {disc.sigla}
                </Text>
              </View>
              <View style={{ flex: 1, gap: t.layout.ritmoItem }}>
                <Text variant="title">{disc.nome}</Text>
                <Meta items={info} />
              </View>
              <Text variant="monoStrong">→</Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
