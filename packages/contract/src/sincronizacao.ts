import { lerPacoteDoAluno } from './pacote.ts';
import type { ModuloAluno } from './gabarito.ts';
import type { BaixarPacoteCommand, CommandState } from './push.ts';

// ---------------------------------------------------------------------------
// Máquina de estados do comando: recebido → baixando → verificando → disponivel | falhou
// ---------------------------------------------------------------------------
export type EventoComando = 'iniciar' | 'baixado' | 'verificado' | 'erro';

const TRANSICOES: Record<CommandState, Partial<Record<EventoComando, CommandState>>> = {
  recebido: { iniciar: 'baixando' },
  baixando: { baixado: 'verificando', erro: 'falhou' },
  verificando: { verificado: 'disponivel', erro: 'falhou' },
  disponivel: {},
  // Nova tentativa depois de uma falha (rede caiu ou o professor reenviou).
  falhou: { iniciar: 'baixando' },
};

/** Próximo estado, ou null se o evento não vale naquele estado. */
export function transicionar(estado: CommandState, evento: EventoComando): CommandState | null {
  return TRANSICOES[estado][evento] ?? null;
}

/** Motivo da falha: rede volta a tentar sozinha; pacote não (precisa reenviar). */
export type MotivoFalha = 'rede' | 'pacote';

export interface DepsComando {
  baixar: (url: string) => Promise<string>;
  sha256: (texto: string) => Promise<string>;
  guardar: (m: ModuloAluno) => void | Promise<void>;
  aoMudar: (estado: CommandState, falha?: { motivo: MotivoFalha; erro: string }) => void;
}

/** Executa o comando inteiro a partir de recebido ou falhou e devolve o estado final. */
export async function processarComando(cmd: BaixarPacoteCommand, estado: CommandState, deps: DepsComando): Promise<CommandState> {
  let atual = transicionar(estado, 'iniciar');
  if (!atual) return estado;
  deps.aoMudar(atual);
  let texto: string;
  try {
    texto = await deps.baixar(cmd.pacote.url);
  } catch (e) {
    deps.aoMudar('falhou', { motivo: 'rede', erro: e instanceof Error ? e.message : String(e) });
    return 'falhou';
  }
  atual = transicionar(atual, 'baixado')!;
  deps.aoMudar(atual);
  const lido = lerPacoteDoAluno(texto, await deps.sha256(texto), { id: cmd.modulo.id, versao: cmd.modulo.versao, sha256: cmd.pacote.sha256 });
  if (!lido.ok) {
    deps.aoMudar('falhou', { motivo: 'pacote', erro: lido.erro });
    return 'falhou';
  }
  await deps.guardar(lido.modulo);
  atual = transicionar(atual, 'verificado')!;
  deps.aoMudar(atual);
  return atual;
}

// ---------------------------------------------------------------------------
// Fila de envio: mais antiga primeiro, para na primeira falha, nova tentativa com espera.
// ---------------------------------------------------------------------------
export interface ItemFila {
  id: string;
  criadoEm: number;
  tentativas: number;
  /** Momento (ms) a partir do qual pode tentar de novo. */
  proximaEm: number;
}

const ESPERA_BASE = 5_000;
const ESPERA_MAX = 5 * 60_000;

/** Espera antes da próxima tentativa: 5 s, 10 s, 20 s… até 5 min. */
export const esperaAposFalhas = (tentativas: number) => Math.min(ESPERA_MAX, ESPERA_BASE * 2 ** Math.max(0, tentativas - 1));

export function aposFalha<T extends ItemFila>(item: T, agora: number): T {
  const tentativas = item.tentativas + 1;
  return { ...item, tentativas, proximaEm: agora + esperaAposFalhas(tentativas) };
}

export function prontosParaEnvio<T extends ItemFila>(itens: T[], agora: number, ignorarEspera = false): T[] {
  return itens.filter((i) => ignorarEspera || i.proximaEm <= agora).sort((a, b) => a.criadoEm - b.criadoEm);
}

export interface DepsFila<T> {
  enviar: (item: T) => Promise<void>;
  enviado: (item: T) => void;
  falhou: (item: T) => void;
}

/** Envia em ordem; a primeira falha interrompe (a conexão caiu) e os demais ficam salvos. */
export async function enviarFila<T extends ItemFila>(itens: T[], deps: DepsFila<T>, agora: number, ignorarEspera = false) {
  let enviados = 0;
  for (const item of prontosParaEnvio(itens, agora, ignorarEspera)) {
    try {
      await deps.enviar(item);
    } catch {
      deps.falhou(aposFalha(item, agora));
      return { enviados, falhou: true };
    }
    deps.enviado(item);
    enviados += 1;
  }
  return { enviados, falhou: false };
}

/** Trava contra toque duplo (D4): uma execução por vez, a segunda é ignorada. */
export function criarTrava() {
  let ocupada = false;
  return {
    get ocupada() {
      return ocupada;
    },
    async executar<R>(fn: () => Promise<R>): Promise<R | null> {
      if (ocupada) return null;
      ocupada = true;
      try {
        return await fn();
      } finally {
        ocupada = false;
      }
    },
  };
}
