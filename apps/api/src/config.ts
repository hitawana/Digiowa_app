import { criarApp } from './app.ts';
import { bancoEmbutido, bancoPg, type Banco } from './db/banco.ts';
import { migrar } from './db/migracoes.ts';
import { expoPush, semPush } from './push.ts';

/**
 * Monta a API a partir das variáveis de ambiente:
 * DATABASE_URL (sem ela, Postgres embutido em ./.dados), JWT_SEGREDO,
 * URL_PUBLICA (endereço que vai no comando) e EXPO_ACCESS_TOKEN / PUSH_ATIVO.
 */
export async function montar(env = process.env) {
  const banco: Banco = env.DATABASE_URL ? bancoPg(env.DATABASE_URL) : await bancoEmbutido(env.PASTA_DADOS ?? './.dados');
  await migrar(banco);
  const segredo = env.JWT_SEGREDO ?? (env.NODE_ENV === 'production' ? undefined : 'segredo-de-desenvolvimento');
  if (!segredo) throw new Error('Defina JWT_SEGREDO.');
  const app = criarApp({
    banco,
    segredo,
    push: env.PUSH_ATIVO === '1' ? expoPush(env.EXPO_ACCESS_TOKEN) : semPush,
    urlPublica: (env.URL_PUBLICA ?? 'http://10.0.2.2:3333').replace(/\/$/, ''),
  });
  return { app, banco };
}
