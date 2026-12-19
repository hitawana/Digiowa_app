import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dataDDMMAAAAValida, lerCodigoPessoal, lerDataNascimento, montarCodigoPessoal } from './codigo-pessoal.ts';

test('código pessoal: sigla + número + DDMMAAAA, tolerante ao que o aluno digita', () => {
  assert.equal(montarCodigoPessoal('jdi', 12, '05032012'), 'JDI1205032012');
  assert.deepEqual(lerCodigoPessoal('jdi 12 05/03/2012'), { sigla: 'JDI', numero: 12, nascimento: '05032012', canonico: 'JDI1205032012' });
  assert.equal(lerCodigoPessoal('JDI01205032012')?.canonico, 'JDI1205032012', 'zero à esquerda no número não muda o código');
  assert.equal(lerCodigoPessoal('JDI-7-31122011')?.numero, 7);
  assert.equal(lerCodigoPessoal('t2a 3 01012012', 'T2A')?.canonico, 'T2A301012012', 'sigla da turma com dígito');
  assert.equal(lerCodigoPessoal('INT301012012', 'JDI'), null, 'sigla de outra turma');
});

test('código pessoal: recusa formato e data impossíveis', () => {
  assert.equal(lerCodigoPessoal('1205032012'), null, 'sem sigla');
  assert.equal(lerCodigoPessoal('JDI05032012'), null, 'sem número');
  assert.equal(lerCodigoPessoal('JDI1231022012'), null, '31/02 não existe');
  assert.equal(lerCodigoPessoal('JDI005032012'), null, 'número 0');
  assert.equal(dataDDMMAAAAValida('29022012'), true);
  assert.equal(dataDDMMAAAAValida('29022013'), false);
  assert.equal(dataDDMMAAAAValida('01011899'), false);
  assert.equal(dataDDMMAAAAValida('01012030', new Date('2026-12-18')), false, 'data no futuro');
});

test('data de nascimento como o Administrativo digita', () => {
  assert.equal(lerDataNascimento('5/3/2012'), '05032012');
  assert.equal(lerDataNascimento('05-03-2012'), '05032012');
  assert.equal(lerDataNascimento('05032012'), '05032012');
  assert.equal(lerDataNascimento('5032012'), null);
  assert.equal(lerDataNascimento('2012-03-05'), null, 'só dia, mês e ano nessa ordem');
  assert.equal(lerDataNascimento('31/04/2012'), null);
});
