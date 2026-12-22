import { isBaixarPacoteCommand, type BaixarPacoteCommand, type CommandState, type RespostaEnviada } from '@digiowa/contract';
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';

/**
 * Conversa com a API (apps/api). Em desenvolvimento ela roda na máquina
 * (`npm run dev -w @digiowa/api`) e o emulador Android chega ao host por 10.0.2.2.
 */
export const SERVIDOR = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3333';

const TEMPO_LIMITE = 8_000;

export const sha256 = (texto: string) => digestStringAsync(CryptoDigestAlgorithm.SHA256, texto);
/** Sal aleatório (verificador local da entrada offline). */
export const salAleatorio = () => randomUUID();

/** Baixa o pacote (com a sessão do aluno, desde a 7.8) para o cache do app (expo-file-system) e devolve o texto. */
export async function baixarPacote(url: string, token: string): Promise<string> {
  const destino = new File(Paths.cache, `pacote-${Date.now()}.json`);
  try {
    await Promise.race([
      File.downloadFileAsync(url, destino, { headers: { Authorization: `Bearer ${token}` } }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Tempo esgotado no download.')), TEMPO_LIMITE * 2)),
    ]);
    return await destino.text();
  } finally {
    try {
      if (destino.exists) destino.delete();
    } catch {
      // o cache é limpo pelo sistema
    }
  }
}

/**
 * Falha de envio com o tipo: rede (sem resposta), tempo (esgotou), servidor (5xx)
 * ou recusado (4xx: fora do contrato). Rede, tempo e servidor indicam conexão instável.
 */
export class ErroEnvio extends Error {
  constructor(
    message: string,
    public tipo: 'rede' | 'tempo' | 'servidor' | 'recusado',
  ) {
    super(message);
    this.name = 'ErroEnvio';
  }
}
export const indicaInstabilidade = (e: unknown) => !(e instanceof ErroEnvio) || e.tipo !== 'recusado';

/** Requisição com tempo-limite e erros classificados (rede, tempo, servidor, recusado). */
export async function chamar<T>(metodo: 'GET' | 'POST' | 'PUT', caminho: string, corpo?: unknown, token?: string): Promise<T> {
  const ctl = new AbortController();
  const tm = setTimeout(() => ctl.abort(), TEMPO_LIMITE);
  let res: Response;
  try {
    res = await fetch(`${SERVIDOR}${caminho}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: ctl.signal,
    });
  } catch {
    throw ctl.signal.aborted ? new ErroEnvio('Tempo esgotado.', 'tempo') : new ErroEnvio('Sem resposta do servidor.', 'rede');
  } finally {
    clearTimeout(tm);
  }
  const body = await res.json().catch(() => null);
  if (res.status >= 500) throw new ErroEnvio(`Servidor respondeu ${res.status}.`, 'servidor');
  if (!res.ok) throw Object.assign(new ErroEnvio(body?.erro ?? `Servidor recusou (${res.status}).`, 'recusado'), { status: res.status });
  return body as T;
}

export interface LoginAluno {
  token: string;
  aluno: { nome: string; matricula: string };
}
/** Tela 1: confere o token da turma e devolve a turma e a sigla (para as instruções). */
export const conferirTokenTurma = (token: string) => chamar<{ turma: { codigo: string; prefixo: string } }>('POST', '/aluno/turma', { token });
/** Tela 2: token da turma + código pessoal (sigla + número + DDMMAAAA). */
export const entrarNaApi = (token: string, codigo: string) =>
  chamar<LoginAluno & { turma: { codigo: string; prefixo: string } }>('POST', '/aluno/login', { token, codigo });
/** token_push null = sem permissão ou sem token ainda (a API mantém o último que recebeu). */
export const registrarAparelho = (token: string, instalacao: string, plataforma: string, tokenPush: string | null = null) =>
  chamar('POST', '/aparelhos', { instalacao, plataforma, token_push: tokenPush }, token);

/** Comandos pendentes do aparelho (sem push: o app pergunta quando tem rede). Só os válidos pelo contrato. */
export async function buscarComandos(token: string, instalacao: string): Promise<BaixarPacoteCommand[]> {
  const lista = await chamar<unknown[]>('GET', `/aparelhos/${encodeURIComponent(instalacao)}/comandos`, undefined, token);
  return (Array.isArray(lista) ? lista : []).filter(isBaixarPacoteCommand);
}
export const enviarRecibo = (token: string, idComando: string, estado: CommandState, erro?: string) =>
  chamar('POST', `/comandos/${encodeURIComponent(idComando)}/recibo`, { estado, erro }, token);

/** Envio idempotente: a API guarda por id_envio, então reenviar não duplica. */
/** Saída do aluno: a API passa o acesso para "deslogado" (melhor esforço; sem rede, fica para o vencimento do token). */
export const sairNaApi = (token: string, instalacao: string) => chamar('POST', '/aluno/sair', { instalacao }, token);

export const enviarResposta = async (r: RespostaEnviada, token: string) => void (await chamar('POST', '/respostas', r, token));
