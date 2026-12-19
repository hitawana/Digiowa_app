import { router } from 'expo-router';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Screen, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { catalogo } from '@/data/repositorio';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

/** Perfil (só leitura): nome e matrícula vêm da lista do professor. */
export function Perfil() {
  const t = useTheme();
  const c = t.colors;
  const { sessao, nomeAluno, dados, sair } = useEstadoApp();
  if (!sessao) return null;
  const nome = nomeAluno ?? sessao.mat;
  const feitos = catalogo().filter((m) => dados.progresso[m.id]?.fim).length;
  const ficha: [string, string][] = [
    ['Matrícula', sessao.mat],
    ['Turma', sessao.turma],
    ['Módulos concluídos', `${feitos} de ${catalogo().length}`],
    ['Pendências', String(dados.pendencias.length)],
  ];

  const fazerSair = () => {
    sair();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/acesso');
    AccessibilityInfo.announceForAccessibility('Você saiu. Suas pendências continuam no aparelho.');
  };

  return (
    <Screen chrome={<ChromeTela rota="perfil" />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[4] }}>
        <View importantForAccessibility="no" style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center', backgroundColor: c.keyword }}>
          <Text variant="titleXl" style={{ color: c.onKeyword }}>
            {nome.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header">
            {nome}
          </Text>
          <Text variant="mono">{`${sessao.mat} · ${sessao.turma}`}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderWidth: t.border.strong, borderColor: c.ink }}>
        {ficha.map(([rot, val], i) => (
          <View
            key={rot}
            accessible
            accessibilityLabel={`${rot}: ${val}`}
            style={{
              width: '50%',
              padding: t.spacing[3],
              borderBottomWidth: i < 2 ? t.border.hairline : 0,
              borderRightWidth: i % 2 === 0 ? t.border.hairline : 0,
              borderColor: c.ink,
            }}
          >
            <Text variant="mono" tone="inkSoft">
              {rot}
            </Text>
            <Text variant="bodyStrong">{val}</Text>
          </View>
        ))}
      </View>
      <Text variant="small">Nome e matrícula vêm da lista do professor.</Text>
      <Button title="Sair desta conta" full onPress={fazerSair} />
    </Screen>
  );
}
