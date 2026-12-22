import type { ModuloNoAparelho as Modulo } from '@digiowa/contract';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Text, TextField } from '@/components';
import { progresso, respondidas, salvarProgresso } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

import { FotoDaQuestao } from './foto-questao';

const LETRAS = 'ABCD';

/** Questões: tudo é salvo no aparelho a cada resposta e vira pendência de envio (D2). */
export function Questoes({ m }: { m: Modulo }) {
  const t = useTheme();
  const c = t.colors;
  const { dados, atualizarDados } = useEstadoApp();
  const p = progresso(dados, m.id);
  const [salvou, setSalvou] = useState(false);
  const salvoEm = salvou ? `Salvo ${dados.pendencias[0]?.hora ?? ''} · ${dados.pendencias.length} pendente(s)` : '';
  const [textos, setTextos] = useState<Record<string, string>>(() =>
    Object.fromEntries(m.questoes.filter((q) => q.tipo === 'pratica').map((q) => [q.id, String(p.respostas[q.id] ?? '')])),
  );

  const salvar = (qid: string, valor: number | string, fim = false) => {
    atualizarDados((d) => {
      const atual = progresso(d, m.id);
      const novo = { ...atual, respostas: { ...atual.respostas, [qid]: valor }, fim: atual.fim || fim };
      const resumo = novo.fim ? 'Finalizada' : `${respondidas(m, novo)} de ${m.questoes.length} respondidas`;
      return salvarProgresso(d, m, novo, { tipo: 'Questão', resumo });
    });
    setSalvou(true);
  };
  const salvarTextos = (fim = false) => {
    const praticas = Object.entries(textos);
    if (!praticas.length && fim) atualizarDados((d) => salvarProgresso(d, m, { ...progresso(d, m.id), fim: true }, { tipo: 'Questão', resumo: 'Finalizada' }));
    praticas.forEach(([qid, v], k) => salvar(qid, v.trim(), fim && k === praticas.length - 1));
  };

  return (
    <View style={{ gap: t.layout.ritmoBloco }}>
      <Text variant="monoStrong" accessibilityLiveRegion="polite" style={{ color: c.success, minHeight: 24 }}>
        {salvoEm ? `■ ${salvoEm}` : ''}
      </Text>
      {m.questoes.map((q, n) => (
        <View key={q.id} style={{ gap: t.spacing[3], padding: t.spacing[4], borderWidth: t.border.strong, borderColor: c.ink, backgroundColor: c.surface }}>
          <Text variant="monoStrong" tone="inkSoft">{`${n + 1}/${m.questoes.length}`}</Text>
          <Text variant="body">{q.enunciado}</Text>
          {q.tipo === 'multipla' ? (
            <View accessibilityRole="radiogroup" style={{ gap: t.spacing[2] }}>
              {q.opcoes.map((op, k) => {
                const marcada = p.respostas[q.id] === k;
                return (
                  <Pressable
                    key={op}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: marcada }}
                    onPress={() => salvar(q.id, k)}
                    style={{
                      minHeight: t.touchMin,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: t.spacing[3],
                      padding: t.spacing[2],
                      borderWidth: t.border.hairline,
                      borderColor: c.ink,
                      backgroundColor: marcada ? c.accentTint : 'transparent',
                    }}
                  >
                    <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                      {marcada && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent }} />}
                    </View>
                    <Text variant="body" style={{ flex: 1 }}>{`${LETRAS[k]}) ${op}`}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : q.tipo === 'foto' ? (
            <FotoDaQuestao n={n + 1} valor={p.respostas[q.id]} onFoto={(dados) => salvar(q.id, dados)} />
          ) : (
            <TextField
              label="Sua resposta"
              value={textos[q.id]}
              onChangeText={(v) => setTextos((x) => ({ ...x, [q.id]: v }))}
              onEndEditing={(e) => salvar(q.id, e.nativeEvent.text.trim())}
              autoCorrect={false}
            />
          )}
        </View>
      ))}
      <Button
        title="Finalizar e ver nota"
        variant="primary"
        full
        onPress={() => {
          salvarTextos(true);
          router.replace({ pathname: '/resultado', params: { id: m.id } });
        }}
      />
      <Button
        title="Salvar e sair"
        full
        onPress={() => {
          salvarTextos();
          router.dismissTo('/inicio');
        }}
      />
    </View>
  );
}
