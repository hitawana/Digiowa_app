import assert from 'node:assert/strict';
import { test } from 'node:test';

import { respostaAceita, validarModulo, type Modulo, type QuestaoPratica } from './dominio.ts';

const base: Modulo = {
  id: 'acso-1-1',
  numero: '1.1',
  titulo: 'Camadas do sistema',
  disciplinaId: 'acso',
  objetivo: 'Diferenciar hardware, firmware, SO e drivers.',
  versao: 1,
  aula: { unidades: [{ titulo: 'A pilha de execução', texto: 'Tudo funciona em camadas.' }] },
  questoes: [
    { id: 'q1', tipo: 'multipla', enunciado: 'Quem faz o POST?', opcoes: ['Driver', 'Firmware'], gabarito: 1, explicacao: 'O firmware.' },
  ],
  laboratorio: null,
};

test('aceita um módulo completo', () => {
  assert.equal(validarModulo(base).ok, true);
});

test('aceita módulo só com questões (aula e lab nulos)', () => {
  assert.equal(validarModulo({ ...base, aula: null }).ok, true);
});

test('recusa gabarito fora das opções e ids repetidos', () => {
  const q = { ...base.questoes[0], gabarito: 5 };
  const r = validarModulo({ ...base, questoes: [q, q] });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.ok(r.erros.some((e) => e.includes('gabarito')));
    assert.ok(r.erros.some((e) => e.includes('repetidos')));
  }
});

test('recusa módulo sem nenhuma parte', () => {
  const r = validarModulo({ ...base, aula: null, questoes: [] });
  assert.equal(r.ok, false);
});

test('compara resposta prática sem caixa e espaços extras', () => {
  const q: QuestaoPratica = { id: 'q4', tipo: 'pratica', enunciado: 'Ordem?', aceitas: ['Aplicativo - Driver'], gabaritoTexto: 'x', explicacao: 'y' };
  assert.equal(respostaAceita(q, '  aplicativo   -  driver '), true);
  assert.equal(respostaAceita(q, 'driver - aplicativo'), false);
});
