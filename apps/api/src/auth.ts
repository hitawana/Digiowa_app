import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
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

export type Sessao =
  | { papel: 'admin'; id: number }
  | { papel: 'professor'; id: number }
  | { papel: 'aluno'; id: number; turma_id: number };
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
