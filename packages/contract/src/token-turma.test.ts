import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatarTokenTurma, isTokenTurma, normalizarTokenTurma } from './token-turma.ts';

test('token da turma: normaliza o que o aluno digita e formata em 2 blocos', () => {
  assert.equal(normalizarTokenTurma(' abcd-efgh '), 'ABCDEFGH');
  assert.equal(normalizarTokenTurma('ab cd ef gh'), 'ABCDEFGH');
  assert.equal(formatarTokenTurma('ABCDEFGH'), 'ABCD-EFGH');
});

test('token da turma: aceita só 8 caracteres do alfabeto sem ambíguos', () => {
  assert.equal(isTokenTurma('ABCD2345'), true);
  assert.equal(isTokenTurma('ABCD234'), false);
  assert.equal(isTokenTurma('ABCD234O'), false, 'O se confunde com 0');
  assert.equal(isTokenTurma('ABCD2341'), false, '1 se confunde com I');
  assert.equal(isTokenTurma('abcd2345'), false, 'guardado sempre em maiúsculas');
  assert.equal(isTokenTurma(12345678), false);
});
