import type { EstadoNaLiberacao } from '@digiowa/contract';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Card, CardBody, CardHeader, CardTitle, Meta, Screen, Segmented, StateBlock, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { ROTULO_ESTADO, useDadosProf, useProfessor, type AlunoNaLiberacao, type LiberacaoTurma } from '@/data/professor';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';
import { AvisoRede, EstadoProf, LinhaLista, useTurmaAtual } from './comum';
import { MenuProfessor } from './menu';

type Filtro = 'todos' | EstadoNaLiberacao;
const ORDEM: EstadoNaLiberacao[] = ['enviado', 'baixado', 'recebido', 'deslogado', 'nunca_acessou'];

/**
 * P2 · Painel da turma: módulo liberado com as contagens Enviado / Baixado / Recebido
 * (e quem está deslogado ou nunca acessou), filtro por estado, lista de alunos e reenvio.
 */
export function PainelTurma() {
  const t = useTheme();
  const { rede } = useEstadoApp();
  const { api } = useProfessor();
  const [menu, setMenu] = useState(false);
  const turmas = useTurmaAtual();
  const turma = turmas.turma;
  const libs = useDadosProf<LiberacaoTurma[]>(turma ? `/turmas/${turma.id}/liberacoes` : null);
  const [libId, setLibId] = useState<number | null>(null);
  const lib = libs.dados?.find((l) => l.id === libId) ?? libs.dados?.[0] ?? null;
  const alunos = useDadosProf<AlunoNaLiberacao[]>(lib ? `/liberacoes/${lib.id}/alunos` : null);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [reenviando, setReenviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const offline = rede === 'offline';

  useEffect(() => setFiltro('todos'), [lib?.id]);

  // A tela fica montada embaixo de Módulos: ao voltar (por exemplo, depois de liberar), busca de novo.
  const { recarregar: recLibs } = libs;
  const { recarregar: recAlunos } = alunos;
  useFocusEffect(
    useCallback(() => {
      recLibs();
      recAlunos();
    }, [recLibs, recAlunos]),
  );

  const reenviar = async () => {
    if (!lib || reenviando) return;
    setReenviando(true);
    try {
      const r = await api<{ push_enviados: number }>('POST', `/liberacoes/${lib.id}/reenviar`);
      const msg = `Reenviado. ${r.push_enviados} aviso(s) enviado(s); os aparelhos também buscam ao conectar.`;
      setAviso(msg);
      AccessibilityInfo.announceForAccessibility(msg);
      libs.recarregar();
      alunos.recarregar();
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setReenviando(false);
    }
  };

  const lista = (alunos.dados ?? []).filter((a) => filtro === 'todos' || a.estado === filtro);
  const c = lib?.contagens;

  return (
    <Screen chrome={<ChromeTela rota="prof-turma" onMenu={() => setMenu(true)} />}>
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="title" accessibilityRole="header">
          Turma
        </Text>
        {turma ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.spacing[3] }}>
            <Meta items={[turma.codigo, `${turma.alunos} alunos`]} variant="monoStrong" />
            <Button title="Trocar" variant="secondary" onPress={() => router.push('/professor/turmas')} accessibilityLabel={`Trocar de turma. Atual: ${turma.codigo}`} />
          </View>
        ) : null}
      </View>

      <AvisoRede acao="Atualizar e reenviar" atualizadoEm={libs.atualizadoEm} visivel={offline || !!libs.erro} />

      {!turma && !turmas.carregando ? (
        <StateBlock variant="error" head="Sem turma" text="Nenhuma turma vinculada a você. O vínculo é feito pelo Administrativo." />
      ) : !libs.dados?.length ? (
        <StateBlock head="Nada liberado" text={libs.carregando ? 'Carregando…' : `Nenhum módulo liberado para ${turma?.codigo ?? 'a turma'}. Libere em Módulos.`} />
      ) : (
        <>
          {libs.dados.length > 1 && (
            <Segmented
              accessibilityLabel="Módulo liberado"
              columns={Math.min(libs.dados.length, 2)}
              options={libs.dados.map((l) => ({ value: String(l.id), label: `${l.titulo.slice(0, 22)} v${l.versao}` }))}
              value={String(lib!.id)}
              onChange={(v) => setLibId(Number(v))}
            />
          )}
          {lib && c && (
            <Card trilho>
              <CardHeader>
                <Meta items={[`Liberado ${new Date(lib.criado_em).toLocaleDateString('pt-BR')}`, `v${lib.versao}`]} />
              </CardHeader>
              <CardBody>
                <CardTitle>{lib.titulo}</CardTitle>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderWidth: t.border.strong, borderColor: t.colors.ink }}>
                  {ORDEM.map((e) => (
                    <View key={e} accessible accessibilityLabel={`${ROTULO_ESTADO[e]}: ${c[e]}`} style={{ width: '50%', padding: t.spacing[3], borderWidth: t.border.hairline / 2, borderColor: t.colors.ink }}>
                      <Text variant="label">{ROTULO_ESTADO[e]}</Text>
                      <Text variant="title">{String(c[e])}</Text>
                    </View>
                  ))}
                </View>
                <Button
                  title={c.enviado ? `Reenviar para quem falta (${c.enviado})` : 'Ninguém faltando'}
                  full
                  onPress={reenviar}
                  loading={reenviando}
                  disabled={offline || !c.enviado}
                  accessibilityHint="Avisa de novo os aparelhos com acesso ativo que ainda não baixaram"
                />
                {aviso ? (
                  <Text variant="small" accessibilityLiveRegion="polite">
                    {aviso}
                  </Text>
                ) : null}
                <Text variant="small" tone="inkSoft">
                  {`Deslogado e Nunca acessou não recebem o módulo até entrar no app.${libs.atualizadoEm ? ` Atualizado ${libs.atualizadoEm}.` : ''}`}
                </Text>
              </CardBody>
            </Card>
          )}

          <View style={{ gap: t.spacing[3] }}>
            <Text variant="label" accessibilityRole="header">
              Alunos
            </Text>
            <Segmented
              accessibilityLabel="Filtrar alunos por estado"
              columns={3}
              options={[{ value: 'todos' as Filtro, label: `Todos ${alunos.dados?.length ?? 0}` }, ...ORDEM.map((e) => ({ value: e as Filtro, label: `${ROTULO_ESTADO[e]} ${c?.[e] ?? 0}` }))]}
              value={filtro}
              onChange={setFiltro}
            />
            {lista.length ? (
              <View>
                {lista.map((a) => (
                  <LinhaLista
                    key={a.matricula}
                    titulo={`${a.matricula} · ${a.nome}`}
                    accessibilityLabel={`${a.matricula}, ${a.nome}, ${ROTULO_ESTADO[a.estado]}${a.nota ? `, nota ${a.nota.acertos} de ${a.nota.total}` : ''}`}
                    onPress={() => router.push({ pathname: '/professor/aluno', params: { turma: String(turma!.id), matricula: a.matricula } })}
                    sub={
                      <View style={{ flexDirection: 'row', gap: t.spacing[3], alignItems: 'center' }}>
                        <EstadoProf estado={a.estado} />
                        {a.nota ? <Text variant="mono">{`Nota ${a.nota.acertos}/${a.nota.total}${a.nota.pendentes ? ' · foto a avaliar' : ''}`}</Text> : null}
                      </View>
                    }
                  />
                ))}
              </View>
            ) : (
              <StateBlock head="Vazio" text={alunos.carregando ? 'Carregando…' : 'Nenhum aluno neste estado.'} />
            )}
          </View>
        </>
      )}
      <MenuProfessor aberto={menu} onFechar={() => setMenu(false)} turma={turma?.codigo ?? null} turmaId={turma?.id ?? null} />
    </Screen>
  );
}
