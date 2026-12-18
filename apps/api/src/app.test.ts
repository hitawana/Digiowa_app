import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';

import { serializarPacote, type BaixarPacoteCommand, type Modulo } from '@digiowa/contract';

import { criarApp, LOGIN_BLOQUEIO_MIN, LOGIN_MAX_FALHAS } from './app.ts';
import { hashSenha } from './auth.ts';
import { bancoEmbutido, type Banco } from './db/banco.ts';
import { migrar } from './db/migracoes.ts';
import type { MensagemPush } from './push.ts';

// Integração com Postgres de teste (PGlite em memória): cada execução começa do zero.
let banco: Banco;
let app: ReturnType<typeof criarApp>;
const pushes: MensagemPush[] = [];
/** Resposta do Expo Push falso: null = ok. */
let erroPush: string | null = null;
let tokenAdmin = '';
let tokenProf = '';
let tokenAluno = '';
let profId = 0;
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
  assert.deepEqual(await migrar(banco), ['001_inicial', '002_perfis', '003_acompanhamento', '004_tentativas_login']);
  assert.deepEqual(await migrar(banco), [], 'migração não roda duas vezes');
  await banco.query("INSERT INTO administradores (email, nome, senha_hash) VALUES ('admin@escola.test', 'Adm', $1)", [hashSenha('senha-admin')]);
  app = criarApp({ banco, segredo: 'teste', urlPublica: 'http://10.0.2.2:3333', push: { enviar: async (m) => (pushes.push(...m), m.map(() => (erroPush ? { ok: false as const, erro: erroPush } : { ok: true as const }))) } });
});
after(() => banco.fechar());

test('administrativo entra com e-mail e senha e cadastra o professor', async () => {
  assert.equal((await req('POST', '/admin/login', { email: 'admin@escola.test', senha: 'errada' })).status, 401);
  const r = await req('POST', '/admin/login', { email: 'ADMIN@escola.test', senha: 'senha-admin' });
  assert.equal(r.status, 200);
  tokenAdmin = r.body.token;
  const p = await req('POST', '/admin/professores', { email: 'prof@escola.test', nome: 'Prof', senha: 'senha-certa' }, tokenAdmin);
  assert.equal(p.status, 201);
  profId = p.body.id;
  assert.equal((await req('POST', '/admin/professores', { email: 'prof@escola.test', nome: 'Prof', senha: 'senha-certa' }, tokenAdmin)).status, 409);
});

test('professor entra só com a senha certa', async () => {
  assert.equal((await req('POST', '/professor/login', { email: 'prof@escola.test', senha: 'errada' })).status, 401);
  const r = await req('POST', '/professor/login', { email: 'PROF@escola.test', senha: 'senha-certa' });
  assert.equal(r.status, 200);
  tokenProf = r.body.token;
});

test('4 falhas seguidas bloqueiam o login do professor por 15 min; a senha certa só vale depois', async () => {
  assert.equal(LOGIN_MAX_FALHAS, 4);
  assert.equal(LOGIN_BLOQUEIO_MIN, 15);
  assert.equal((await req('POST', '/admin/professores', { email: 'bloq@escola.test', nome: 'Bloq', senha: 'senha-boa-123' }, tokenAdmin)).status, 201);
  for (let i = 1; i < LOGIN_MAX_FALHAS; i++) assert.equal((await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'errada' })).status, 401, `falha ${i}`);
  const quarta = await app.request('/professor/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'BLOQ@escola.test', senha: 'errada' }) });
  assert.equal(quarta.status, 429, 'a 4ª falha bloqueia (e-mail normalizado)');
  assert.equal(quarta.headers.get('Retry-After'), String(LOGIN_BLOQUEIO_MIN * 60));
  const bloqueado = await app.request('/professor/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'bloq@escola.test', senha: 'senha-boa-123' }) });
  assert.equal(bloqueado.status, 429, 'bloqueado mesmo com a senha certa');
  assert.ok(Number(bloqueado.headers.get('Retry-After')) > 14 * 60);
  assert.match(((await bloqueado.json()) as { erro: string }).erro, /Tente de novo em 15 min/);
  // Passado o bloqueio, a senha certa entra e zera a contagem.
  await banco.query("UPDATE tentativas_login SET bloqueado_ate = now() - interval '1 second' WHERE chave = 'professor:bloq@escola.test'");
  assert.equal((await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'senha-boa-123' })).status, 200);
  assert.equal((await banco.query("SELECT 1 FROM tentativas_login WHERE chave = 'professor:bloq@escola.test'")).length, 0);
});

test('falhas antigas não somam; administrativo e e-mail inexistente também têm limite', async () => {
  for (let i = 0; i < 3; i++) await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'errada' });
  await banco.query("UPDATE tentativas_login SET atualizado_em = now() - interval '16 minutes' WHERE chave = 'professor:bloq@escola.test'");
  assert.equal((await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'errada' })).status, 401, 'a contagem recomeçou');
  assert.equal((await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'senha-boa-123' })).status, 200);
  // Conta inexistente: mesma resposta e mesmo limite (não revela quem existe).
  for (let i = 1; i < LOGIN_MAX_FALHAS; i++) assert.equal((await req('POST', '/admin/login', { email: 'ninguem@escola.test', senha: 'x' })).status, 401);
  assert.equal((await req('POST', '/admin/login', { email: 'ninguem@escola.test', senha: 'x' })).status, 429);
  // A chave separa os papéis: o bloqueio do admin não trava o login de professor com o mesmo e-mail.
  assert.equal((await req('POST', '/professor/login', { email: 'ninguem@escola.test', senha: 'x' })).status, 401);
});

test('cabeçalhos de segurança, sem cache e corpo acima do limite recusado', async () => {
  const r = await app.request('/health');
  assert.equal(r.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.ok(r.headers.get('X-Frame-Options'));
  assert.equal(r.headers.get('Cache-Control'), 'no-store');
  const grande = 'x'.repeat(200 * 1024);
  assert.equal((await req('POST', '/professor/login', { email: 'prof@escola.test', senha: grande })).status, 413);
  assert.equal((await req('POST', '/pacotes', 'x'.repeat(7 * 1024 * 1024), tokenProf)).status, 413);
});

test('só o administrativo cadastra turma e alunos; o professor só vê a turma depois do vínculo', async () => {
  assert.equal((await req('POST', '/admin/turmas', { codigo: 'JDI 2026', prefixo: 'jdi', vagas: 40 })).status, 401);
  assert.equal((await req('POST', '/admin/turmas', { codigo: 'JDI 2026', prefixo: 'jdi', vagas: 40 }, tokenProf)).status, 403);
  assert.equal((await req('POST', '/turmas', { codigo: 'JDI 2026', prefixo: 'jdi', vagas: 40 }, tokenProf)).status, 404, 'rota antiga do professor saiu');
  const t = await req('POST', '/admin/turmas', { codigo: 'JDI 2026', prefixo: 'jdi', vagas: 40 }, tokenAdmin);
  assert.equal(t.status, 201);
  turmaId = t.body.id;
  const a = await req('POST', `/admin/turmas/${turmaId}/alunos`, { alunos: [{ numero: 12, nome: 'Ana' }, { numero: 13, nome: 'Bruno' }] }, tokenAdmin);
  assert.deepEqual(a.body.map((x: any) => x.matricula), ['JDI-12', 'JDI-13']);
  // Sem vínculo: a turma não aparece e as rotas da turma respondem como inexistente.
  assert.deepEqual((await req('GET', '/turmas', undefined, tokenProf)).body, []);
  assert.equal((await req('GET', `/turmas/${turmaId}/alunos`, undefined, tokenProf)).status, 404);
  assert.equal((await req('POST', '/admin/vinculos', { professor_id: profId, turma_id: turmaId }, tokenProf)).status, 403);
  assert.equal((await req('POST', '/admin/vinculos', { professor_id: profId, turma_id: turmaId }, tokenAdmin)).status, 201);
  // Segunda turma: 1 professor com N turmas.
  const t2 = await req('POST', '/admin/turmas', { codigo: 'INT 2026', prefixo: 'int', vagas: 30 }, tokenAdmin);
  await req('POST', '/admin/vinculos', { professor_id: profId, turma_id: t2.body.id }, tokenAdmin);
  assert.deepEqual((await req('GET', '/turmas', undefined, tokenProf)).body.map((x: any) => x.codigo), ['INT 2026', 'JDI 2026']);
  const profs = (await req('GET', '/admin/professores', undefined, tokenAdmin)).body;
  assert.deepEqual(profs.find((x: any) => x.email === 'prof@escola.test').turmas, ['INT 2026', 'JDI 2026']);
});

test('aluno entra por turma e matrícula e registra o aparelho', async () => {
  assert.equal((await req('POST', '/aluno/login', { turma: 'JDI 2026', matricula: 'JDI-99' })).status, 404);
  const r = await req('POST', '/aluno/login', { turma: 'jdi 2026', matricula: 'jdi-12' });
  assert.equal(r.status, 200);
  assert.equal(r.body.aluno.nome, 'Ana');
  tokenAluno = r.body.token;
  assert.equal((await req('POST', '/aparelhos', { instalacao: 'inst-1', plataforma: 'android', token_push: 'ExponentPushToken[abc]' }, tokenAluno)).status, 201);
  assert.equal((await req('POST', '/admin/turmas', { codigo: 'X', prefixo: 'X', vagas: 1 }, tokenAluno)).status, 403);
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
  assert.deepEqual([pushes[0].title, pushes[0].body, pushes[0].channelId], ['Módulo novo disponível', 'Estruturas de dados', 'modulos']);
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

test('painel da turma: contagens por estado, acesso do aluno e lista de pacotes', async () => {
  const [lib] = (await req('GET', `/turmas/${turmaId}/liberacoes`, undefined, tokenProf)).body;
  assert.equal(lib.modulo_id, 'lpoo-2-3');
  assert.deepEqual(lib.contagens, { recebido: 1, baixado: 0, enviado: 0, deslogado: 0, nunca_acessou: 1 });
  const alunos = (await req('GET', `/liberacoes/${lib.id}/alunos`, undefined, tokenProf)).body;
  assert.deepEqual(alunos.map((a: any) => [a.matricula, a.acesso, a.estado]), [['JDI-12', 'ativo', 'recebido'], ['JDI-13', 'nunca_acessou', 'nunca_acessou']]);
  assert.equal((await req('POST', '/aluno/sair', { instalacao: 'inst-1' }, tokenAluno)).status, 200);
  const lista = (await req('GET', `/turmas/${turmaId}/alunos`, undefined, tokenProf)).body;
  assert.deepEqual(lista.map((a: any) => a.acesso), ['deslogado', 'nunca_acessou'], 'já acessou e saiu x nunca acessou');
  const pacotes = (await req('GET', '/pacotes', undefined, tokenProf)).body;
  assert.deepEqual(pacotes.map((p: any) => [p.modulo_id, p.versao]), [['lpoo-2-3', 1]]);
  assert.equal((await req('GET', '/pacotes', undefined, tokenAluno)).status, 403);
});

test('nota calculada no servidor; foto fica pendente até a avaliação do professor', async () => {
  // Pacote com questão de foto (aceita no contrato desde a etapa 5.4).
  const conteudo = {
    ...modulo, versao: 2,
    questoes: [
      { id: 'q1', tipo: 'multipla', enunciado: 'Pilha?', opcoes: ['FIFO', 'LIFO'], gabarito: 1, explicacao: 'LIFO.' },
      { id: 'q2', tipo: 'pratica', enunciado: 'Operação de inserir?', aceitas: ['push'], gabaritoTexto: 'push', explicacao: 'push.' },
      { id: 'q3', tipo: 'foto', enunciado: 'Foto do desenho da pilha.', criterio: 'Topo marcado.', explicacao: 'Topo.' },
    ],
  };
  const texto = JSON.stringify({ manifesto: { formato: 1, modulo_id: 'lpoo-2-3', versao: 2 }, conteudo });
  await banco.query('INSERT INTO pacotes (modulo_id, versao, titulo, sha256, tamanho_bytes, conteudo, enviado_por) VALUES ($1, 2, $2, $3, $4, $5, $6)', [
    'lpoo-2-3', modulo.titulo, createHash('sha256').update(texto).digest('hex'), texto.length, texto, profId,
  ]);
  const r = { versao_contrato: 1, id_envio: 'n1', aluno: { turma: 'JDI 2026', matricula: 'JDI-12' }, modulo: { id: 'lpoo-2-3', versao: 2 }, tipo: 'questao', respostas: { q1: 1, q2: ' PUSH ', q3: 'data:image/jpeg;base64,AAAA' }, finalizada: true, criado_em: '2026-12-14T10:00:00Z' };
  assert.equal((await req('POST', '/respostas', { ...r, respostas: { ...r.respostas, q3: 'foto-1.jpg' } }, tokenAluno)).status, 422, 'foto precisa ser imagem em data URL');
  const env = await req('POST', '/respostas', r, tokenAluno);
  assert.deepEqual([env.body.nota.acertos, env.body.nota.total, env.body.nota.pendentes, env.body.nota.itens.q3], [2, 3, 1, 'pendente']);
  assert.equal((await req('PUT', '/respostas/n1/avaliacoes/q1', { resultado: 'certa' }, tokenProf)).status, 422, 'múltipla usa o gabarito');
  assert.equal((await req('PUT', '/respostas/n1/avaliacoes/q3', { resultado: 'talvez' }, tokenProf)).status, 400);
  assert.equal((await req('PUT', '/respostas/n1/avaliacoes/q3', { resultado: 'certa' }, tokenAluno)).status, 403);
  const av = await req('PUT', '/respostas/n1/avaliacoes/q3', { resultado: 'certa' }, tokenProf);
  assert.deepEqual([av.status, av.body.acertos, av.body.pendentes], [200, 3, 0]);
  assert.equal((await req('POST', '/respostas', r, tokenAluno)).body.nota.acertos, 3, 'reenvio da fila mantém a avaliação');
  const ficha = (await req('GET', `/turmas/${turmaId}/alunos/jdi-12`, undefined, tokenProf)).body;
  assert.equal(ficha.aluno.acesso, 'deslogado');
  assert.deepEqual(ficha.respostas.find((x: any) => x.id_envio === 'n1').avaliacoes, { q3: 'certa' });
});

test('sem o vínculo o professor perde o acesso à turma', async () => {
  assert.equal((await req('DELETE', `/admin/vinculos/${profId}/${turmaId}`, undefined, tokenAdmin)).status, 200);
  assert.equal((await req('GET', `/turmas/${turmaId}/respostas`, undefined, tokenProf)).status, 404);
  assert.equal((await req('GET', '/liberacoes/1/recibos', undefined, tokenProf)).body.length, 0);
});

// Por último: registra um 2º aparelho na turma, o que mudaria as contagens dos testes anteriores.
test('push só vai para aparelho com sessão ativa; DeviceNotRegistered apaga o token', async () => {
  await req('POST', '/admin/vinculos', { professor_id: profId, turma_id: turmaId }, tokenAdmin); // o teste anterior desfez o vínculo
  const bruno = (await req('POST', '/aluno/login', { turma: 'JDI 2026', matricula: 'JDI-13' })).body.token;
  await req('POST', '/aparelhos', { instalacao: 'inst-2', plataforma: 'android', token_push: 'ExponentPushToken[bruno]' }, bruno);
  // Saiu da conta: o comando continua pendente, mas o aviso não sai.
  assert.equal((await req('POST', '/aluno/sair', { instalacao: 'inst-2' }, bruno)).status, 200);
  assert.equal((await req('POST', '/liberacoes/1/reenviar', undefined, tokenProf)).body.push_enviados, 0);
  assert.equal(pushes.filter((p) => p.to === 'ExponentPushToken[bruno]').length, 0);
  // Entrou de novo, mas o token não vale mais na Expo.
  await req('POST', '/aparelhos', { instalacao: 'inst-2', plataforma: 'android', token_push: 'ExponentPushToken[bruno]' }, bruno);
  erroPush = 'DeviceNotRegistered';
  try {
    assert.equal((await req('POST', '/liberacoes/1/reenviar', undefined, tokenProf)).body.push_enviados, 0);
  } finally {
    erroPush = null;
  }
  const [ap] = await banco.query<{ token_push: string | null }>("SELECT token_push FROM aparelhos WHERE instalacao = 'inst-2'");
  assert.equal(ap.token_push, null);
});
