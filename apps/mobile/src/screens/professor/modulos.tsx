import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Card, CardActions, CardBody, CardHeader, CardTitle, Dialog, Meta, Screen, StateBlock, Tag, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { useDadosProf, useProfessor, type LiberacaoTurma, type PacotePublicado } from '@/data/professor';
import { temRascunho } from '@/data/rascunhos';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';
import { AvisoRede, useTurmaAtual } from './comum';

/** P4 · Módulos: versões publicadas na API e "Liberar para a turma" com confirmação. */
export function ModulosProfessor() {
  const t = useTheme();
  const { rede } = useEstadoApp();
  const { api } = useProfessor();
  const { turma } = useTurmaAtual();
  const pacotes = useDadosProf<PacotePublicado[]>('/pacotes');
  const libs = useDadosProf<LiberacaoTurma[]>(turma ? `/turmas/${turma.id}/liberacoes` : null);
  const [confirmar, setConfirmar] = useState<PacotePublicado | null>(null);
  const [liberando, setLiberando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const offline = rede === 'offline';
  const [, setTique] = useState(0);

  // Ao voltar do editor: versão nova publicada e rascunho salvo ou apagado.
  const { recarregar: recPacotes } = pacotes;
  const { recarregar: recLibs } = libs;
  useFocusEffect(
    useCallback(() => {
      recPacotes();
      recLibs();
      setTique((n) => n + 1);
    }, [recPacotes, recLibs]),
  );

  // Última versão de cada módulo (a API devolve em ordem de módulo e versão decrescente).
  const ultimas = (pacotes.dados ?? []).filter((p, i, l) => l.findIndex((x) => x.modulo_id === p.modulo_id) === i);
  const liberada = (moduloId: string) => Math.max(0, ...(libs.dados ?? []).filter((l) => l.modulo_id === moduloId).map((l) => l.versao));

  const liberar = async () => {
    if (!confirmar || !turma || liberando) return;
    setLiberando(true);
    setErro(null);
    try {
      await api('POST', '/liberacoes', { turma_id: turma.id, modulo_id: confirmar.modulo_id, versao: confirmar.versao });
      AccessibilityInfo.announceForAccessibility(`Liberado para ${turma.codigo}. Acompanhe no painel da turma.`);
      setConfirmar(null);
      router.dismissTo('/professor/turma');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setLiberando(false);
    }
  };

  return (
    <Screen chrome={<ChromeTela rota="prof-modulos" />}>
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="title" accessibilityRole="header">
          Módulos
        </Text>
        <Text variant="mono">{`Liberar para: ${turma?.codigo ?? '—'}`}</Text>
      </View>
      <AvisoRede acao="Liberar" atualizadoEm={pacotes.atualizadoEm} visivel={offline || !!pacotes.erro} />
      {ultimas.length ? (
        ultimas.map((p) => {
          const v = liberada(p.modulo_id);
          const situ = !v ? 'Não liberado' : v < p.versao ? `Liberado v${v} · v${p.versao} não liberada` : `Liberado v${v}`;
          const rasc = temRascunho(p.modulo_id);
          return (
            <Card key={p.modulo_id}>
              <CardHeader>
                <Meta items={[situ]} />
              </CardHeader>
              <CardBody>
                <CardTitle>{p.titulo}</CardTitle>
                <View style={{ flexDirection: 'row', gap: t.spacing[2] }}>
                  <Tag>{`v${p.versao}`}</Tag>
                  {rasc ? <Tag>Rascunho</Tag> : <Tag variant="area">Publicado</Tag>}
                </View>
                <CardActions>
                  <Button
                    title="Editar"
                    variant="secondary"
                    accessibilityLabel={`Editar ${p.titulo}`}
                    onPress={() => router.push({ pathname: '/professor/editar', params: { modulo: p.modulo_id, versao: String(p.versao) } })}
                  />
                  {v < p.versao && (
                    <Button
                      title="Liberar para a turma"
                      disabled={offline || !turma || rasc}
                      onPress={() => setConfirmar(p)}
                      accessibilityLabel={`Liberar ${p.titulo} versão ${p.versao} para a turma`}
                    />
                  )}
                </CardActions>
                {rasc ? <Text variant="small">Há um rascunho salvo neste aparelho. Envie a nova versão antes de liberar.</Text> : null}
              </CardBody>
            </Card>
          );
        })
      ) : (
        <StateBlock head="Sem módulos" text={pacotes.carregando ? 'Carregando…' : 'Nenhum módulo publicado.'} />
      )}
      <Dialog
        visible={!!confirmar}
        title="Liberar para a turma?"
        text={confirmar && turma ? `${confirmar.titulo} v${confirmar.versao} vai para os ${turma.alunos} alunos da ${turma.codigo}.${erro ? ` ${erro}` : ''}` : undefined}
        onRequestClose={() => setConfirmar(null)}
      >
        <Button title="Cancelar" variant="secondary" onPress={() => setConfirmar(null)} />
        <Button title="Liberar" onPress={liberar} loading={liberando} disabled={offline} />
      </Dialog>
    </Screen>
  );
}
