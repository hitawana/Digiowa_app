// Modo dev da API: reinicia ao editar `src/` ou `packages/contract/src`, como o `tsx watch`,
// mas pede para a API fechar o banco antes de reiniciar. No Windows o `tsx watch` encerra o
// processo à força, e o Postgres embutido (PGlite) corrompe `./.dados` se isso cai no meio
// de uma gravação (ocorreu em 15/12/2026).
import { fork } from 'node:child_process';
import { watch } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pastas = [new URL('../src', import.meta.url), new URL('../../../packages/contract/src', import.meta.url)];
const ESPERA_MAXIMA = 10_000;

let filho = null;
let reiniciar = false;
let encerrando = false;
let timer = null;

function subir() {
  filho = fork('src/server.ts', [], { cwd: raiz, execArgv: ['--import', 'tsx'], stdio: 'inherit' });
  filho.on('exit', (codigo) => {
    filho = null;
    if (encerrando) process.exit(codigo ?? 0);
    if (reiniciar) {
      reiniciar = false;
      subir();
    } else console.log(`[dev] a API saiu (código ${codigo}); edite um arquivo para subir de novo`);
  });
}

/** Pede a parada limpa; só força se a API não sair no tempo máximo. */
function pararFilho() {
  if (!filho) return;
  const atual = filho;
  atual.send('parar');
  setTimeout(() => atual.exitCode === null && atual.kill(), ESPERA_MAXIMA).unref();
}

function aoMudar(_, nome) {
  if (nome && !/\.(ts|mjs|js|json)$/.test(nome)) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    console.log(`[dev] mudança em ${nome ?? 'src'}; reiniciando`);
    if (!filho) return subir();
    reiniciar = true;
    pararFilho();
  }, 200);
}

for (const p of pastas) watch(p, { recursive: true }, aoMudar);

for (const sinal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
  process.on(sinal, () => {
    encerrando = true;
    if (filho) pararFilho();
    else process.exit(0);
  });
}

subir();
