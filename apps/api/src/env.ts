import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Carrega `apps/api/.env` (ignorado pelo Git) quando ele existe. Variáveis já definidas
 * no ambiente têm prioridade. Modelo das variáveis: `apps/api/.env.example`.
 */
const arquivo = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(arquivo)) process.loadEnvFile(arquivo);
