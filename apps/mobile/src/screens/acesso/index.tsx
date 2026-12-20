import { formatarTokenTurma, isTokenTurma, lerCodigoPessoal, normalizarTokenTurma } from '@digiowa/contract';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Notice, Progress, RoundButton, Screen, StateBlock, Text, TextField } from '@/components';
import { gravar, ler } from '@/data/armazenamento';
import { useEstadoApp, type AcessoAluno, type TurmaDoAluno } from '@/data/estado-app';
import { MODULOS } from '@/data/fixtures/modulos';
import { conferirTokenTurma, entrarNaApi, ErroEnvio, salAleatorio, sha256 } from '@/data/servidor';
import { conferirVerificador, criarVerificador, type Verificador } from '@/data/verificador';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

/** Pacotes recebidos no 1º acesso da turma (no protótipo, um por módulo). */
const TOTAL = MODULOS.length;
const CHAVE_VERIFICADORES = 'verificadores';

type Falha = { head: string; text: string } | null;
type Passo = 'token' | 'instrucoes' | 'codigo';

/** Máscara do token: só o alfabeto do token, em 2 blocos (ABCD-EFGH). */
export function mascararToken(v: string): string {
  const limpo = normalizarTokenTurma(v).replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return limpo.length > 4 ? formatarTokenTurma(limpo) : limpo;
}

/** Mensagem da recusa da API (429, 401, 404 trazem o texto certo); sem resposta, a de conexão. */
const mensagemDe = (e: unknown) =>
  e instanceof ErroEnvio && e.tipo === 'recusado' ? e.message : 'Sem resposta do servidor. Tente de novo.';

/**
 * Acesso do aluno (Fase 7): 1) token da turma, que o professor passa; 2) instruções;
 * 3) código pessoal: sigla da turma + nº da chamada + data de nascimento (DDMMAAAA).
 * O 1º acesso precisa de internet. Depois, sem internet, o aluno só entra de novo neste aparelho
 * (verificador local), e o app entra na API sozinho quando a rede voltar.
 */
export function Acesso() {
  const t = useTheme();
  const { rede, turmaLocal, receberTurma, entrar, avisoAcesso } = useEstadoApp();
  const [passo, setPasso] = useState<Passo>('token');
  const [token, setToken] = useState('');
  const [codigo, setCodigo] = useState('');
  const [turma, setTurma] = useState<TurmaDoAluno | null>(null);
  const [erro, setErro] = useState<string | undefined>();
  const [falha, setFalha] = useState<Falha>(null);
  const [ocupado, setOcupado] = useState(false);
  const [baixando, setBaixando] = useState<{ turma: TurmaDoAluno; recebidos: number } | null>(null);
  const redeAtual = useRef(rede);
  redeAtual.current = rede;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const verificadores = () => ler<Verificador[]>(CHAVE_VERIFICADORES, []);

  const ir = (p: Passo) => {
    setErro(undefined);
    setFalha(null);
    setPasso(p);
  };

  const concluir = (tu: TurmaDoAluno, mat: string, nome: string, acesso: AcessoAluno) => {
    entrar(tu, mat, nome, acesso);
    router.replace('/inicio');
    AccessibilityInfo.announceForAccessibility(`Entrou como ${nome}, ${mat}.`);
  };

  const baixarTurma = (tu: TurmaDoAluno, pronto: () => void) => {
    let n = 0;
    setFalha(null);
    setBaixando({ turma: tu, recebidos: 0 });
    const passoMs = t.reduceMotion ? 120 : redeAtual.current === 'instavel' ? 650 : 380;
    timer.current = setInterval(() => {
      if (redeAtual.current === 'offline') {
        clearInterval(timer.current!);
        setBaixando(null);
        setFalha({ head: 'Conexão caiu', text: `${n} de ${TOTAL} recebidos. Tente de novo com internet.` });
        return;
      }
      n += 1;
      setBaixando({ turma: tu, recebidos: n });
      if (n >= TOTAL) {
        clearInterval(timer.current!);
        receberTurma(tu);
        pronto();
      }
    }, passoMs);
  };

  // Tela 1: token da turma. Sem internet, só segue quem já entrou neste aparelho.
  const enviarToken = async () => {
    if (ocupado) return;
    const tk = normalizarTokenTurma(token);
    if (!isTokenTurma(tk)) return setErro('O token tem 8 letras e números, como o professor passou. Ex.: ABCD-2345.');
    setErro(undefined);
    setFalha(null);
    if (rede === 'offline') {
      if (!turmaLocal || !verificadores().length)
        return setFalha({ head: 'Sem conexão', text: 'O 1º acesso precisa de internet. Depois, dá para entrar de novo sem internet neste aparelho.' });
      setTurma({ codigo: turmaLocal.codigo, prefixo: turmaLocal.prefixo });
      return ir('instrucoes');
    }
    setOcupado(true);
    try {
      const r = await conferirTokenTurma(tk);
      setTurma(r.turma);
      ir('instrucoes');
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setOcupado(false);
    }
  };

  // Tela 3: código pessoal. Com internet, a API confere; sem, o verificador deste aparelho.
  const enviarCodigo = async () => {
    if (ocupado || baixando || !turma) return;
    const lido = lerCodigoPessoal(codigo, turma.prefixo);
    if (!lido) return setErro(`Use ${turma.prefixo} + nº da chamada + data de nascimento (DDMMAAAA), sem traços.`);
    setErro(undefined);
    setFalha(null);
    const tk = normalizarTokenTurma(token);
    if (rede === 'offline') {
      const v = await conferirVerificador(verificadores(), tk, lido.canonico, sha256);
      if (!v) return setErro('Sem internet, só entra quem já entrou neste aparelho, com o mesmo token e código.');
      return concluir(v.turma, v.matricula, v.nome, { credenciais: { token: tk, codigo: lido.canonico } });
    }
    setOcupado(true);
    try {
      const r = await entrarNaApi(tk, lido.canonico);
      const tu = { codigo: r.turma.codigo, prefixo: r.turma.prefixo };
      // Guarda o verificador para entrar de novo sem internet (troca o anterior do mesmo aluno).
      const v = await criarVerificador({ turma: tu, matricula: r.aluno.matricula, nome: r.aluno.nome }, tk, lido.canonico, sha256, salAleatorio());
      gravar(CHAVE_VERIFICADORES, [...verificadores().filter((x) => x.matricula !== v.matricula || x.turma.codigo !== tu.codigo), v]);
      setCodigo('');
      const fim = () => concluir(tu, r.aluno.matricula, r.aluno.nome, { jwt: r.token });
      if (turmaLocal?.prefixo === tu.prefixo) fim();
      else baixarTurma(tu, fim);
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setOcupado(false);
    }
  };

  const cabecalho = (chapeu: string, titulo: string) => (
    <View style={{ gap: t.spacing[2] }}>
      <Text variant="mono" tone="inkSoft" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
        {chapeu}
      </Text>
      <Text variant="title" accessibilityRole="header">
        {titulo}
      </Text>
    </View>
  );

  const sigla = turma?.prefixo ?? 'SIGLA';

  return (
    <Screen chrome={<ChromeTela rota="acesso" />} centered keyboardShouldPersistTaps="handled">
      {passo === 'token' && (
        <>
          {cabecalho('Acesso · 1 de 3', 'Token da turma')}
          {avisoAcesso && <Notice title="Sessão encerrada">{avisoAcesso}</Notice>}
          <TextField
            label="Token da turma"
            help="O professor passa o token da turma."
            error={erro}
            value={token}
            onChangeText={(v) => setToken(mascararToken(v))}
            placeholder="ABCD-2345"
            code
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            onSubmitEditing={() => void enviarToken()}
          />
          {falha && <StateBlock variant="error" head={falha.head} text={falha.text} />}
          <RoundButton title="Continuar" onPress={() => void enviarToken()} disabled={ocupado} />
          <Button title="Sou professor" variant="link" onPress={() => router.push('/professor/entrar')} accessibilityHint="Abre o acesso com e-mail e senha" />
        </>
      )}

      {passo === 'instrucoes' && (
        <>
          {cabecalho('Acesso · 2 de 3', turma?.codigo ?? 'Sua turma')}
          <Text variant="body">Agora digite o seu código pessoal, tudo junto, sem traços nem barras:</Text>
          <View style={{ gap: t.spacing[2] }}>
            <Text variant="bodyStrong">{`1. A sigla da turma: ${sigla}`}</Text>
            <Text variant="bodyStrong">2. O seu número da chamada</Text>
            <Text variant="bodyStrong">3. A sua data de nascimento: dia, mês e ano (DDMMAAAA)</Text>
          </View>
          <Text variant="mono" tone="inkSoft" accessibilityLabel={`Exemplo: número 7, nascido em 5 de março de 2012, digita ${[...`${sigla}705032012`].join(' ')}`}>
            {`Ex.: nº 7, nascido em 05/03/2012 → ${sigla}705032012`}
          </Text>
          <RoundButton title="Entendi" onPress={() => ir('codigo')} />
          <Button title="Voltar" variant="link" onPress={() => ir('token')} />
        </>
      )}

      {passo === 'codigo' && (
        <>
          {cabecalho('Acesso · 3 de 3', 'Seu código')}
          <TextField
            label="Código pessoal"
            help={`${sigla} + nº da chamada + data de nascimento (DDMMAAAA).`}
            error={erro}
            value={codigo}
            onChangeText={(v) => setCodigo(v.toUpperCase())}
            placeholder={`${sigla}705032012`}
            code
            secureTextEntry
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            onSubmitEditing={() => void enviarCodigo()}
          />
          {baixando && (
            <View style={{ gap: t.spacing[2] }} accessibilityLiveRegion="polite">
              <Text variant="mono">{`Recebendo módulos da ${baixando.turma.codigo}`}</Text>
              <Progress total={TOTAL} done={baixando.recebidos} label={`${baixando.recebidos}/${TOTAL}`} />
            </View>
          )}
          {falha && <StateBlock variant="error" head={falha.head} text={falha.text} />}
          <RoundButton title="Entrar" onPress={() => void enviarCodigo()} disabled={ocupado || !!baixando} />
          <Button title="Ver as instruções" variant="link" onPress={() => ir('instrucoes')} />
        </>
      )}
    </Screen>
  );
}
