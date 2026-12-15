import { router } from 'expo-router';
import { AccessibilityInfo, View } from 'react-native';

import { Meta, Screen, StateBlock, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { useProfessor } from '@/data/professor';
import { useTheme } from '@/theme';

import { ChromeTela, voltar } from '../chrome';
import { AvisoRede, LinhaLista, useTurmaAtual } from './comum';

/** Trocar de turma: só as turmas vinculadas pelo Administrativo (N para N). */
export function TrocarTurma() {
  const t = useTheme();
  const { rede } = useEstadoApp();
  const { escolherTurma } = useProfessor();
  const { lista, turma, carregando, erro, atualizadoEm } = useTurmaAtual();

  const escolher = (id: number, codigo: string) => {
    escolherTurma(id);
    AccessibilityInfo.announceForAccessibility(`Turma ${codigo}.`);
    if (router.canGoBack()) voltar();
    else router.replace('/professor/turma');
  };

  return (
    <Screen chrome={<ChromeTela rota="prof-turmas" />}>
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="title" accessibilityRole="header">
          Turmas
        </Text>
        <Text variant="small">Turmas vinculadas a você pelo Administrativo.</Text>
      </View>
      <AvisoRede acao="Atualizar a lista" atualizadoEm={atualizadoEm} visivel={rede === 'offline' || !!erro} />
      {lista.length ? (
        <View>
          {lista.map((tu) => (
            <LinhaLista
              key={tu.id}
              atual={tu.id === turma?.id}
              titulo={`${tu.codigo}${tu.id === turma?.id ? ' · atual' : ''}`}
              accessibilityLabel={`${tu.codigo}, ${tu.alunos} alunos${tu.id === turma?.id ? ', turma atual' : ''}`}
              onPress={() => escolher(tu.id, tu.codigo)}
              sub={<Meta items={[`${tu.alunos} alunos`, `prefixo ${tu.prefixo}`]} />}
            />
          ))}
        </View>
      ) : (
        <StateBlock head="Sem turma" text={carregando ? 'Carregando…' : 'Nenhuma turma vinculada a você.'} />
      )}
    </Screen>
  );
}
