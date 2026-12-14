import { respostaAceita, type Questao } from './dominio.ts';

/**
 * Tipos do lado do Professor (Fase 5): acesso do aluno, estado por liberação,
 * correção com nota calculada no servidor e avaliação posterior das questões de foto.
 */

/**
 * Acesso do aluno ao app, guardado pela API:
 * - `nunca_acessou`: nunca entrou no app;
 * - `ativo`: entrou e tem sessão válida em algum aparelho;
 * - `deslogado`: já entrou alguma vez, mas hoje não tem sessão ativa (saiu ou a sessão venceu).
 */
export const ACESSOS_DO_ALUNO = ['ativo', 'deslogado', 'nunca_acessou'] as const;
export type AcessoAluno = (typeof ACESSOS_DO_ALUNO)[number];

/**
 * Estado de um aluno numa liberação, na visão do Professor (Enviado → Baixado → Recebido).
 * Quem ainda não baixou aparece como `enviado` só com acesso ativo; sem acesso ativo,
 * aparece pelo acesso (`deslogado` ou `nunca_acessou`).
 */
export const ESTADOS_NA_LIBERACAO = ['recebido', 'baixado', 'enviado', 'deslogado', 'nunca_acessou'] as const;
export type EstadoNaLiberacao = (typeof ESTADOS_NA_LIBERACAO)[number];

/**
 * Questão de foto, preparada para a etapa da foto do aluno (L3). Ainda fora do tipo
 * `Questao` usado pelo app: o pacote só passa a aceitá-la quando o app tiver a captura.
 */
export interface QuestaoFoto {
  id: string;
  tipo: 'foto';
  enunciado: string;
  /** O que o professor confere na foto. */
  criterio: string;
  explicacao: string;
}

/** Questões que a correção do servidor sabe tratar. */
export type QuestaoAvaliavel = Questao | QuestaoFoto;

/** Avaliação do professor numa questão de foto. */
export type Avaliacao = 'certa' | 'errada';
export const isAvaliacao = (v: unknown): v is Avaliacao => v === 'certa' || v === 'errada';

/** Resultado de cada questão: foto respondida espera o professor (`pendente`). */
export type ItemCorrecao = 'certa' | 'errada' | 'pendente' | 'sem_resposta';

/** Nota no mesmo formato da tela de resultado do app: acertos de total. */
export interface Correcao {
  acertos: number;
  total: number;
  /** Questões de foto respondidas e ainda sem avaliação do professor. */
  pendentes: number;
  itens: Record<string, ItemCorrecao>;
}

const respondida = (v: unknown) => v !== undefined && v !== null && v !== '';

/** Corrige as respostas pelo gabarito do pacote; foto usa a avaliação do professor, se houver. */
export function corrigir(
  questoes: QuestaoAvaliavel[],
  respostas: Record<string, number | string>,
  avaliacoes: Record<string, Avaliacao> = {},
): Correcao {
  const itens: Record<string, ItemCorrecao> = {};
  for (const q of questoes) {
    const v = respostas[q.id];
    if (!respondida(v)) itens[q.id] = 'sem_resposta';
    else if (q.tipo === 'multipla') itens[q.id] = v === q.gabarito ? 'certa' : 'errada';
    else if (q.tipo === 'pratica') itens[q.id] = typeof v === 'string' && respostaAceita(q, v) ? 'certa' : 'errada';
    else itens[q.id] = avaliacoes[q.id] ?? 'pendente';
  }
  const valores = Object.values(itens);
  return {
    acertos: valores.filter((x) => x === 'certa').length,
    total: questoes.length,
    pendentes: valores.filter((x) => x === 'pendente').length,
    itens,
  };
}
