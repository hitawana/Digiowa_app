import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import type { Modulo } from './dominio.ts';
import { corrigirNoAparelho, materialGabarito, paraModuloDoAluno, validarModuloAluno } from './gabarito.ts';
import { corrigir } from './professor.ts';

const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const SAL = '0f'.repeat(16);
const modulo: Modulo = {
  id: 'm', numero: '1.1', titulo: 'T', disciplinaId: 'd', objetivo: 'o', versao: 1, aula: null, laboratorio: null,
  questoes: [
    { id: 'q1', tipo: 'multipla', enunciado: 'e', opcoes: ['a', 'b', 'c'], gabarito: 2, explicacao: 'x' },
    { id: 'q2', tipo: 'pratica', enunciado: 'e', aceitas: ['Fila FIFO', 'fila'], gabaritoTexto: 'Fila (FIFO)', explicacao: 'x' },
    { id: 'q3', tipo: 'foto', enunciado: 'e', criterio: 'c', explicacao: 'x' },
  ],
};
const aluno = paraModuloDoAluno(modulo, SAL, sha);

test('versão do aluno não leva o gabarito em claro e passa na validação', () => {
  const txt = JSON.stringify(aluno);
  assert.ok(!txt.includes('"gabarito"') && !txt.includes('aceitas"') && !txt.includes('gabaritoTexto') && !txt.includes('Fila FIFO'));
  assert.equal(validarModuloAluno(aluno).ok, true);
  assert.equal(validarModuloAluno(modulo).ok, false, 'versão do professor não é versão do aluno');
  assert.equal(validarModuloAluno({ ...aluno, sal: 'curto' }).ok, false);
});

test('o hash depende do sal, da questão e da resposta normalizada', () => {
  assert.equal(materialGabarito(SAL, 'q2', '  FILA   fifo '), materialGabarito(SAL, 'q2', 'fila fifo'));
  assert.notEqual(sha(materialGabarito(SAL, 'q1', 2)), sha(materialGabarito('1a'.repeat(16), 'q1', 2)));
  assert.notEqual(sha(materialGabarito(SAL, 'q1', 2)), sha(materialGabarito(SAL, 'qX', 2)));
});

test('correção no aparelho com hash dá o mesmo resultado da correção do servidor', async () => {
  const respostas: Record<string, number | string> = { q1: 2, q2: ' fila  FIFO ' };
  const oficial = corrigir(modulo.questoes, respostas);
  const [m, p] = aluno.questoes as any[];
  const c1 = await corrigirNoAparelho(m, respostas.q1, SAL, sha);
  const c2 = await corrigirNoAparelho(p, respostas.q2, SAL, sha);
  assert.deepEqual([c1.ok, c2.ok], [oficial.itens.q1 === 'certa', oficial.itens.q2 === 'certa']);
  assert.equal(c1.gabarito, 2, 'a múltipla mostra a opção certa (limite assumido do hash)');
  assert.equal((await corrigirNoAparelho(m, 0, SAL, sha)).ok, false);
  assert.equal((await corrigirNoAparelho(p, 'pilha', SAL, sha)).ok, false);
  assert.equal((await corrigirNoAparelho(modulo.questoes[0] as any, 2, undefined, sha)).ok, true, 'fixture com gabarito em claro');
});
