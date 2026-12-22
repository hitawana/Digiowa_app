import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

import type { Rede } from '@/components';
import { fontScales, palettes, type ThemePrefs } from '@/theme';

import { criarTrava, enviarFila, processarComando, type CommandState, type MotivoFalha } from '@digiowa/contract';
import { Platform } from 'react-native';

import { dadosDeExemplo, dadosVazios, moduloPorId, partes, type DadosAluno } from './aluno';
import { apagar, gravar, ler } from './armazenamento';
import { apagarSegredo, gravarSegredo, lerSegredo } from './cofre';
import { MODULOS, PACOTES_INICIAIS } from './fixtures/modulos';
import { obterTokenPush, useGatilhoPush } from './push';
import { useRedeReal } from './rede-real';
import * as repo from './repositorio';
import { baixarPacote, buscarComandos, enviarRecibo, enviarResposta, entrarNaApi, ErroEnvio, indicaInstabilidade, registrarAparelho, sairNaApi, sha256 } from './servidor';

/** Textos da barra de conexão (REDE_TXT do protótipo). */
export const REDE_TXT: Record<Rede, string> = {
  offline: 'Offline · salvo no aparelho',
  online: 'Online',
  instavel: 'Instável · envio pode falhar',
};

export interface TurmaLocal {
  codigo: string;
  prefixo: string;
  recebidaEm: string;
}
export interface Sessao {
  turma: string;
  mat: string;
}
/** Turma como a API devolve no login (código e sigla). */
export interface TurmaDoAluno {
  codigo: string;
  prefixo: string;
}
/**
 * Como o aluno entrou: com internet (token da API) ou sem internet pelo verificador local
 * (token da turma + código ficam só na memória, para entrar na API quando a rede voltar).
 */
export type AcessoAluno = { jwt: string } | { credenciais: { token: string; codigo: string } };
export interface PrefsLab {
  lab2d: boolean;
  setas3d: boolean;
}

const CORES = ['granulado', 'marrom', 'gradiente'];

/** Preferências de leitura e tema salvas, com valores fora da lista trocados pelo padrão (como no protótipo). */
export function prefsSalvas(): Partial<ThemePrefs> {
  const p = ler<Partial<ThemePrefs>>('prefs', {});
  const ok: Partial<ThemePrefs> = {};
  if (p.tema && p.tema in palettes) ok.tema = p.tema;
  if (p.fonte && p.fonte in fontScales) ok.fonte = p.fonte;
  if (typeof p.reduzir === 'boolean') ok.reduzir = p.reduzir;
  if (typeof p.dislexia === 'boolean') ok.dislexia = p.dislexia;
  if (typeof p.cor === 'boolean') ok.cor = p.cor;
  if (p.botao && CORES.includes(p.botao)) ok.botao = p.botao;
  if (p.marca && CORES.includes(p.marca)) ok.marca = p.marca;
  return ok;
}
export const gravarPrefs = (p: ThemePrefs) => gravar('prefs', p);

export interface Envio {
  fase: 'enviando' | 'falha' | 'ok';
  enviados: number;
  total: number;
}

/** % mostrado na barra de download para cada estado do comando. */
const PCT: Record<repo.ComandoLocal['estado'], number> = { recebido: 0, baixando: 40, verificando: 90, disponivel: 100, falhou: 0 };

interface EstadoApp {
  /** Rede em uso: a simulada (só desenvolvimento) ou a real do aparelho. */
  rede: Rede;
  /** null volta para a rede real. */
  setRede: (r: Rede | null) => void;
  redeSimulada: Rede | null;
  apresentacaoVista: boolean;
  marcarApresentacao: () => void;
  turmaLocal: TurmaLocal | null;
  receberTurma: (t: TurmaDoAluno) => void;
  sessao: Sessao | null;
  nomeAluno: string | null;
  entrar: (t: TurmaDoAluno, mat: string, nome: string, acesso: AcessoAluno) => void;
  sair: () => void;
  /** Motivo da última saída forçada (token novo da turma, Sair em outro aparelho), para a tela de acesso. */
  avisoAcesso: string | null;
  limparAvisoAcesso: () => void;
  prefsLab: PrefsLab;
  setPrefsLab: (p: Partial<PrefsLab>) => void;
  /** Progresso e pendências do aluno da sessão (isolados por turma + matrícula). */
  dados: DadosAluno;
  atualizarDados: (fn: (d: DadosAluno) => DadosAluno) => void;
  /** % baixado de cada pacote, por aparelho. */
  baixas: Record<string, number>;
  /** Pacotes que falharam e o motivo. */
  falhas: Record<string, MotivoFalha>;
  baixarDeNovo: (moduloId: string) => void;
  /** Só desenvolvimento: recebe de novo o pacote do módulo, servido corrompido. */
  receberCorrompido: (moduloId: string) => void;
  enviando: boolean;
  envio: Envio | null;
  /** Envia a fila (D4: um envio por vez; toque duplo é ignorado). */
  enviarPendencias: (manual?: boolean) => Promise<void>;
  limparEnvio: () => void;
  /** Só desenvolvimento: põe o histórico de exemplo no aluno da sessão. */
  semearExemplo: () => void;
}

const Ctx = createContext<EstadoApp | null>(null);

const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function EstadoAppProvider({ children }: { children: ReactNode }) {
  const redeReal = useRedeReal();
  const [redeSimulada, setRede] = useState<Rede | null>(null);
  // Instabilidade real (D1): falha, tempo esgotado ou 5xx durante envio/download com o aparelho "conectado".
  const [instavelDetectado, setInstavel] = useState(false);
  useEffect(() => setInstavel(false), [redeReal]);
  const rede = redeSimulada ?? (redeReal === 'online' && instavelDetectado ? 'instavel' : redeReal);
  const [apresentacaoVista, setApres] = useState(() => ler('apresentacao', false));
  const [turmaLocal, setTurma] = useState<TurmaLocal | null>(() => ler('turma', null));
  const [sessao, setSessao] = useState<Sessao | null>(() => ler('sessao', null));
  const [alunos, setAlunos] = useState<Record<string, { nome: string }>>(() => ler('alunos', {}));
  const [prefsLab, setLab] = useState<PrefsLab>(() => ({ lab2d: true, setas3d: false, ...ler('prefs-lab', {}) }));
  const aluno = sessao ? `${sessao.turma}|${sessao.mat}` : null;
  const [dados, setDados] = useState<DadosAluno>(() => (aluno ? repo.lerDados(aluno) : dadosVazios()));
  const [comandos, setComandos] = useState<repo.ComandoLocal[]>(() => repo.listarComandos());
  const [envio, setEnvio] = useState<Envio | null>(null);

  // Troca de aluno: carrega os dados da nova sessão.
  const alunoCarregado = useRef(aluno);
  useEffect(() => {
    if (alunoCarregado.current === aluno) return;
    alunoCarregado.current = aluno;
    setDados(aluno ? repo.lerDados(aluno) : dadosVazios());
  }, [aluno]);

  const atualizarDados = useCallback(
    (fn: (d: DadosAluno) => DadosAluno) => {
      setDados((atual) => {
        const novo = fn(atual);
        if (aluno) repo.gravarDados(aluno, novo);
        return novo;
      });
    },
    [aluno],
  );
  const semearExemplo = useCallback(() => atualizarDados(() => dadosDeExemplo()), [atualizarDados]);

  // --- Ligação com a API: token do aluno, aparelho registrado e comandos pendentes ---------------
  const chaveToken = aluno ? `token.${aluno}` : null;
  const tokenAtual = useCallback(() => (chaveToken ? lerSegredo<string | null>(chaveToken, null) : null), [chaveToken]);
  // Entrada sem internet (verificador local): token da turma + código só na memória, até a rede voltar.
  const credenciais = useRef<{ token: string; codigo: string } | null>(null);
  const [avisoAcesso, setAvisoAcesso] = useState<string | null>(null);
  const limparAvisoAcesso = useCallback(() => setAvisoAcesso(null), []);
  /**
   * Sessão revogada pela API (token novo da turma, Sair em outro aparelho, token vencido): volta para
   * a tela do token. Progresso e pendências ficam no aparelho e seguem quando o aluno entrar de novo.
   */
  const revogar = useCallback(
    (motivo: string) => {
      if (aluno) apagar(`aparelho.${aluno}`);
      credenciais.current = null;
      setSessao(null);
      apagar('sessao');
      setAvisoAcesso(motivo);
      router.replace('/acesso');
      AccessibilityInfo.announceForAccessibility(motivo);
    },
    [aluno],
  );
  /** Token do aluno na API. Sem token guardado, entra com as credenciais da entrada offline; sem elas, a sessão acabou. */
  const garantirToken = useCallback(async (): Promise<string | null> => {
    if (!sessao || !chaveToken) return null;
    const t = tokenAtual();
    if (t) return t;
    const cred = credenciais.current;
    if (!cred) {
      revogar('Sua sessão terminou. Entre de novo com o token da turma e o seu código.');
      return null;
    }
    try {
      const r = await entrarNaApi(cred.token, cred.codigo);
      credenciais.current = null;
      gravarSegredo(chaveToken, r.token);
      // Token novo: registra o aparelho de novo para a API marcar a sessão como ativa.
      apagar(`aparelho.${aluno}`);
      return r.token;
    } catch (e) {
      const status = (e as { status?: number }).status;
      // Token da turma trocado ou código não confere mais: precisa entrar de novo.
      if (status === 401 || status === 404) revogar('O token da turma mudou. Peça o novo ao professor e entre de novo.');
      throw e;
    }
  }, [sessao, chaveToken, tokenAtual, aluno, revogar]);
  /** 401 da API: o token guardado não vale mais. Sem credenciais em memória, volta para a tela do token. */
  const tratarErroApi = useCallback(
    (e: unknown) => {
      if ((e as { status?: number }).status !== 401 || !chaveToken) return;
      apagarSegredo(chaveToken);
      if (!credenciais.current) revogar((e as Error).message || 'Sua sessão terminou. Entre de novo.');
    },
    [chaveToken, revogar],
  );
  // Identificador desta instalação do app (um aparelho pode trocar de aluno).
  const [instalacao] = useState(() => {
    const salvo = ler<string | null>('instalacao', null);
    if (salvo) return salvo;
    const id = `inst-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    gravar('instalacao', id);
    return id;
  });
  const reciboBestEffort = useCallback(
    (id: string, estado: CommandState, erro?: string) => {
      const t = tokenAtual();
      if (t) enviarRecibo(t, id, estado, erro).catch(tratarErroApi);
    },
    [tokenAtual, tratarErroApi],
  );

  // Pergunta à API pelos comandos; o push (Fase 6) só adianta esse momento.
  const [tiqueSync, setTiqueSync] = useState(0);
  useGatilhoPush(useCallback(() => setTiqueSync((n) => n + 1), []));
  // Só a passagem offline ↔ conectado dispara a busca (instável não reinicia o ciclo).
  const conectado = rede !== 'offline';
  useEffect(() => {
    if (!conectado || !sessao || !aluno) return;
    let vivo = true;
    void (async () => {
      try {
        const token = await garantirToken();
        if (!token || !vivo) return;
        // Registra o aparelho na 1ª vez e de novo quando o token de push muda (a marca guarda o token enviado).
        const tokenPush = await obterTokenPush();
        const enviado = ler<string | boolean | null>(`aparelho.${aluno}`, null);
        if (!enviado || (tokenPush && enviado !== tokenPush)) {
          await registrarAparelho(token, instalacao, Platform.OS, tokenPush);
          gravar(`aparelho.${aluno}`, tokenPush ?? true);
        }
        const locais = new Map(repo.listarComandos().map((c) => [c.cmd.id_comando, c]));
        let novos = 0;
        for (const cmd of await buscarComandos(token, instalacao)) {
          const local = locais.get(cmd.id_comando);
          if (!local) {
            repo.salvarComando({ cmd, estado: 'recebido' });
            reciboBestEffort(cmd.id_comando, 'recebido');
            novos += 1;
          } else if (local.estado === 'disponivel' || local.estado === 'falhou') reciboBestEffort(cmd.id_comando, local.estado, local.erro);
        }
        setInstavel(false);
        if (novos && vivo) {
          setComandos(repo.listarComandos());
          setTique((n) => n + 1);
        }
      } catch (e) {
        tratarErroApi(e);
        if (indicaInstabilidade(e) && redeAtual.current !== 'offline') setInstavel(true);
      }
    })();
    // Rede de segurança do push (aviso perdido ou permissão negada): confere de novo a cada minuto.
    const tm = setTimeout(() => setTiqueSync((n) => n + 1), 60_000);
    return () => {
      vivo = false;
      clearTimeout(tm);
    };
  }, [conectado, sessao, aluno, tiqueSync, garantirToken, instalacao, reciboBestEffort, tratarErroApi]);

  // --- Comandos de download: recebido → baixando → verificando → disponivel | falhou ---
  const travaCmd = useRef(criarTrava()).current;
  // Só desenvolvimento: o próximo download chega com 1 caractere trocado (testa a verificação).
  const corromperProximo = useRef(false);
  const [tique, setTique] = useState(0);
  const redeAtual = useRef(rede);
  redeAtual.current = rede;
  useEffect(() => {
    if (rede === 'offline' || !turmaLocal) return;
    // Interrompido no meio (app fechado) volta a baixar; falha de pacote espera reenvio.
    const fila = repo.listarComandos().filter((c) => c.estado !== 'disponivel' && !(c.estado === 'falhou' && c.motivo === 'pacote'));
    if (!fila.length) return;
    let espera: ReturnType<typeof setTimeout> | undefined;
    void travaCmd.executar(async () => {
      let caiu = false;
      for (const c of fila) {
        if (redeAtual.current === 'offline') break;
        const final = await processarComando(c.cmd, c.estado === 'recebido' ? 'recebido' : 'falhou', {
          baixar: async (url) => {
            try {
              // 7.8: o download exige a sessão do aluno na API.
              const tk = await garantirToken();
              if (!tk) throw new Error('Sem sessão na API.');
              const txt = await baixarPacote(url, tk);
              setInstavel(false);
              if (__DEV__ && corromperProximo.current) {
                corromperProximo.current = false;
                return txt.replace('"titulo":"', '"titulo":"#');
              }
              return txt;
            } catch (e) {
              setInstavel(true);
              throw e;
            }
          },
          sha256,
          guardar: repo.guardarModulo,
          aoMudar: (estado, falha) => {
            repo.salvarComando({ cmd: c.cmd, estado, motivo: falha?.motivo, erro: falha?.erro });
            setComandos(repo.listarComandos());
            reciboBestEffort(c.cmd.id_comando, estado, falha?.erro);
          },
        });
        const titulo = moduloPorId(c.cmd.modulo.id)?.titulo ?? 'Módulo';
        if (final === 'disponivel') AccessibilityInfo.announceForAccessibility(`${titulo} baixado e verificado.`);
        else caiu = true;
      }
      // Falha de rede: tenta de novo em 10 s enquanto houver conexão.
      if (caiu) espera = setTimeout(() => setTique((n) => n + 1), 10_000);
    });
    return () => clearTimeout(espera);
  }, [rede, turmaLocal, tique, travaCmd, reciboBestEffort, garantirToken]);

  const baixas = useMemo(() => Object.fromEntries(comandos.map((c) => [c.cmd.modulo.id, PCT[c.estado]])), [comandos]);
  const falhas = useMemo(
    () => Object.fromEntries(comandos.filter((c) => c.estado === 'falhou' && c.motivo).map((c) => [c.cmd.modulo.id, c.motivo!])),
    [comandos],
  );

  /** Pacote com erro: baixa de novo o mesmo comando (a API serve os bytes certos). */
  const baixarDeNovo = useCallback((id: string) => {
    const c = repo.listarComandos().filter((x) => x.cmd.modulo.id === id).pop();
    if (!c) return;
    repo.salvarComando({ ...c, estado: 'falhou', motivo: 'rede' });
    setComandos(repo.listarComandos());
    setTique((n) => n + 1);
  }, []);
  const receberCorrompido = useCallback(
    (id: string) => {
      corromperProximo.current = true;
      baixarDeNovo(id);
    },
    [baixarDeNovo],
  );

  // --- Fila de envio -------------------------------------------------------------------------
  const travaEnvio = useRef(criarTrava()).current;
  const reenvio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reenvio.current), []);
  const enviarRespostaVigiada = useCallback(
    async (r: Parameters<typeof enviarResposta>[0]) => {
      try {
        const token = await garantirToken();
        if (!token) throw new ErroEnvio('Sem sessão na API.', 'recusado');
        await enviarResposta(r, token);
        setInstavel(false);
      } catch (e) {
        tratarErroApi(e);
        if (indicaInstabilidade(e)) setInstavel(true);
        throw e;
      }
    },
    [garantirToken, tratarErroApi],
  );
  const dadosAtuais = useRef(dados);
  dadosAtuais.current = dados;
  const enviarPendencias = useCallback(
    async (manual = false) => {
      if (!aluno || !sessao) return;
      // Uma execução por vez: o envio automático e o botão usam a mesma trava, e o segundo é ignorado.
      await travaEnvio.executar(async () => {
        clearTimeout(reenvio.current);
        const itens = repo.itensFila(aluno);
        if (!itens.length || redeAtual.current === 'offline') return;
        const total = itens.length;
        // Instável (simulado): a conexão cai na metade do envio, como no protótipo.
        const caiEm = redeSimulada === 'instavel' ? Math.max(1, Math.floor(total / 2)) : -1;
        let enviados = 0;
        setEnvio({ fase: 'enviando', enviados, total });
        const r = await enviarFila(
          itens,
          {
            enviar: async (i) => {
              // Simulador: derruba a conexão na metade, pelo mesmo caminho de uma queda real.
              if (enviados === caiEm || redeAtual.current === 'offline') throw new Error('Conexão caiu.');
              const p = dadosAtuais.current.progresso[i.mod];
              await enviarRespostaVigiada({
                versao_contrato: 1,
                id_envio: i.id,
                aluno: { turma: sessao.turma, matricula: sessao.mat },
                modulo: { id: i.mod, versao: moduloPorId(i.mod)?.versao ?? 1 },
                tipo: i.tipo === 'Lab' ? 'lab' : 'questao',
                respostas: i.tipo === 'Lab' ? { pratica: i.resumo } : (p?.respostas ?? {}),
                finalizada: !!p?.fim,
                criado_em: new Date(i.criadoEm).toISOString(),
              });
            },
            enviado: (i) => {
              enviados += 1;
              // Sai da fila só a versão que foi enviada: se o aluno mudou a resposta durante o envio, ela fica para o próximo.
              atualizarDados((d) => ({ ...d, pendencias: d.pendencias.filter((x) => !(x.id === i.id && x.resumo === i.resumo && x.hora === i.hora)) }));
              setEnvio({ fase: 'enviando', enviados, total });
            },
            falhou: (i) => repo.adiarItemFila(i),
          },
          Date.now(),
          manual,
        );
        setEnvio({ fase: r.falhou ? 'falha' : 'ok', enviados: r.enviados, total });
        if (r.falhou && (redeAtual.current as Rede) !== 'offline') {
          // Nova tentativa automática quando vencer a espera do item mais próximo (5 s, 10 s, 20 s… até 5 min).
          const proxima = Math.min(...repo.itensFila(aluno).map((i) => i.proximaEm));
          if (Number.isFinite(proxima)) reenvio.current = setTimeout(() => void enviarPendenciasRef.current(), Math.max(1_000, proxima - Date.now()));
        }
        if (!manual) AccessibilityInfo.announceForAccessibility(r.falhou ? 'Envio interrompido. Pendências continuam salvas.' : `${r.enviados} pendência(s) enviada(s).`);
      });
    },
    [aluno, sessao, redeSimulada, travaEnvio, atualizarDados, enviarRespostaVigiada],
  );
  const enviarPendenciasRef = useRef(enviarPendencias);
  enviarPendenciasRef.current = enviarPendencias;
  const limparEnvio = useCallback(() => setEnvio(null), []);

  // A rede voltou: envia a fila sozinho (critério da Fase 3).
  const redeAnterior = useRef(rede);
  useEffect(() => {
    const voltou = redeAnterior.current === 'offline' && rede !== 'offline';
    redeAnterior.current = rede;
    if (voltou && dadosAtuais.current.pendencias.length) void enviarPendencias();
  }, [rede, enviarPendencias]);

  const marcarApresentacao = useCallback(() => {
    setApres(true);
    gravar('apresentacao', true);
  }, []);

  // Pacote da turma: catálogo com os módulos já baixados; os que faltam chegam por comando.
  const semearCatalogo = useCallback(() => {
    // Os demais chegam quando o professor libera (comando vindo da API).
    repo.registrarCatalogo(
      MODULOS.filter((m) => (PACOTES_INICIAIS[m.id]?.baixado ?? 100) >= 100).map((m) => ({ m, partes: partes(m), estadoBase: PACOTES_INICIAIS[m.id]?.base ?? 'baixado', comConteudo: true })),
    );
  }, []);
  // Turma vinda do armazenamento antigo (migrado para o banco) ainda sem catálogo.
  useEffect(() => {
    if (turmaLocal && !repo.catalogo().length) semearCatalogo();
  }, [turmaLocal, semearCatalogo]);

  const receberTurma = useCallback(
    (t: TurmaDoAluno) => {
      semearCatalogo();
      const local = { codigo: t.codigo, prefixo: t.prefixo, recebidaEm: hora() };
      setTurma(local);
      gravar('turma', local);
    },
    [semearCatalogo],
  );

  const entrar = useCallback((t: TurmaDoAluno, mat: string, nome: string, acesso: AcessoAluno) => {
    const chave = `${t.codigo}|${mat}`;
    setAlunos((lista) => {
      const novo = { ...lista, [chave]: { nome } };
      gravar('alunos', novo);
      return novo;
    });
    if ('jwt' in acesso) {
      credenciais.current = null;
      gravarSegredo(`token.${chave}`, acesso.jwt);
      // Sessão nova na API: registra o aparelho de novo para o acesso aparecer como ativo.
      apagar(`aparelho.${chave}`);
    } else {
      credenciais.current = acesso.credenciais;
      apagarSegredo(`token.${chave}`);
    }
    setAvisoAcesso(null);
    const s = { turma: t.codigo, mat };
    setSessao(s);
    gravar('sessao', s);
  }, []);

  const sair = useCallback(() => {
    // Avisa a API (acesso passa a "deslogado"); sem rede, segue offline do mesmo jeito.
    const token = tokenAtual();
    if (token && rede !== 'offline') sairNaApi(token, instalacao).catch(() => undefined);
    if (aluno) {
      apagar(`aparelho.${aluno}`);
      apagarSegredo(`token.${aluno}`);
    }
    credenciais.current = null;
    setSessao(null);
    apagar('sessao');
  }, [tokenAtual, rede, instalacao, aluno]);

  const setPrefsLab = useCallback((p: Partial<PrefsLab>) => {
    setLab((atual) => {
      const novo = { ...atual, ...p };
      gravar('prefs-lab', novo);
      return novo;
    });
  }, []);

  const value = useMemo<EstadoApp>(
    () => ({
      rede,
      setRede,
      redeSimulada,
      apresentacaoVista,
      marcarApresentacao,
      turmaLocal,
      receberTurma,
      sessao,
      nomeAluno: sessao ? (alunos[`${sessao.turma}|${sessao.mat}`]?.nome ?? null) : null,
      entrar,
      sair,
      avisoAcesso,
      limparAvisoAcesso,
      prefsLab,
      setPrefsLab,
      dados,
      atualizarDados,
      baixas,
      falhas,
      baixarDeNovo,
      receberCorrompido,
      enviando: envio?.fase === 'enviando',
      envio,
      enviarPendencias,
      limparEnvio,
      semearExemplo,
    }),
    [rede, redeSimulada, apresentacaoVista, marcarApresentacao, turmaLocal, receberTurma, sessao, alunos, entrar, sair, avisoAcesso, limparAvisoAcesso, prefsLab, setPrefsLab, dados, atualizarDados, baixas, falhas, baixarDeNovo, receberCorrompido, envio, enviarPendencias, limparEnvio, semearExemplo],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useEstadoApp(): EstadoApp {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useEstadoApp precisa estar dentro de <EstadoAppProvider>.');
  return ctx;
}
