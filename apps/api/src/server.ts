import { serve } from '@hono/node-server';

import { montar } from './config.ts';

const port = Number(process.env.PORT ?? 3333);
const { app, banco } = await montar();

const servidor = serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.log(`api ouvindo em http://localhost:${info.port}`);
});

/**
 * Desligamento limpo: para de aceitar requisições e fecha o banco antes de sair.
 * Com o Postgres embutido (PGlite), sair no meio de uma gravação corrompe `./.dados`.
 * Recebe Ctrl+C, SIGTERM e o pedido do `scripts/dev.mjs` (mensagem 'parar' pelo IPC, ou o fim dele).
 */
let parando = false;
async function parar(motivo: string) {
  if (parando) return;
  parando = true;
  console.log(`api parando (${motivo})`);
  const fechou = new Promise<void>((ok) => servidor.close(() => ok()));
  // Conexões keep-alive (app no emulador) segurariam o close.
  if ('closeAllConnections' in servidor) servidor.closeAllConnections();
  await fechou;
  await banco.fechar();
  process.exit(0);
}

for (const sinal of ['SIGINT', 'SIGTERM', 'SIGBREAK'] as const) process.on(sinal, () => void parar(sinal));
process.on('message', (m) => m === 'parar' && void parar('reinício do modo dev'));
// O `scripts/dev.mjs` foi fechado (janela do terminal fechada, por exemplo): fecha o banco e sai.
process.on('disconnect', () => void parar('modo dev encerrado'));
