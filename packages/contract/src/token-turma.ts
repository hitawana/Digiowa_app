/**
 * Token da turma (Fase 7, etapa 7.3): gerado pela API quando o Administrativo cria a turma,
 * mostrado ao Professor no menu da turma e digitado pelo aluno no 1º acesso (7.4/7.5).
 * 8 caracteres de um alfabeto sem os que se confundem (0/O, 1/I/L), mostrados em 2 blocos.
 */
export const ALFABETO_TOKEN_TURMA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const TAMANHO_TOKEN_TURMA = 8;

/** Forma guardada e comparada: maiúsculas, sem espaços nem hífen. */
export const normalizarTokenTurma = (texto: string) => texto.toUpperCase().replace(/[\s-]/g, '');

export const isTokenTurma = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length === TAMANHO_TOKEN_TURMA &&
  [...v].every((ch) => ALFABETO_TOKEN_TURMA.includes(ch));

/** Forma de leitura: "ABCD-EFGH". */
export const formatarTokenTurma = (token: string) => `${token.slice(0, 4)}-${token.slice(4)}`;

/** Resposta de GET /turmas/:id/token e de POST /admin/turmas/:id/token. */
export interface TokenDaTurma {
  token: string;
  versao: number;
}
