import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';

import { serializarPacote, type BaixarPacoteCommand, type Modulo } from '@digiowa/contract';

import { criarApp } from './app.ts';
import { hashSenha } from './auth.ts';
import { bancoEmbutido, type Banco } from './db/banco.ts';
import { migrar } from './db/migracoes.ts';
import type { MensagemPush } from './push.ts';

// Integração com Postgres de teste (PGlite em memória): cada execução começa do zero.
let banco: Banco;
let app: ReturnType<typeof criarApp>;
const pushes: MensagemPush[] = [];
let tokenProf = '';
let tokenAluno = '';
let turmaId = 0;

const modulo: Modulo = {
  id: 'lpoo-2-3', numero: '2.3', titulo: 'Estruturas de dados', disciplinaId: 'lpoo', objetivo: 'Pilha e fila', versao: 1,
  aula: { unidades: [{ titulo: 'Pilha', texto: 'LIFO' }] }, questoes: [], laboratorio: null,
};
const pacote = serializarPacote(modulo);

const req = async (metodo: string, url: string, corpo?: unknown, token?: string) => {
  const res = await app.request(url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo === undefined ? undefined : typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
};

before(async () => {
  banco = await bancoEmbutido();
  assert.deepEqual(await migrar(banco), ['001_inicial']);
  assert.deepEqual(await migrar(banco), [], 'migração não roda duas vezes');
  await banco.query("INSERT INTO professores (email, nome, senha_hash) VALUES ('prof@escola.test', 'Prof', $1)", [hashSenha('senha-certa')]);
  app = criarApp({ banco, segredo: 'teste', urlPublica: 'http://10.0.2.2:3333', push: { enviar: async (m) => (pushes.push(...m), m.map(() => ({ ok: true as const }))) } });
});
after(() => banco.fechar());

test('professor entra só com a senha certa', async () => {
  assert.equal((await req('POST', '/professor/login', { email: 'prof@escola.test', senha: 'errada' })).status, 401);
  const r = await req('POST', '/professor/login', { email: 'PROF@escola.test', senha: 'senha-certa' });
  assert.equal(r.status, 200);
  tokenProf = r.body.token;
});

test('cadastra turma e alunos; rotas do professor exigem token', async () => {
  assert.equal((await req('POST', '/turmas', { codigo: 'JDI 2026', prefixo: 'jdi', vagas: 40 })).status, 401);
  const t = await req('POST', '/turmas', { codigo: 'JDI 2026', prefixo: 'jdi', vagas: 40 }, tokenProf);
  assert.equal(t.status, 201);
  turmaId = t.body.id;
  const a = await req('POST', `/turmas/${turmaId}/alunos`, { alunos: [{ numero: 12, nome: 'Ana' }, { numero: 13, nome: 'Bruno' }] }, tokenProf);
  assert.deepEqual(a.body.map((x: any) => x.matricula), ['JDI-12', 'JDI-13']);
});

test('aluno entra por turma e matrícula e registra o aparelho', async () => {
  assert.equal((await req('POST', '/aluno/login', { turma: 'JDI 2026', matricula: 'JDI-99' })).status, 404);
  const r = await req('POST', '/aluno/login', { turma: 'jdi 2026', matricula: 'jdi-12' });
  assert.equal(r.status, 200);
  assert.equal(r.body.aluno.nome, 'Ana');
  tokenAluno = r.body.token;
  assert.equal((await req('POST', '/aparelhos', { instalacao: 'inst-1', plataforma: 'android', token_push: 'ExponentPushToken[abc]' }, tokenAluno)).status, 201);
  assert.equal((await req('POST', '/turmas', { codigo: 'X', prefixo: 'X', vagas: 1 }, tokenAluno)).status, 403);
});

test('upload calcula o hash, rejeita conteúdo inválido e versão repetida com outro conteúdo', async () => {
  const r = await req('POST', '/pacotes', pacote, tokenProf);
  assert.equal(r.status, 201);
  assert.equal(r.body.sha256, createHash('sha256').update(pacote).digest('hex'));
  assert.equal((await req('POST', '/pacotes', pacote, tokenProf)).status, 200, 'mesmo conteúdo é idempotente');
  const outro = serializarPacote({ ...modulo, titulo: 'Outro título' });
  assert.equal((await req('POST', '/pacotes', outro, tokenProf)).status, 409);
  const invalido = serializarPacote({ ...modulo, id: 'x', aula: null });
  assert.equal((await req('POST', '/pacotes', invalido, tokenProf)).status, 422);
  const baixado = await app.request('/pacotes/lpoo-2-3/1.json');
  assert.equal(await baixado.text(), pacote, 'download devolve os bytes exatos');
});

test('liberação gera o comando baixar_pacote v1, envia push e o aparelho busca o comando', async () => {
  const r = await req('POST', '/liberacoes', { turma_id: turmaId, modulo_id: 'lpoo-2-3', versao: 1 }, tokenProf);
  assert.equal(r.status, 201);
  assert.deepEqual([r.body.comandos, r.body.push_enviados], [1, 1]);
  assert.equal(pushes[0].to, 'ExponentPushToken[abc]');
  const cmds = (await req('GET', '/aparelhos/inst-1/comandos', undefined, tokenAluno)).body as BaixarPacoteCommand[];
  assert.equal(cmds.length, 1);
  assert.equal(cmds[0].pacote.url, 'http://10.0.2.2:3333/pacotes/lpoo-2-3/1.json');
  assert.equal(cmds[0].pacote.sha256, createHash('sha256').update(pacote).digest('hex'));
  assert.deepEqual(pushes[0].data, { ...cmds[0] });
});

test('recibo do aparelho aparece para o professor; reenvio só para quem não terminou', async () => {
  const [cmd] = (await req('GET', '/aparelhos/inst-1/comandos', undefined, tokenAluno)).body as BaixarPacoteCommand[];
  assert.equal((await req('POST', `/comandos/${cmd.id_comando}/recibo`, { estado: 'verificando' }, tokenAluno)).status, 200);
  assert.equal((await req('POST', '/liberacoes/1/reenviar', undefined, tokenProf)).body.push_enviados, 1);
  await req('POST', `/comandos/${cmd.id_comando}/recibo`, { estado: 'disponivel' }, tokenAluno);
  const recibos = (await req('GET', '/liberacoes/1/recibos', undefined, tokenProf)).body;
  assert.deepEqual([recibos[0].matricula, recibos[0].estado], ['JDI-12', 'disponivel']);
  assert.equal((await req('POST', '/liberacoes/1/reenviar', undefined, tokenProf)).body.push_enviados, 0);
  assert.equal((await req('GET', '/aparelhos/inst-1/comandos', undefined, tokenAluno)).body.length, 0);
});

test('respostas sincronizam de forma idempotente e só do próprio aluno', async () => {
  const r = { versao_contrato: 1, id_envio: 'p1', aluno: { turma: 'JDI 2026', matricula: 'JDI-12' }, modulo: { id: 'lpoo-2-3', versao: 1 }, tipo: 'questao', respostas: { q1: 1 }, finalizada: false, criado_em: '2026-12-12T10:00:00Z' };
  assert.equal((await req('POST', '/respostas', r, tokenAluno)).status, 201);
  assert.equal((await req('POST', '/respostas', { ...r, respostas: { q1: 2 }, finalizada: true }, tokenAluno)).status, 200);
  assert.equal((await req('POST', '/respostas', { ...r, id_envio: 'p2', aluno: { turma: 'JDI 2026', matricula: 'JDI-13' } }, tokenAluno)).status, 403);
  const lista = (await req('GET', `/turmas/${turmaId}/respostas`, undefined, tokenProf)).body;
  assert.equal(lista.length, 1);
  assert.deepEqual([lista[0].respostas, lista[0].finalizada], [{ q1: 2 }, true]);
});
