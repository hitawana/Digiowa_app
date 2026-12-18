import assert from 'node:assert/strict';
import { test } from 'node:test';

import { montar, SEGREDO_MINIMO } from './config.ts';

test('a API não sobe sem JWT_SEGREDO, em nenhum ambiente', async () => {
  await assert.rejects(montar({}), /JWT_SEGREDO/);
  await assert.rejects(montar({ NODE_ENV: 'development' }), /JWT_SEGREDO/);
  await assert.rejects(montar({ JWT_SEGREDO: '   ' }), /JWT_SEGREDO/);
});

test('a API recusa JWT_SEGREDO curto', async () => {
  await assert.rejects(montar({ JWT_SEGREDO: 'x'.repeat(SEGREDO_MINIMO - 1) }), /pelo menos/);
});
