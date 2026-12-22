import { corrigirNoAparelho, ehModuloDoAluno, type CorrecaoNoAparelho } from '@digiowa/contract';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Label, Screen, Status, Text } from '@/components';
import { moduloPorId, progresso } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { sha256 } from '@/data/servidor';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';
import { FOTO_AGUARDANDO } from '../modulo/foto-questao';

const LETRAS = 'ABCD';

/**
 * Resultado (D5): nota dos itens corrigíveis, aviso de envio e gabarito com explicação.
 * Desde a 7.8 o pacote do aluno traz o gabarito em hash: a correção local confere o hash
 * (assíncrono) e a nota oficial continua sendo a do servidor.
 */
export function Resultado() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { dados } = useEstadoApp();
  const m = id ? moduloPorId(id) : undefined;
  const r = m ? progresso(dados, m.id).respostas : {};
  const chave = m ? `${m.id}|${m.versao}|${JSON.stringify(r)}` : '';
  const [correcoes, setCorrecoes] = useState<{ chave: string; itens: Record<string, CorrecaoNoAparelho> } | null>(null);
  useEffect(() => {
    if (!m) return;
    let vivo = true;
    const sal = ehModuloDoAluno(m) ? m.sal : undefined;
    void Promise.all(
      m.questoes.map(async (q) => [q.id, q.tipo === 'foto' ? { ok: false, gabarito: null } : await corrigirNoAparelho(q, r[q.id], sal, sha256)] as const),
    ).then((lista) => vivo && setCorrecoes({ chave, itens: Object.fromEntries(lista) }));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `chave` resume módulo, versão e respostas
  }, [chave]);
  if (!m) {
    return (
      <Screen chrome={<ChromeTela rota="resultado" />}>
        <Text variant="body">Módulo não encontrado.</Text>
      </Screen>
    );
  }
  if (correcoes?.chave !== chave) {
    return (
      <Screen chrome={<ChromeTela rota="resultado" />}>
        <Text variant="body">Corrigindo…</Text>
      </Screen>
    );
  }
  const itens = m.questoes.map((q) => {
    const v = r[q.id];
    const c = correcoes.itens[q.id];
    if (q.tipo === 'multipla') {
      const g = c.gabarito;
      return { q, ok: c.ok, sua: typeof v === 'number' ? `${LETRAS[v]}) ${q.opcoes[v]}` : '—', gab: g === null ? 'Veja a explicação abaixo.' : `${LETRAS[g]}) ${q.opcoes[g]}` };
    }
    if (q.tipo === 'foto') {
      // A nota da foto vem do professor depois do envio (L3).
      const enviada = typeof v === 'string' && v !== '';
      return { q, ok: false, foto: enviada, sua: enviada ? 'Foto tirada' : '—', gab: `O professor confere: ${q.criterio}` };
    }
    // Pacote do aluno: só o hash das respostas aceitas; o texto do gabarito fica com o professor.
    const gab = 'gabaritoTexto' in q ? q.gabaritoTexto : c.ok ? String(v) : 'Veja a explicação abaixo.';
    return { q, ok: c.ok, sua: v ? String(v) : '—', gab };
  });
  const nota = itens.filter((x) => x.ok).length;
  const fotos = itens.filter((x) => 'foto' in x && x.foto).length;
  const pend = dados.pendencias.length;

  return (
    <Screen chrome={<ChromeTela rota="resultado" />}>
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="mono">Nota</Text>
        <Text variant="titleXl" accessibilityRole="header">{`${nota} de ${itens.length}`}</Text>
        {fotos ? <Text variant="small">{`${fotos === 1 ? '1 foto' : `${fotos} fotos`}: ${FOTO_AGUARDANDO.toLowerCase()}. A nota pode subir depois da avaliação.`}</Text> : null}
        <Text variant="small">{pend ? 'Ainda não enviado.' : 'Tudo enviado.'}</Text>
      </View>
      <View style={{ gap: t.spacing[3] }}>
        <Button title={pend ? `Enviar respostas (${pend})` : 'Ver envios'} variant="primary" full onPress={() => router.push('/pendencias')} />
        {m.laboratorio && (
          <Button title="Abrir Laboratório" full onPress={() => router.replace({ pathname: '/modulo', params: { id: m.id, aba: 'lab' } })} />
        )}
      </View>
      <View style={{ gap: t.spacing[3] }}>
        <Label>Gabarito</Label>
        {itens.map(({ q, ok, sua, gab, ...x }, n) => (
          <View key={q.id} style={{ gap: t.spacing[2], padding: t.spacing[4], borderWidth: t.border.strong, borderColor: t.colors.ink, backgroundColor: t.colors.surface }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="monoStrong" tone="inkSoft">{`${n + 1}/${itens.length}`}</Text>
              {'foto' in x && x.foto ? <Status kind="enviado">{FOTO_AGUARDANDO}</Status> : <Status kind={ok ? 'concluido' : 'errada'}>{ok ? 'Certa' : 'Errada'}</Status>}
            </View>
            <Text variant="body">
              <Text variant="bodyStrong">Sua: </Text>
              {sua}
            </Text>
            <Text variant="body">
              <Text variant="bodyStrong">Gabarito: </Text>
              {gab}
            </Text>
            <View style={{ borderLeftWidth: t.border.rule, borderLeftColor: t.colors.accent, paddingLeft: t.spacing[3] }}>
              <Text variant="small">{q.explicacao}</Text>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}
