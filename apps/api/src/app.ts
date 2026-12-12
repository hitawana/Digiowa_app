import { Hono } from 'hono';
import { PUSH_CONTRACT_VERSION } from '@digiowa/contract';

export const app = new Hono();

app.get('/health', (c) =>
  c.json({ status: 'ok', versao_contrato: PUSH_CONTRACT_VERSION }),
);
