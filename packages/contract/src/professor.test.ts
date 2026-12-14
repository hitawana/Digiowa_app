import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validarModulo, type Modulo } from './dominio.ts';
import { corrigir, type QuestaoAvaliavel } from './professor.ts';

const questoes: QuestaoAvaliavel[] = [
  { id: 'q1', tipo: 'multipla', enunciado: 'Qual?', opcoes: ['A', 'B'], gabarito: 1, explicacao: 'B.' },
  { id: 'q2', tipo: 'pratica', enunciado: 'Quanto?', aceitas: ['50 mA'], gabaritoTexto: '50 mA', explicacao: '12/240.' },
  { id: 'q3', tipo: 'foto', enunciado: 'Foto do circuito.', criterio: 'Circuito em série.', explicacao: 'Um caminho só.' },
];

test('nota pelo gabarito; foto fica pendente até a avaliação do professor', () => {
  const r = corrigir(questoes, { q1: 1, q2: ' 50  MA ', q3: 'foto-1.jpg' });
  assert.deepEqual([r.acertos, r.total, r.pendentes], [2, 3, 1]);
  assert.equal(r.itens.q3, 'pendente');
  const avaliada = corrigir(questoes, { q1: 0, q3: 'foto-1.jpg' }, { q3: 'certa' });
  assert.deepEqual(avaliada.itens, { q1: 'errada', q2: 'sem_resposta', q3: 'certa' });
  assert.deepEqual([avaliada.acertos, avaliada.pendentes], [1, 0]);
});

test('imagem da Aula: base64 com descrição e posição válida', () => {
  const m: Modulo = {
    id: 'x', numero: '1.1', titulo: 'T', disciplinaId: 'd', objetivo: 'o', versao: 1, questoes: [], laboratorio: null,
    aula: { unidades: [{ titulo: 'U', texto: 'Texto', imagem: { dados: 'data:image/jpeg;base64,AAAA', descricao: 'Placa-mãe', posicao: 'antes_do_texto' } }] },
  };
  assert.equal(validarModulo(m).ok, true);
  const semDescricao = { ...m, aula: { unidades: [{ ...m.aula!.unidades[0], imagem: { dados: 'data:image/jpeg;base64,AAAA', descricao: ' ', posicao: 'depois_do_esquema' } }] } };
  const r = validarModulo(semDescricao);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.erros.length, 2, 'sem descrição e depois de um esquema que não existe');
});
