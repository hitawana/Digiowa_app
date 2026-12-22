import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { aposFalha, criarTrava, enviarFila, esperaAposFalhas, processarComando, transicionar } from './sincronizacao.ts';
import { isRespostaEnviada, serializarPacote, serializarPacoteDoAluno } from './pacote.ts';
import { paraModuloDoAluno, type ModuloAluno } from './gabarito.ts';
import type { BaixarPacoteCommand, CommandState } from './push.ts';
import type { Modulo } from './dominio.ts';

const sha = async (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const modulo: Modulo = {
  id: 'm-1', numero: '1.1', titulo: 'Módulo', disciplinaId: 'd', objetivo: 'o', versao: 2,
  aula: { unidades: [{ titulo: 'U', texto: 'T' }] }, questoes: [], laboratorio: null,
};
// O aparelho baixa a versão do aluno (7.8); a do professor é recusada.
const shaSync = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const texto = serializarPacoteDoAluno(paraModuloDoAluno(modulo, 'ab'.repeat(16), shaSync));
const comando = async (url = 'http://10.0.2.2:8787/pacotes/m-1.json'): Promise<BaixarPacoteCommand> => ({
  versao_contrato: 1, comando: 'baixar_pacote', id_comando: 'c1', modulo: { id: 'm-1', versao: 2 },
  pacote: { url, tamanho_bytes: texto.length, sha256: await sha(texto) }, emitido_em: '2026-12-12T10:00:00Z',
});
const rodar = async (baixar: () => Promise<string>, estado: CommandState = 'recebido') => {
  const passos: string[] = [];
  const guardados: ModuloAluno[] = [];
  const fim = await processarComando(await comando(), estado, {
    baixar, sha256: sha, guardar: (m) => void guardados.push(m), aoMudar: (e, f) => passos.push(f ? `${e}:${f.motivo}` : e),
  });
  return { fim, passos, guardados };
};

test('máquina de estados só aceita as transições do plano', () => {
  assert.equal(transicionar('recebido', 'iniciar'), 'baixando');
  assert.equal(transicionar('baixando', 'baixado'), 'verificando');
  assert.equal(transicionar('verificando', 'verificado'), 'disponivel');
  assert.equal(transicionar('verificando', 'erro'), 'falhou');
  assert.equal(transicionar('falhou', 'iniciar'), 'baixando');
  assert.equal(transicionar('recebido', 'verificado'), null);
  assert.equal(transicionar('disponivel', 'iniciar'), null);
});

test('pacote íntegro termina em disponivel e é guardado', async () => {
  const r = await rodar(async () => texto);
  assert.equal(r.fim, 'disponivel');
  assert.deepEqual(r.passos, ['baixando', 'verificando', 'disponivel']);
  assert.equal(r.guardados[0].id, 'm-1');
});

test('pacote corrompido termina em falhou e não é guardado', async () => {
  const r = await rodar(async () => texto.replace('Módulo', 'Modulo'));
  assert.equal(r.fim, 'falhou');
  assert.deepEqual(r.passos, ['baixando', 'verificando', 'falhou:pacote']);
  assert.equal(r.guardados.length, 0);
});

test('pacote do professor (gabarito em claro) não é aceito pelo aparelho do aluno', async () => {
  const doProfessor = serializarPacote({ ...modulo, questoes: [{ id: 'q', tipo: 'multipla', enunciado: 'e', opcoes: ['a', 'b'], gabarito: 1, explicacao: 'x' }] });
  const cmd = { ...(await comando()), pacote: { url: 'u', tamanho_bytes: doProfessor.length, sha256: await sha(doProfessor) } };
  const passos: string[] = [];
  const fim = await processarComando(cmd, 'recebido', { baixar: async () => doProfessor, sha256: sha, guardar: () => {}, aoMudar: (e, f) => passos.push(f ? `${e}:${f.motivo}` : e) });
  assert.equal(fim, 'falhou');
  assert.deepEqual(passos, ['baixando', 'verificando', 'falhou:pacote']);
});

test('queda de rede no download falha por rede e pode tentar de novo', async () => {
  const r = await rodar(async () => { throw new Error('offline'); });
  assert.deepEqual(r.passos, ['baixando', 'falhou:rede']);
  assert.equal((await rodar(async () => texto, 'falhou')).fim, 'disponivel');
});

test('fila envia a mais antiga primeiro e para na primeira falha', async () => {
  const itens = [
    { id: 'b', criadoEm: 2, tentativas: 0, proximaEm: 0 },
    { id: 'a', criadoEm: 1, tentativas: 0, proximaEm: 0 },
    { id: 'c', criadoEm: 3, tentativas: 0, proximaEm: 0 },
  ];
  const enviados: string[] = [];
  const falhos: { id: string; tentativas: number; proximaEm: number }[] = [];
  const r = await enviarFila(itens, {
    enviar: async (i) => { if (i.id === 'b') throw new Error('caiu'); },
    enviado: (i) => enviados.push(i.id),
    falhou: (i) => falhos.push(i),
  }, 1000);
  assert.deepEqual(enviados, ['a']);
  assert.deepEqual(r, { enviados: 1, falhou: true });
  assert.equal(falhos[0].id, 'b');
  assert.equal(falhos[0].tentativas, 1);
  assert.equal(falhos[0].proximaEm, 1000 + 5000);
});

test('nova tentativa espera mais a cada falha, até 5 minutos', () => {
  assert.deepEqual([1, 2, 3].map(esperaAposFalhas), [5000, 10000, 20000]);
  assert.equal(esperaAposFalhas(20), 300000);
  assert.equal(aposFalha({ id: 'x', criadoEm: 0, tentativas: 2, proximaEm: 0 }, 0).proximaEm, 20000);
});

test('trava ignora o segundo toque enquanto o envio roda (D4)', async () => {
  const trava = criarTrava();
  let liberar!: () => void;
  const primeiro = trava.executar(() => new Promise<string>((r) => (liberar = () => r('ok'))));
  assert.equal(await trava.executar(async () => 'segundo'), null);
  liberar();
  assert.equal(await primeiro, 'ok');
  assert.equal(trava.ocupada, false);
});

test('valida a resposta enviada', () => {
  const r = { versao_contrato: 1, id_envio: 'e1', aluno: { turma: 'JDI 2026', matricula: 'JDI-12' }, modulo: { id: 'm-1', versao: 2 }, tipo: 'questao', respostas: { q1: 1, q2: 'texto' }, finalizada: true, criado_em: 'x' };
  assert.equal(isRespostaEnviada(r), true);
  assert.equal(isRespostaEnviada({ ...r, respostas: { q1: null } }), false);
});
