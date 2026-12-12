import { test } from 'node:test';
import assert from 'node:assert/strict';
import { app } from './app.ts';

test('GET /health responde ok', async () => {
  const res = await app.request('/health');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
});
