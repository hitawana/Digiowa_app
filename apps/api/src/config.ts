import './env.ts';

import { criarApp } from './app.ts';
import { bancoEmbutido, bancoPg, type Banco } from './db/banco.ts';
import { migrar } from './db/migracoes.ts';
import { expoPush, semPush } from './push.ts';

/** Tamanho mínimo do segredo de assinatura dos tokens (HS256). */
export const SEGREDO_MINIMO = 32;

/**
 * Monta a API a partir das variáveis de ambiente (modelo em `apps/api/.env.example`):
 * JWT_SEGREDO (obrigatório, em qualquer ambiente), DATABASE_URL (sem ela, Postgres
 * embutido em ./.dados), URL_PUBLICA (endereço que vai no comando) e EXPO_ACCESS_TOKEN / PUSH_ATIVO.
 */
export async function montar(env = process.env) {
  const segredo = env.JWT_SEGREDO?.trim();
  if (!segredo || segredo.length < SEGREDO_MINIMO)
    throw new Error(`Defina JWT_SEGREDO com pelo menos ${SEGREDO_MINIMO} caracteres (veja apps/api/.env.example).`);
  const banco: Banco = env.DATABASE_URL ? bancoPg(env.DATABASE_URL) : await bancoEmbutido(env.PASTA_DADOS ?? './.dados');
  await migrar(banco);
  const app = criarApp({
    banco,
    segredo,
    push: env.PUSH_ATIVO === '1' ? expoPush(env.EXPO_ACCESS_TOKEN) : semPush,
    urlPublica: (env.URL_PUBLICA ?? 'http://10.0.2.2:3333').replace(/\/$/, ''),
  });
  return { app, banco };
}
