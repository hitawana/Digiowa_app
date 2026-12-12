import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBaixarPacoteCommand, PUSH_CONTRACT_VERSION } from './push.ts';

const valido = {
  versao_contrato: PUSH_CONTRACT_VERSION,
  comando: 'baixar_pacote',
  id_comando: 'cmd-1',
  modulo: { id: 'mod-1-1', versao: 1 },
  pacote: { url: 'https://exemplo.test/mod-1-1.zip', tamanho_bytes: 1024, sha256: 'a'.repeat(64) },
  emitido_em: '2026-12-11T00:00:00Z',
};

test('aceita comando válido', () => {
  assert.equal(isBaixarPacoteCommand(valido), true);
});

test('rejeita versão de contrato desconhecida', () => {
  assert.equal(isBaixarPacoteCommand({ ...valido, versao_contrato: 2 }), false);
});

test('rejeita URL sem https fora do servidor simulado', () => {
  assert.equal(isBaixarPacoteCommand({ ...valido, pacote: { ...valido.pacote, url: 'http://x' } }), false);
  assert.equal(isBaixarPacoteCommand({ ...valido, pacote: { ...valido.pacote, url: 'http://10.0.2.2:8787/p.json' } }), true);
});
