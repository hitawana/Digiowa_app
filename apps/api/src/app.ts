import { createHash } from 'node:crypto';

import {
  isRespostaEnviada,
  lerPacote,
  PUSH_CONTRACT_VERSION,
  type BaixarPacoteCommand,
  type CommandState,
} from '@digiowa/contract';
import { Hono } from 'hono';

import { conferirSenha, emitirToken, exigir, type Sessao } from './auth.ts';
import type { Banco } from './db/banco.ts';
import type { EnviadorPush } from './push.ts';

export interface Config {
  banco: Banco;
  /** Segredo dos tokens (JWT HS256). */
  segredo: string;
  push: EnviadorPush;
  /** Endereço público da API, usado na URL do pacote dentro do comando. */
  urlPublica: string;
}

const ESTADOS: CommandState[] = ['recebido', 'baixando', 'verificando', 'disponivel', 'falhou'];
const sha256 = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');
const texto = (v: unknown, max = 200): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

type Env = { Variables: { sessao: Sessao } };

export function criarApp({ banco: db, segredo, push, urlPublica }: Config) {
  const app = new Hono<Env>();
  const prof = exigir('professor', segredo);
  const aluno = exigir('aluno', segredo);
  const sessao = (c: { get: (k: 'sessao') => Sessao }) => c.get('sessao');

  app.onError((e, c) => {
    console.error(e);
    return c.json({ erro: 'Erro interno.' }, 500);
  });

  app.get('/health', async (c) => {
    await db.query('SELECT 1');
    return c.json({ status: 'ok', versao_contrato: PUSH_CONTRACT_VERSION });
  });

  // --- Autenticação ---------------------------------------------------------
  app.post('/professor/login', async (c) => {
    const { email, senha } = await c.req.json().catch(() => ({}));
    if (!texto(email) || !texto(senha)) return c.json({ erro: 'Informe e-mail e senha.' }, 400);
    const [p] = await db.query<{ id: number; nome: string; senha_hash: string }>('SELECT id, nome, senha_hash FROM professores WHERE email = $1', [email.trim().toLowerCase()]);
    if (!p || !conferirSenha(senha, p.senha_hash)) return c.json({ erro: 'E-mail ou senha incorretos.' }, 401);
    return c.json({ token: await emitirToken({ papel: 'professor', id: Number(p.id) }, segredo, 1), nome: p.nome });
  });

  // Aluno entra com o código da turma e a matrícula da lista do professor (sem senha, como no app).
  app.post('/aluno/login', async (c) => {
    const { turma, matricula } = await c.req.json().catch(() => ({}));
    if (!texto(turma) || !texto(matricula)) return c.json({ erro: 'Informe turma e matrícula.' }, 400);
    const [t] = await db.query<{ id: number; codigo: string; prefixo: string; vagas: number }>('SELECT id, codigo, prefixo, vagas FROM turmas WHERE upper(codigo) = upper($1)', [turma.trim()]);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const [a] = await db.query<{ id: number; nome: string; matricula: string }>('SELECT id, nome, matricula FROM alunos WHERE turma_id = $1 AND upper(matricula) = upper($2)', [t.id, matricula.trim()]);
    if (!a) return c.json({ erro: 'Matrícula não está na lista da turma.' }, 404);
    const token = await emitirToken({ papel: 'aluno', id: Number(a.id), turma_id: Number(t.id) }, segredo);
    return c.json({ token, aluno: { nome: a.nome, matricula: a.matricula }, turma: { codigo: t.codigo, prefixo: t.prefixo, vagas: t.vagas } });
  });

  // --- Turmas e alunos (professor) -----------------------------------------
  const turmaDoProfessor = async (turmaId: string | undefined, profId: number) =>
    (await db.query<{ id: number; prefixo: string }>('SELECT id, prefixo FROM turmas WHERE id = $1 AND professor_id = $2', [Number(turmaId) || 0, profId]))[0];

  app.get('/turmas', prof, async (c) => {
    const rows = await db.query(
      `SELECT t.id, t.codigo, t.prefixo, t.vagas, count(a.id)::int AS alunos
       FROM turmas t LEFT JOIN alunos a ON a.turma_id = t.id WHERE t.professor_id = $1 GROUP BY t.id ORDER BY t.codigo`,
      [sessao(c).id],
    );
    return c.json(rows);
  });

  app.post('/turmas', prof, async (c) => {
    const { codigo, prefixo, vagas } = await c.req.json().catch(() => ({}));
    if (!texto(codigo, 40) || !texto(prefixo, 10) || !Number.isInteger(vagas) || vagas < 1) return c.json({ erro: 'Informe código, prefixo e vagas.' }, 400);
    const existe = await db.query('SELECT 1 FROM turmas WHERE upper(codigo) = upper($1)', [codigo.trim()]);
    if (existe.length) return c.json({ erro: 'Já existe turma com esse código.' }, 409);
    const [t] = await db.query('INSERT INTO turmas (codigo, prefixo, vagas, professor_id) VALUES ($1, $2, $3, $4) RETURNING id, codigo, prefixo, vagas', [
      codigo.trim(), prefixo.trim().toUpperCase(), vagas, sessao(c).id,
    ]);
    return c.json(t, 201);
  });

  app.post('/turmas/:id/alunos', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const { alunos } = await c.req.json().catch(() => ({}));
    if (!Array.isArray(alunos) || !alunos.length || !alunos.every((a) => Number.isInteger(a?.numero) && a.numero > 0 && texto(a?.nome, 120)))
      return c.json({ erro: 'Envie alunos: [{ numero, nome }].' }, 400);
    await db.transacao(async (tx) => {
      for (const a of alunos as { numero: number; nome: string }[]) {
        await tx.query(
          'INSERT INTO alunos (turma_id, matricula, nome) VALUES ($1, $2, $3) ON CONFLICT (turma_id, matricula) DO UPDATE SET nome = excluded.nome',
          [t.id, `${t.prefixo}-${a.numero}`, a.nome.trim()],
        );
      }
    });
    return c.json(await db.query('SELECT matricula, nome FROM alunos WHERE turma_id = $1 ORDER BY id', [t.id]), 201);
  });

  app.get('/turmas/:id/alunos', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    return c.json(await db.query('SELECT matricula, nome FROM alunos WHERE turma_id = $1 ORDER BY id', [t.id]));
  });

  // --- Pacotes ---------------------------------------------------------------
  // Upload: o corpo é o texto exato do pacote; o servidor calcula o SHA-256 e valida manifesto e conteúdo.
  app.post('/pacotes', prof, async (c) => {
    const corpo = await c.req.text();
    if (!corpo || corpo.length > 5_000_000) return c.json({ erro: 'Pacote vazio ou maior que 5 MB.' }, 400);
    let man: { modulo_id?: unknown; versao?: unknown };
    try {
      man = (JSON.parse(corpo) as { manifesto?: typeof man }).manifesto ?? {};
    } catch {
      return c.json({ erro: 'Pacote não é JSON.' }, 400);
    }
    if (!texto(man.modulo_id, 80) || !Number.isInteger(man.versao)) return c.json({ erro: 'Manifesto sem modulo_id ou versao.' }, 400);
    const hash = sha256(corpo);
    const lido = lerPacote(corpo, hash, { id: man.modulo_id, versao: man.versao as number, sha256: hash });
    if (!lido.ok) return c.json({ erro: lido.erro }, 422);
    const [antigo] = await db.query<{ sha256: string }>('SELECT sha256 FROM pacotes WHERE modulo_id = $1 AND versao = $2', [man.modulo_id, man.versao]);
    if (antigo && antigo.sha256 !== hash) return c.json({ erro: 'Essa versão já existe com outro conteúdo. Aumente a versão.' }, 409);
    if (!antigo) {
      await db.query('INSERT INTO pacotes (modulo_id, versao, titulo, sha256, tamanho_bytes, conteudo, enviado_por) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
        man.modulo_id, man.versao, lido.modulo.titulo, hash, Buffer.byteLength(corpo, 'utf8'), corpo, sessao(c).id,
      ]);
    }
    return c.json({ modulo_id: man.modulo_id, versao: man.versao, sha256: hash, tamanho_bytes: Buffer.byteLength(corpo, 'utf8') }, antigo ? 200 : 201);
  });

  // Download do pacote pelo aparelho (bytes exatos, conferidos pelo hash do comando).
  app.get('/pacotes/:modulo/:arquivo', async (c) => {
    const versao = Number(c.req.param('arquivo').replace(/\.json$/, ''));
    const [p] = await db.query<{ conteudo: string }>('SELECT conteudo FROM pacotes WHERE modulo_id = $1 AND versao = $2', [c.req.param('modulo'), versao || 0]);
    if (!p) return c.json({ erro: 'Pacote não encontrado.' }, 404);
    return c.body(p.conteudo, 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable' });
  });

  // --- Liberação, comandos e push --------------------------------------------
  const montarComando = (idComando: string, p: { modulo_id: string; versao: number; sha256: string; tamanho_bytes: number }, emitido: Date): BaixarPacoteCommand => ({
    versao_contrato: PUSH_CONTRACT_VERSION,
    comando: 'baixar_pacote',
    id_comando: idComando,
    modulo: { id: p.modulo_id, versao: p.versao },
    pacote: { url: `${urlPublica}/pacotes/${encodeURIComponent(p.modulo_id)}/${p.versao}.json`, tamanho_bytes: p.tamanho_bytes, sha256: p.sha256 },
    emitido_em: emitido.toISOString(),
  });

  /** Garante um comando por aparelho da turma para cada liberação (aparelhos novos recebem as antigas). */
  const gerarComandos = async (filtro: { liberacao_id?: number; aparelho_id?: number }) => {
    const rows = await db.query<{ liberacao_id: number; aparelho_id: number; modulo_id: string; versao: number; sha256: string; tamanho_bytes: number; criado_em: Date }>(
      `SELECT l.id AS liberacao_id, ap.id AS aparelho_id, p.modulo_id, p.versao, p.sha256, p.tamanho_bytes, l.criado_em
       FROM liberacoes l JOIN pacotes p ON p.id = l.pacote_id
       JOIN alunos a ON a.turma_id = l.turma_id JOIN aparelhos ap ON ap.aluno_id = a.id
       LEFT JOIN comandos c ON c.liberacao_id = l.id AND c.aparelho_id = ap.id
       WHERE c.id_comando IS NULL AND ($1::bigint IS NULL OR l.id = $1) AND ($2::bigint IS NULL OR ap.id = $2)`,
      [filtro.liberacao_id ?? null, filtro.aparelho_id ?? null],
    );
    for (const r of rows) {
      const id = `cmd_${r.liberacao_id}_${r.aparelho_id}`;
      await db.query('INSERT INTO comandos (id_comando, liberacao_id, aparelho_id, payload) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [
        id, r.liberacao_id, r.aparelho_id, JSON.stringify(montarComando(id, r, new Date(r.criado_em))),
      ]);
    }
  };

  /** Envia o push dos comandos ainda não disponíveis e guarda o resultado (recibo de entrega do push). */
  const enviarPush = async (liberacaoId: number) => {
    const pend = await db.query<{ id_comando: string; payload: BaixarPacoteCommand; token_push: string }>(
      `SELECT c.id_comando, c.payload, ap.token_push FROM comandos c JOIN aparelhos ap ON ap.id = c.aparelho_id
       WHERE c.liberacao_id = $1 AND c.estado <> 'disponivel' AND ap.token_push IS NOT NULL`,
      [liberacaoId],
    );
    const res = await push.enviar(pend.map((p) => ({ to: p.token_push, data: { ...p.payload } })));
    let enviados = 0;
    for (const [i, p] of pend.entries()) {
      const r = res[i] ?? { ok: false, erro: 'sem resposta' };
      if (r.ok) enviados += 1;
      await db.query(
        `UPDATE comandos SET tentativas_push = tentativas_push + 1, push_enviado_em = CASE WHEN $2 THEN now() ELSE push_enviado_em END, push_erro = $3, atualizado_em = now() WHERE id_comando = $1`,
        [p.id_comando, r.ok, r.ok ? null : r.erro],
      );
    }
    return enviados;
  };

  app.post('/liberacoes', prof, async (c) => {
    const { turma_id, modulo_id, versao } = await c.req.json().catch(() => ({}));
    const t = await turmaDoProfessor(String(turma_id), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const [p] = await db.query<{ id: number }>('SELECT id FROM pacotes WHERE modulo_id = $1 AND versao = $2', [modulo_id, versao]);
    if (!p) return c.json({ erro: 'Pacote não encontrado. Envie o pacote antes de liberar.' }, 404);
    const [l] = await db.query<{ id: number }>(
      'INSERT INTO liberacoes (turma_id, pacote_id) VALUES ($1, $2) ON CONFLICT (turma_id, pacote_id) DO UPDATE SET turma_id = excluded.turma_id RETURNING id',
      [t.id, p.id],
    );
    await gerarComandos({ liberacao_id: Number(l.id) });
    const [{ n }] = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM comandos WHERE liberacao_id = $1', [l.id]);
    const push_enviados = await enviarPush(Number(l.id));
    return c.json({ liberacao_id: Number(l.id), comandos: n, push_enviados }, 201);
  });

  app.post('/liberacoes/:id/reenviar', prof, async (c) => {
    const [l] = await db.query<{ id: number }>('SELECT l.id FROM liberacoes l JOIN turmas t ON t.id = l.turma_id WHERE l.id = $1 AND t.professor_id = $2', [Number(c.req.param('id')) || 0, sessao(c).id]);
    if (!l) return c.json({ erro: 'Liberação não encontrada.' }, 404);
    await gerarComandos({ liberacao_id: Number(l.id) });
    return c.json({ push_enviados: await enviarPush(Number(l.id)) });
  });

  // Recibos por aluno: estado do comando no aparelho e se o push saiu.
  app.get('/liberacoes/:id/recibos', prof, async (c) => {
    const rows = await db.query(
      `SELECT a.matricula, a.nome, c.estado, c.erro, c.push_enviado_em, c.push_erro, c.atualizado_em
       FROM comandos c JOIN aparelhos ap ON ap.id = c.aparelho_id JOIN alunos a ON a.id = ap.aluno_id
       JOIN liberacoes l ON l.id = c.liberacao_id JOIN turmas t ON t.id = l.turma_id
       WHERE l.id = $1 AND t.professor_id = $2 ORDER BY a.id`,
      [Number(c.req.param('id')) || 0, sessao(c).id],
    );
    return c.json(rows);
  });

  // --- Aparelho do aluno -----------------------------------------------------
  app.post('/aparelhos', aluno, async (c) => {
    const { instalacao, plataforma, token_push } = await c.req.json().catch(() => ({}));
    if (!texto(instalacao, 100) || !texto(plataforma, 20)) return c.json({ erro: 'Informe instalacao e plataforma.' }, 400);
    const [ap] = await db.query<{ id: number }>(
      `INSERT INTO aparelhos (aluno_id, instalacao, plataforma, token_push) VALUES ($1, $2, $3, $4)
       ON CONFLICT (instalacao) DO UPDATE SET aluno_id = excluded.aluno_id, plataforma = excluded.plataforma, token_push = COALESCE(excluded.token_push, aparelhos.token_push), atualizado_em = now()
       RETURNING id`,
      [sessao(c).id, instalacao, plataforma, texto(token_push, 300) ? token_push : null],
    );
    await gerarComandos({ aparelho_id: Number(ap.id) });
    return c.json({ id: Number(ap.id) }, 201);
  });

  const aparelhoDoAluno = async (instalacao: string | undefined, alunoId: number) =>
    (await db.query<{ id: number }>('SELECT id FROM aparelhos WHERE instalacao = $1 AND aluno_id = $2', [instalacao, alunoId]))[0];

  // Busca dos comandos pendentes: funciona sem push (o aparelho pergunta quando tem rede).
  app.get('/aparelhos/:instalacao/comandos', aluno, async (c) => {
    const ap = await aparelhoDoAluno(c.req.param('instalacao'), sessao(c).id);
    if (!ap) return c.json({ erro: 'Aparelho não registrado.' }, 404);
    await gerarComandos({ aparelho_id: Number(ap.id) });
    const rows = await db.query<{ payload: BaixarPacoteCommand }>("SELECT payload FROM comandos WHERE aparelho_id = $1 AND estado <> 'disponivel' ORDER BY id_comando", [ap.id]);
    return c.json(rows.map((r) => r.payload));
  });

  app.post('/comandos/:id/recibo', aluno, async (c) => {
    const { estado, erro } = await c.req.json().catch(() => ({}));
    if (!ESTADOS.includes(estado)) return c.json({ erro: 'Estado inválido.' }, 400);
    const r = await db.query(
      `UPDATE comandos c SET estado = $2, erro = $3, atualizado_em = now()
       FROM aparelhos ap WHERE c.id_comando = $1 AND ap.id = c.aparelho_id AND ap.aluno_id = $4 RETURNING c.id_comando`,
      [c.req.param('id'), estado, typeof erro === 'string' ? erro.slice(0, 300) : null, sessao(c).id],
    );
    if (!r.length) return c.json({ erro: 'Comando não encontrado.' }, 404);
    return c.json({ ok: true });
  });

  // --- Sincronização de respostas --------------------------------------------
  // Idempotente: o mesmo id_envio substitui a versão anterior (reenvio da fila não duplica).
  app.post('/respostas', aluno, async (c) => {
    const r = await c.req.json().catch(() => null);
    if (!isRespostaEnviada(r)) return c.json({ erro: 'Resposta fora do contrato.' }, 422);
    const s = sessao(c) as Extract<Sessao, { papel: 'aluno' }>;
    const [dono] = await db.query('SELECT 1 FROM alunos a JOIN turmas t ON t.id = a.turma_id WHERE a.id = $1 AND upper(t.codigo) = upper($2) AND upper(a.matricula) = upper($3)', [
      s.id, r.aluno.turma, r.aluno.matricula,
    ]);
    if (!dono) return c.json({ erro: 'Resposta de outro aluno.' }, 403);
    const [row] = await db.query<{ novo: boolean }>(
      `INSERT INTO respostas (id_envio, aluno_id, modulo_id, versao, tipo, respostas, finalizada, criado_em) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id_envio) DO UPDATE SET respostas = excluded.respostas, finalizada = excluded.finalizada, versao = excluded.versao, recebido_em = now()
       WHERE respostas.aluno_id = excluded.aluno_id
       RETURNING (xmax = 0) AS novo`,
      [r.id_envio, s.id, r.modulo.id, r.modulo.versao, r.tipo, JSON.stringify(r.respostas), r.finalizada, r.criado_em],
    );
    if (!row) return c.json({ erro: 'id_envio já usado por outro aluno.' }, 409);
    return c.json({ ok: true }, row.novo ? 201 : 200);
  });

  app.get('/turmas/:id/respostas', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    return c.json(
      await db.query(
        `SELECT a.matricula, a.nome, r.modulo_id, r.versao, r.tipo, r.respostas, r.finalizada, r.recebido_em
         FROM respostas r JOIN alunos a ON a.id = r.aluno_id WHERE a.turma_id = $1 ORDER BY r.recebido_em`,
        [t.id],
      ),
    );
  });

  return app;
}
