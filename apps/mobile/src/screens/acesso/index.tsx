import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Progress, RoundButton, Screen, StateBlock, Text, TextField } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { MODULOS } from '@/data/fixtures/modulos';
import type { Turma } from '@/data/fixtures/turmas';
import { conferirMatricula, mascararMatricula } from '@/data/matricula';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

/** Pacotes recebidos no 1º acesso da turma (no protótipo, um por módulo). */
const TOTAL = MODULOS.length;

type Falha = { head: string; text: string } | null;

/**
 * Acesso único TURMA-CHAMADA (ex.: JDI-33), sem cadastro. O 1º acesso da turma
 * baixa os módulos e precisa de internet; depois disso, entra offline.
 */
export function Acesso() {
  const t = useTheme();
  const { rede, turmaLocal, receberTurma, entrar } = useEstadoApp();
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [falha, setFalha] = useState<Falha>(null);
  const [baixando, setBaixando] = useState<{ turma: Turma; recebidos: number } | null>(null);
  const redeAtual = useRef(rede);
  redeAtual.current = rede;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const concluir = (turma: Turma, mat: string, numero: number) => {
    const nome = entrar(turma, mat, numero);
    router.replace('/inicio');
    AccessibilityInfo.announceForAccessibility(`Entrou como ${nome}, ${mat}.`);
  };

  const baixarTurma = (turma: Turma, pronto: () => void) => {
    let n = 0;
    setFalha(null);
    setBaixando({ turma, recebidos: 0 });
    const passo = t.reduceMotion ? 120 : redeAtual.current === 'instavel' ? 650 : 380;
    timer.current = setInterval(() => {
      if (redeAtual.current === 'offline') {
        clearInterval(timer.current!);
        setBaixando(null);
        setFalha({ head: 'Conexão caiu', text: `${n} de ${TOTAL} recebidos. Tente de novo com internet.` });
        return;
      }
      n += 1;
      setBaixando({ turma, recebidos: n });
      if (n >= TOTAL) {
        clearInterval(timer.current!);
        receberTurma(turma);
        pronto();
      }
    }, passo);
  };

  const enviar = () => {
    if (baixando) return;
    const r = conferirMatricula(valor);
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    setErro(undefined);
    if (turmaLocal?.prefixo === r.turma.prefixo) return concluir(r.turma, r.matricula, r.numero);
    if (rede === 'offline') {
      setFalha({ head: 'Sem conexão', text: 'O 1º acesso da turma precisa de internet.' });
      return;
    }
    baixarTurma(r.turma, () => concluir(r.turma, r.matricula, r.numero));
  };

  return (
    <Screen chrome={<ChromeTela rota="acesso" />} centered keyboardShouldPersistTaps="handled">
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="mono" tone="inkSoft" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
          Acesso da turma
        </Text>
        <Text variant="title" accessibilityRole="header">
          Sua matrícula
        </Text>
      </View>
      <TextField
        label="Turma e nº da chamada"
        help="Igual à lista do professor."
        error={erro}
        value={valor}
        onChangeText={(v) => setValor(mascararMatricula(v))}
        placeholder="JDI-33"
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="go"
        onSubmitEditing={enviar}
      />
      {baixando && (
        <View style={{ gap: t.spacing[2] }} accessibilityLiveRegion="polite">
          <Text variant="mono">{`Recebendo módulos da ${baixando.turma.codigo}`}</Text>
          <Progress total={TOTAL} done={baixando.recebidos} label={`${baixando.recebidos}/${TOTAL}`} />
        </View>
      )}
      {falha && <StateBlock variant="error" head={falha.head} text={falha.text} />}
      <RoundButton title="Entrar" onPress={enviar} disabled={!!baixando} />
      <Button title="Sou professor" variant="link" onPress={() => router.push('/professor/entrar')} accessibilityHint="Abre o acesso com e-mail e senha" />
    </Screen>
  );
}
