import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';

import { corrigirNoAparelho, isTokenTurma, lerPacoteDoAluno, serializarPacote, type BaixarPacoteCommand, type Modulo } from '@digiowa/contract';

import { criarApp, LOGIN_BLOQUEIO_MIN, LOGIN_MAX_FALHAS, TOKEN_MAX_FALHAS } from './app.ts';
import { emitirToken, hashSenha } from './auth.ts';
import { bancoEmbutido, type Banco } from './db/banco.ts';
import { migrar, MIGRACOES } from './db/migracoes.ts';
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
/** Token da turma JDI 2026 (muda no teste do token novo). */
let tokenTurma = '';
const loginAluno = (codigo: string, token = tokenTurma) => req('POST', '/aluno/login', { token, codigo });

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
  assert.deepEqual(await migrar(banco), ['001_inicial', '002_perfis', '003_acompanhamento', '004_tentativas_login', '005_token_turma', '006_codigo_pessoal', '007_sessao_professor', '008_pacote_aluno']);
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
  assert.ok(isTokenTurma(t.body.token), 'a turma nasce com o token');
  tokenTurma = t.body.token;
  assert.equal(t.body.token_versao, 1);
  const a = await req('POST', `/admin/turmas/${turmaId}/alunos`, { alunos: [{ numero: 12, nome: 'Ana', nascimento: '05/03/2012' }, { numero: 13, nome: 'Bruno', nascimento: '14/07/2011' }] }, tokenAdmin);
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

test('aluno entra com token da turma + código pessoal e registra o aparelho', async () => {
  assert.equal((await req('POST', '/aluno/login', { turma: 'JDI 2026', matricula: 'JDI-12' })).status, 400, 'turma + matrícula não entra mais');
  // Tela 1: só o token; a resposta traz a sigla para as instruções.
  assert.deepEqual((await req('POST', '/aluno/turma', { token: `${tokenTurma.slice(0, 4).toLowerCase()}-${tokenTurma.slice(4)}` })).body, { turma: { codigo: 'JDI 2026', prefixo: 'JDI' } });
  assert.equal((await req('POST', '/aluno/turma', { token: 'abc' })).status, 400);
  // Tela 2: formato errado não conta como tentativa; número fora da lista responde igual a código errado.
  assert.equal((await loginAluno('JDI 12')).status, 400);
  assert.equal((await loginAluno('INT1205032012')).status, 400, 'sigla de outra turma');
  assert.equal((await loginAluno('JDI9905032012')).status, 401);
  assert.equal((await loginAluno('JDI1206032012')).status, 401);
  const r = await loginAluno('jdi 12 05/03/2012');
  assert.equal(r.status, 200);
  const [hash] = await banco.query<{ codigo_hash: string }>("SELECT codigo_hash FROM alunos WHERE matricula = 'JDI-12'");
  assert.ok(!hash.codigo_hash.includes('2012'), 'a data não fica aberta no banco');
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
  // 7.8: download só com sessão; o professor recebe a versão dele, com os bytes exatos.
  assert.equal((await app.request('/pacotes/lpoo-2-3/1.json')).status, 401, 'sem token não baixa');
  const baixado = await app.request('/pacotes/lpoo-2-3/1.json', { headers: { Authorization: `Bearer ${tokenProf}` } });
  assert.equal(await baixado.text(), pacote, 'download do professor devolve os bytes exatos');
  assert.equal(baixado.headers.get('Cache-Control'), 'no-store', 'sem cache público: a resposta depende de quem pede');
  const doAluno = await app.request('/pacotes/lpoo-2-3/1.json', { headers: { Authorization: `Bearer ${tokenAluno}` } });
  assert.equal(doAluno.status, 404, 'aluno não baixa módulo que não foi liberado para a turma');
});

test('liberação gera o comando baixar_pacote v1, envia push e o aparelho busca o comando', async () => {
  const r = await req('POST', '/liberacoes', { turma_id: turmaId, modulo_id: 'lpoo-2-3', versao: 1 }, tokenProf);
  assert.equal(r.status, 201);
  assert.deepEqual([r.body.comandos, r.body.push_enviados], [1, 1]);
  assert.equal(pushes[0].to, 'ExponentPushToken[abc]');
  const cmds = (await req('GET', '/aparelhos/inst-1/comandos', undefined, tokenAluno)).body as BaixarPacoteCommand[];
  assert.equal(cmds.length, 1);
  assert.equal(cmds[0].pacote.url, 'http://10.0.2.2:3333/pacotes/lpoo-2-3/1.json');
  // 7.8: o comando aponta a versão do aluno, sem gabarito em claro.
  const texto = await (await app.request(cmds[0].pacote.url.replace('http://10.0.2.2:3333', ''), { headers: { Authorization: `Bearer ${tokenAluno}` } })).text();
  const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
  assert.equal(cmds[0].pacote.sha256, sha(texto));
  assert.equal(cmds[0].pacote.tamanho_bytes, Buffer.byteLength(texto, 'utf8'));
  assert.ok(lerPacoteDoAluno(texto, sha(texto), { id: 'lpoo-2-3', versao: 1, sha256: cmds[0].pacote.sha256 }).ok);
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
  // Sair invalida o token usado até ali; para voltar, token + código de novo.
  assert.equal((await req('POST', '/respostas', {}, tokenAluno)).status, 401);
  tokenAluno = (await loginAluno('JDI1205032012')).body.token;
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
  assert.equal((await req('POST', '/pacotes', texto, tokenProf)).status, 201);
  // 7.8: liberado, o aluno baixa a versão sem gabarito e a correção local pelo hash bate com a do servidor.
  assert.equal((await req('POST', '/liberacoes', { turma_id: turmaId, modulo_id: 'lpoo-2-3', versao: 2 }, tokenProf)).status, 201);
  const doAluno = await (await app.request('/pacotes/lpoo-2-3/2.json', { headers: { Authorization: `Bearer ${tokenAluno}` } })).text();
  const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
  const lido = lerPacoteDoAluno(doAluno, sha(doAluno), { id: 'lpoo-2-3', versao: 2, sha256: sha(doAluno) });
  assert.ok(lido.ok && !doAluno.includes('"push"'));
  if (lido.ok) {
    const [qm, qp] = lido.modulo.questoes as Parameters<typeof corrigirNoAparelho>[0][];
    assert.deepEqual(await corrigirNoAparelho(qm, 1, lido.modulo.sal, sha), { ok: true, gabarito: 1 });
    assert.equal((await corrigirNoAparelho(qp, ' PUSH ', lido.modulo.sal, sha)).ok, true);
    assert.equal((await corrigirNoAparelho(qp, 'pop', lido.modulo.sal, sha)).ok, false);
  }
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
  let bruno = (await loginAluno('JDI1314072011')).body.token;
  await req('POST', '/aparelhos', { instalacao: 'inst-2', plataforma: 'android', token_push: 'ExponentPushToken[bruno]' }, bruno);
  // Saiu da conta: o comando continua pendente, mas o aviso não sai.
  assert.equal((await req('POST', '/aluno/sair', { instalacao: 'inst-2' }, bruno)).status, 200);
  assert.equal((await req('POST', '/liberacoes/1/reenviar', undefined, tokenProf)).body.push_enviados, 0);
  assert.equal(pushes.filter((p) => p.to === 'ExponentPushToken[bruno]').length, 0);
  // Entrou de novo (Sair invalidou o token anterior), mas o token de push não vale mais na Expo.
  bruno = (await loginAluno('JDI1314072011')).body.token;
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

test('migração 005 dá token às turmas que já existiam', async () => {
  const b = await bancoEmbutido();
  try {
    await b.query('CREATE TABLE schema_migracoes (nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())');
    for (const m of MIGRACOES.filter((x) => x.nome < '005')) {
      for (const cmd of m.sql.split(';').map((x) => x.trim()).filter(Boolean)) await b.query(cmd);
      await b.query('INSERT INTO schema_migracoes (nome) VALUES ($1)', [m.nome]);
    }
    await b.query("INSERT INTO turmas (codigo, prefixo, vagas) VALUES ('A', 'A', 1), ('B', 'B', 1)");
    assert.deepEqual(await migrar(b), ['005_token_turma', '006_codigo_pessoal', '007_sessao_professor', '008_pacote_aluno']);
    const ts = await b.query<{ token_acesso: string; token_versao: number }>('SELECT token_acesso, token_versao FROM turmas ORDER BY id');
    assert.ok(ts.every((t) => isTokenTurma(t.token_acesso) && t.token_versao === 1));
    assert.notEqual(ts[0].token_acesso, ts[1].token_acesso);
    await assert.rejects(b.query("INSERT INTO turmas (codigo, prefixo, vagas) VALUES ('C', 'C', 1)"), 'token obrigatório depois da migração');
  } finally {
    await b.fechar();
  }
});

test('token da turma: professor vinculado vê; token novo só pelo administrativo, desloga a turma e mantém os dados', async () => {
  const visto = await req('GET', `/turmas/${turmaId}/token`, undefined, tokenProf);
  assert.equal(visto.status, 200);
  assert.ok(isTokenTurma(visto.body.token));
  assert.equal(visto.body.versao, 1);
  assert.equal((await req('GET', `/turmas/${turmaId}/token`, undefined, tokenAluno)).status, 403);
  assert.equal((await req('GET', '/turmas', undefined, tokenProf)).body.some((t: any) => 'token' in t || 'token_acesso' in t), false, 'token fora das listagens');
  // Turma sem vínculo com o professor: responde como inexistente.
  const outra = await req('POST', '/admin/turmas', { codigo: 'SEM 2026', prefixo: 'sem', vagas: 5 }, tokenAdmin);
  assert.equal((await req('GET', `/turmas/${outra.body.id}/token`, undefined, tokenProf)).status, 404);

  const respostasAntes = (await req('GET', `/turmas/${turmaId}/respostas`, undefined, tokenProf)).body.length;
  assert.equal((await req('POST', `/admin/turmas/${turmaId}/token`, undefined, tokenProf)).status, 403);
  const novo = await req('POST', `/admin/turmas/${turmaId}/token`, undefined, tokenAdmin);
  assert.equal(novo.status, 200);
  assert.equal(novo.body.versao, 2);
  assert.notEqual(novo.body.token, visto.body.token);
  assert.ok(novo.body.sessoes_encerradas >= 1);
  // Sessão antiga do aluno não vale mais, nem para registrar o aparelho de novo.
  const velho = await req('POST', '/aparelhos', { instalacao: 'inst-1', plataforma: 'android' }, tokenAluno);
  assert.equal(velho.status, 401);
  assert.match(velho.body.erro, /token novo/);
  const acesso = (await req('GET', `/turmas/${turmaId}/alunos`, undefined, tokenProf)).body;
  assert.equal(acesso.find((a: any) => a.matricula === 'JDI-12').acesso, 'deslogado');
  // Os dados continuam no servidor; quem entra de novo recebe a versão atual.
  assert.equal((await req('GET', `/turmas/${turmaId}/respostas`, undefined, tokenProf)).body.length, respostasAntes);
  assert.equal((await loginAluno('JDI1205032012', visto.body.token)).status, 404, 'token antigo não entra');
  tokenTurma = novo.body.token;
  const deNovo = await loginAluno('JDI1205032012');
  assert.equal((await req('POST', '/aparelhos', { instalacao: 'inst-1', plataforma: 'android' }, deNovo.body.token)).status, 201);
  assert.equal((await req('POST', '/admin/turmas/999/token', undefined, tokenAdmin)).status, 404);
});

test('código errado 4 vezes bloqueia só aquele aluno por 15 min; token sem versões não vale', async () => {
  for (let i = 1; i < LOGIN_MAX_FALHAS; i++) assert.equal((await loginAluno('JDI1301012000')).status, 401);
  const r = await loginAluno('JDI1301012000');
  assert.equal(r.status, 429);
  assert.equal(r.body.erro, `Muitas tentativas. Tente de novo em ${LOGIN_BLOQUEIO_MIN} min.`);
  assert.equal((await loginAluno('JDI1314072011')).status, 429, 'nem o código certo entra durante o bloqueio');
  assert.equal((await loginAluno('JDI1205032012')).status, 200, 'outro aluno da turma não é afetado');
  // Token emitido antes da 7.4 (sem versões) é recusado.
  const antigo = await emitirToken({ papel: 'aluno', id: 1, turma_id: turmaId } as never, 'teste');
  assert.equal((await req('POST', '/respostas', {}, antigo)).status, 401);
  await banco.query("DELETE FROM tentativas_login WHERE chave LIKE 'aluno:%'");
});

test('importação sem data não cria código; data inválida é recusada; token errado tem limite por rede', async () => {
  const sem = await req('POST', `/admin/turmas/${turmaId}/alunos`, { alunos: [{ numero: 14, nome: 'Caio' }] }, tokenAdmin);
  assert.equal(sem.body.find((a: any) => a.matricula === 'JDI-14').tem_codigo, false);
  assert.equal(sem.body.find((a: any) => a.matricula === 'JDI-12').tem_codigo, true, 'corrigir nome sem data mantém o código');
  assert.equal((await req('POST', `/admin/turmas/${turmaId}/alunos`, { alunos: [{ numero: 15, nome: 'Duda', nascimento: '31/02/2012' }] }, tokenAdmin)).status, 400);
  const ip = { 'x-forwarded-for': '203.0.113.9' };
  const tentar = () => app.request('/aluno/turma', { method: 'POST', headers: { 'Content-Type': 'application/json', ...ip }, body: JSON.stringify({ token: 'ZZZZ2222' }) });
  for (let i = 1; i < TOKEN_MAX_FALHAS; i++) assert.equal((await tentar()).status, 404);
  assert.equal((await tentar()).status, 429);
  assert.equal((await req('POST', '/aluno/turma', { token: tokenTurma })).status, 200, 'outro endereço não é afetado');
});

test('administrativo: desbloqueia professor e aluno, libera a rede e vê o token e o acesso dos alunos', async () => {
  // Professor bloqueado após 4 falhas; o Admin vê o bloqueio e libera antes dos 15 min.
  for (let i = 0; i < LOGIN_MAX_FALHAS; i++) await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'errada' });
  const bloq = (await req('GET', '/admin/professores', undefined, tokenAdmin)).body.find((p: any) => p.email === 'bloq@escola.test');
  assert.ok(bloq.bloqueado_ate, 'listagem mostra o bloqueio');
  assert.equal((await req('POST', `/admin/professores/${bloq.id}/desbloquear`, undefined, tokenProf)).status, 403, 'só o administrativo');
  assert.deepEqual((await req('POST', `/admin/professores/${bloq.id}/desbloquear`, undefined, tokenAdmin)).body, { desbloqueado: true });
  assert.equal((await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'senha-boa-123' })).status, 200);
  assert.equal((await req('POST', '/admin/professores/9999/desbloquear', undefined, tokenAdmin)).status, 404);

  // Aluno bloqueado pelo código errado: aparece na lista do Admin e é liberado.
  for (let i = 0; i < LOGIN_MAX_FALHAS; i++) await loginAluno('JDI1301012000');
  let lista: any[] = (await req('GET', `/admin/turmas/${turmaId}/alunos`, undefined, tokenAdmin)).body;
  const bruno = lista.find((a: any) => a.matricula === 'JDI-13');
  assert.ok(bruno.bloqueado_ate);
  assert.equal(bruno.tem_codigo, true);
  assert.ok(['ativo', 'deslogado', 'nunca_acessou'].includes(bruno.acesso));
  assert.equal(lista.find((a: any) => a.matricula === 'JDI-12').bloqueado_ate, null);
  assert.equal((await req('GET', `/admin/turmas/${turmaId}/alunos`, undefined, tokenProf)).status, 403);
  assert.deepEqual((await req('POST', `/admin/turmas/${turmaId}/alunos/JDI-13/desbloquear`, undefined, tokenAdmin)).body, { desbloqueado: true });
  assert.equal((await loginAluno('JDI1314072011')).status, 200);
  lista = (await req('GET', `/admin/turmas/${turmaId}/alunos`, undefined, tokenAdmin)).body;
  assert.equal(lista.find((a: any) => a.matricula === 'JDI-13').bloqueado_ate, null);
  assert.ok(lista.find((a: any) => a.matricula === 'JDI-13').ultimo_acesso_em, 'login atualiza o último acesso');
  assert.equal((await req('POST', `/admin/turmas/${turmaId}/alunos/JDI-99/desbloquear`, undefined, tokenAdmin)).status, 404);

  // Rede bloqueada pelo token errado (teste anterior): o Admin libera.
  assert.equal((await req('POST', '/admin/bloqueios/rede/liberar', undefined, tokenAdmin)).body.liberados, 1);
  const depois = await app.request('/aluno/turma', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.9' }, body: JSON.stringify({ token: tokenTurma }) });
  assert.equal(depois.status, 200);

  // Token da turma visto pelo Admin é o mesmo que o professor vê.
  const doAdmin = await req('GET', `/admin/turmas/${turmaId}/token`, undefined, tokenAdmin);
  assert.equal(doAdmin.status, 200);
  assert.equal(doAdmin.body.token, (await req('GET', `/turmas/${turmaId}/token`, undefined, tokenProf)).body.token);
  assert.equal((await req('GET', `/admin/turmas/${turmaId}/token`, undefined, tokenProf)).status, 403);
  assert.equal((await req('GET', '/admin/turmas/9999/token', undefined, tokenAdmin)).status, 404);
});

test('reset de senha pelo administrativo: senha antiga e sessão antiga deixam de valer', async () => {
  const [p] = (await req('GET', '/admin/professores', undefined, tokenAdmin)).body.filter((x: any) => x.email === 'bloq@escola.test');
  const antes = (await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'senha-boa-123' })).body.token;
  assert.equal((await req('GET', '/turmas', undefined, antes)).status, 200);
  for (let i = 0; i < LOGIN_MAX_FALHAS; i++) await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'errada' });
  assert.equal((await req('PUT', `/admin/professores/${p.id}/senha`, { senha: 'curta' }, tokenAdmin)).status, 400);
  assert.equal((await req('PUT', `/admin/professores/${p.id}/senha`, { senha: 'senha-nova-456' }, antes)).status, 403);
  assert.equal((await req('PUT', '/admin/professores/9999/senha', { senha: 'senha-nova-456' }, tokenAdmin)).status, 404);
  const r = await req('PUT', `/admin/professores/${p.id}/senha`, { senha: 'senha-nova-456' }, tokenAdmin);
  assert.deepEqual(r.body, { ok: true, nome: 'Bloq' });
  const encerrada = await req('GET', '/turmas', undefined, antes);
  assert.equal(encerrada.status, 401, 'sessão aberta com a senha antiga cai');
  assert.match(encerrada.body.erro, /senha foi trocada/);
  assert.equal((await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'senha-boa-123' })).status, 401, 'senha antiga não entra');
  assert.equal((await req('POST', '/professor/login', { email: 'bloq@escola.test', senha: 'senha-nova-456' })).status, 200, 'o reset também tira o bloqueio');
  assert.equal((await req('GET', '/turmas', undefined, tokenProf)).status, 200, 'outros professores não são afetados');
  const semVersao = await emitirToken({ papel: 'professor', id: profId } as never, 'teste');
  assert.equal((await req('GET', '/turmas', undefined, semVersao)).status, 401, 'token anterior à 7.6 não vale');
});
