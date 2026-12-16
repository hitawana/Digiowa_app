import type { Avaliacao, ItemCorrecao } from '@digiowa/contract';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Card, CardBody, CardTitle, Meta, Screen, StateBlock, Status, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { ROTULO_ACESSO, useDadosProf, useProfessor, type FichaAluno } from '@/data/professor';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';
import { AvisoRede, EstadoProf } from './comum';

const ITEM: Record<ItemCorrecao, string> = { certa: 'Certa', errada: 'Errada', pendente: 'Submetido', sem_resposta: 'Sem resposta' };

/**
 * P3 · Aluno na turma: acesso, estado e nota de cada módulo (nota calculada no servidor).
 * Questão de foto chega como "Submetido" e o professor marca Certa ou Errada.
 */
export function AlunoNaTurma() {
  const t = useTheme();
  const { rede } = useEstadoApp();
  const { api } = useProfessor();
  const { turma, matricula } = useLocalSearchParams<{ turma: string; matricula: string }>();
  const ficha = useDadosProf<FichaAluno>(turma && matricula ? `/turmas/${turma}/alunos/${encodeURIComponent(matricula)}` : null);
  const [salvando, setSalvando] = useState<string | null>(null);
  const offline = rede === 'offline';
  const f = ficha.dados;

  const avaliar = async (idEnvio: string, questao: string, resultado: Avaliacao) => {
    setSalvando(`${idEnvio}|${questao}`);
    try {
      await api('PUT', `/respostas/${encodeURIComponent(idEnvio)}/avaliacoes/${encodeURIComponent(questao)}`, { resultado });
      AccessibilityInfo.announceForAccessibility(`Foto marcada como ${resultado}.`);
      ficha.recarregar();
    } catch (e) {
      AccessibilityInfo.announceForAccessibility((e as Error).message);
    } finally {
      setSalvando(null);
    }
  };

  if (!f) {
    return (
      <Screen chrome={<ChromeTela rota="prof-aluno" />}>
        <StateBlock head="Aluno" text={ficha.carregando ? 'Carregando…' : (ficha.erro ?? 'Sem dados.')} variant={ficha.erro ? 'error' : 'default'} />
      </Screen>
    );
  }

  return (
    <Screen chrome={<ChromeTela rota="prof-aluno" />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[4] }}>
        <View importantForAccessibility="no" style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.keyword }}>
          <Text variant="title" style={{ color: t.colors.onKeyword }}>
            {f.aluno.nome.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" accessibilityRole="header">
            {f.aluno.nome}
          </Text>
          <Meta items={[f.aluno.matricula, ROTULO_ACESSO[f.aluno.acesso]]} />
        </View>
      </View>
      <AvisoRede acao="Marcar a foto" atualizadoEm={ficha.atualizadoEm} visivel={offline || !!ficha.erro} />

      <Text variant="label" accessibilityRole="header">
        Módulos liberados
      </Text>
      {f.modulos.length ? (
        f.modulos.map((m) => {
          const resp = f.respostas.filter((r) => r.modulo_id === m.modulo_id && r.versao === m.versao && r.tipo === 'questao').at(-1);
          return (
            <Card key={m.liberacao_id}>
              <CardBody>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing[2], flexWrap: 'wrap' }}>
                  <Text variant="mono">{`v${m.versao}`}</Text>
                  {m.estado ? <EstadoProf estado={m.estado} /> : null}
                </View>
                <CardTitle>{m.titulo}</CardTitle>
                {m.nota ? (
                  <Text variant="bodyStrong">{`Nota: ${m.nota.acertos} de ${m.nota.total}${m.nota.pendentes ? ` (${m.nota.pendentes} foto aguardando sua avaliação)` : ''}`}</Text>
                ) : (
                  <Text variant="small">Respostas ainda não chegaram.</Text>
                )}
                {resp?.correcao
                  ? Object.entries(resp.correcao.itens).map(([q, item], i) => {
                      const ehFoto = item === 'pendente' || resp.avaliacoes[q] !== undefined;
                      const ocupado = salvando === `${resp.id_envio}|${q}`;
                      return (
                        <View key={q} style={{ gap: t.spacing[2], paddingTop: t.spacing[2], borderTopWidth: t.border.hairline, borderTopColor: t.colors.ink }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <Text variant="bodyStrong">{`${i + 1}/${resp.correcao!.total}${ehFoto ? ' (foto)' : ''}`}</Text>
                            <Status kind={item === 'certa' ? 'concluido' : item === 'errada' ? 'errada' : 'baixado'}>{ITEM[item]}</Status>
                          </View>
                          {ehFoto && (
                            <>
                              {typeof resp.respostas[q] === 'string' && String(resp.respostas[q]).startsWith('data:image/') ? (
                                <View style={{ borderWidth: t.border.strong, borderColor: t.colors.ink, backgroundColor: t.colors.surface }}>
                                  <Image
                                    source={{ uri: String(resp.respostas[q]) }}
                                    accessible
                                    accessibilityRole="image"
                                    accessibilityLabel={`Foto de ${f.aluno.nome} na questão ${i + 1}`}
                                    contentFit="contain"
                                    style={{ width: '100%', aspectRatio: 4 / 3 }}
                                  />
                                </View>
                              ) : (
                                <Text variant="small">Foto ainda não chegou.</Text>
                              )}
                              <View style={{ flexDirection: 'row', gap: t.spacing[3], flexWrap: 'wrap' }}>
                                <Button title="Marcar errada" variant="secondary" disabled={offline || ocupado} onPress={() => avaliar(resp.id_envio, q, 'errada')} />
                                <Button title="Marcar certa" disabled={offline || ocupado} onPress={() => avaliar(resp.id_envio, q, 'certa')} />
                              </View>
                            </>
                          )}
                        </View>
                      );
                    })
                  : null}
              </CardBody>
            </Card>
          );
        })
      ) : (
        <StateBlock head="Nada liberado" text="Nenhum módulo liberado para a turma." />
      )}
    </Screen>
  );
}
