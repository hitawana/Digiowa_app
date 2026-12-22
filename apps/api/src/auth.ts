import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

import { ALFABETO_TOKEN_TURMA, TAMANHO_TOKEN_TURMA } from '@digiowa/contract';
import type { Context, Next } from 'hono';
import { sign, verify } from 'hono/jwt';

/** Senha (professor e administrativo) com scrypt e sal aleatório ("sal:hash", hex). */
export function hashSenha(senha: string): string {
  const sal = randomBytes(16).toString('hex');
  return `${sal}:${scryptSync(senha, sal, 32).toString('hex')}`;
}
export function conferirSenha(senha: string, guardado: string): boolean {
  const [sal, hash] = guardado.split(':');
  if (!sal || !hash) return false;
  const calc = scryptSync(senha, sal, 32);
  const esperado = Buffer.from(hash, 'hex');
  return esperado.length === calc.length && timingSafeEqual(calc, esperado);
}

/** Token da turma: aleatório (CSPRNG), 8 caracteres do alfabeto sem ambíguos (contrato). */
export const gerarTokenTurma = () =>
  Array.from({ length: TAMANHO_TOKEN_TURMA }, () => ALFABETO_TOKEN_TURMA[randomInt(ALFABETO_TOKEN_TURMA.length)]).join('');

export type Sessao =
  | { papel: 'admin'; id: number }
  /** sessao_versao: o reset de senha pelo Administrativo sobe a versão e encerra as sessões (7.6). */
  | { papel: 'professor'; id: number; sessao_versao: number }
  /**
   * token_versao: versão do token da turma no login (token novo da turma invalida a sessão, 7.3);
   * sessao_versao: versão da sessão do aluno (Sair invalida as sessões dele, 7.4).
   */
  | { papel: 'aluno'; id: number; turma_id: number; token_versao: number; sessao_versao: number };
type Claims = Sessao & { exp: number };

const DIA = 24 * 60 * 60;
export const emitirToken = (s: Sessao, segredo: string, dias = 30) =>
  sign({ ...s, exp: Math.floor(Date.now() / 1000) + dias * DIA } as Claims, segredo, 'HS256');

/** Exige token Bearer do papel pedido e guarda a sessão em c.get('sessao'). */
export const exigir = (papel: Sessao['papel'], segredo: string) => async (c: Context, next: Next) => {
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '');
  if (!token) return c.json({ erro: 'Faça login.' }, 401);
  let s: Claims;
  try {
    s = (await verify(token, segredo, 'HS256')) as unknown as Claims;
  } catch {
    return c.json({ erro: 'Sessão expirada ou inválida.' }, 401);
  }
  if (s.papel !== papel) return c.json({ erro: 'Sem permissão.' }, 403);
  c.set('sessao', s);
  await next();
};

/** Papel de um token Bearer válido (só lê; quem confere versões e permissões é o middleware do papel). */
export const papelDoToken = async (c: Context, segredo: string): Promise<Sessao['papel'] | null> => {
  const token = c.req.header('Authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  try {
    return ((await verify(token, segredo, 'HS256')) as unknown as Claims).papel ?? null;
  } catch {
    return null;
  }
};
