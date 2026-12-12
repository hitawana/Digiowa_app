import { respostaAceita } from '@digiowa/contract';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button, Label, Screen, Status, Text } from '@/components';
import { moduloPorId, progresso } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

const LETRAS = 'ABCD';

/** Resultado (D5): nota dos itens corrigíveis, aviso de envio e gabarito com explicação. */
export function Resultado() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { dados } = useEstadoApp();
  const m = id ? moduloPorId(id) : undefined;
  if (!m) {
    return (
      <Screen chrome={<ChromeTela rota="resultado" />}>
        <Text variant="body">Módulo não encontrado.</Text>
      </Screen>
    );
  }
  const r = progresso(dados, m.id).respostas;
  const itens = m.questoes.map((q) => {
    const v = r[q.id];
    if (q.tipo === 'multipla') {
      return { q, ok: v === q.gabarito, sua: typeof v === 'number' ? `${LETRAS[v]}) ${q.opcoes[v]}` : '—', gab: `${LETRAS[q.gabarito]}) ${q.opcoes[q.gabarito]}` };
    }
    return { q, ok: typeof v === 'string' && respostaAceita(q, v), sua: v ? String(v) : '—', gab: q.gabaritoTexto };
  });
  const nota = itens.filter((x) => x.ok).length;
  const pend = dados.pendencias.length;

  return (
    <Screen chrome={<ChromeTela rota="resultado" />}>
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="mono">Nota</Text>
        <Text variant="titleXl" accessibilityRole="header">{`${nota} de ${itens.length}`}</Text>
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
        {itens.map(({ q, ok, sua, gab }, n) => (
          <View key={q.id} style={{ gap: t.spacing[2], padding: t.spacing[4], borderWidth: t.border.strong, borderColor: t.colors.ink, backgroundColor: t.colors.surface }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text variant="monoStrong" tone="inkSoft">{`${n + 1}/${itens.length}`}</Text>
              <Status kind={ok ? 'concluido' : 'errada'}>{ok ? 'Certa' : 'Errada'}</Status>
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
