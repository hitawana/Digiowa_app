import { createHash } from 'node:crypto';

import {
  corrigir,
  isTokenTurma,
  lerCodigoPessoal,
  lerDataNascimento,
  montarCodigoPessoal,
  normalizarTokenTurma,
  fotoDaRespostaValida,
  isAvaliacao,
  isRespostaEnviada,
  lerPacote,
  PUSH_CONTRACT_VERSION,
  type AcessoAluno,
  type Avaliacao,
  type BaixarPacoteCommand,
  type CommandState,
  type Correcao,
  type EstadoNaLiberacao,
  type QuestaoAvaliavel,
  type TokenDaTurma,
} from '@digiowa/contract';
import { Hono, type Context, type Next } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';

import { conferirSenha, emitirToken, exigir, gerarTokenTurma, hashSenha, papelDoToken as lerPapel, type Sessao } from './auth.ts';
import type { Banco } from './db/banco.ts';
import { versaoDoAluno } from './db/migracoes.ts';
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

/** Acesso do aluno `a` (alias da tabela alunos) calculado no banco. */
const ACESSO = `CASE WHEN a.primeiro_acesso_em IS NULL THEN 'nunca_acessou'
  WHEN EXISTS (SELECT 1 FROM aparelhos ap WHERE ap.aluno_id = a.id AND ap.sessao_ativa AND (ap.sessao_expira_em IS NULL OR ap.sessao_expira_em > now())) THEN 'ativo'
  ELSE 'deslogado' END`;

type Env = { Variables: { sessao: Sessao } };

/** Login (Professor, Administrativo e código do aluno): falhas seguidas que bloqueiam e duração do bloqueio. */
export const LOGIN_MAX_FALHAS = 4;
/**
 * Token da turma errado, por endereço de rede: limite mais alto, porque uma sala inteira costuma
 * sair pelo mesmo IP da escola (com 4, um aluno errando travaria a turma).
 */
export const TOKEN_MAX_FALHAS = 20;
export const LOGIN_BLOQUEIO_MIN = 15;
/** Hash de uma senha qualquer: e-mail inexistente custa o mesmo tempo que senha errada. */
const HASH_FALSO = hashSenha('conta-inexistente');

/** Tamanho máximo do corpo por rota (bytes). O pacote e a resposta com foto são os únicos grandes. */
const KB = 1024;
const limiteDoCorpo = (metodo: string, caminho: string) =>
  metodo === 'POST' && caminho === '/pacotes' ? 6 * KB * KB : metodo === 'POST' && caminho === '/respostas' ? 2 * KB * KB : 100 * KB;

export function criarApp({ banco: db, segredo, push, urlPublica }: Config) {
  const app = new Hono<Env>();
  const admin = exigir('admin', segredo);
  const profJwt = exigir('professor', segredo);
  const alunoJwt = exigir('aluno', segredo);
  const sessao = (c: { get: (k: 'sessao') => Sessao }) => c.get('sessao');
  /**
   * Aluno: além do JWT, a versão do token da turma e a da sessão do aluno têm de ser as atuais.
   * Token novo da turma (7.3) ou Sair (7.4) sobem a versão; token sem as versões (anterior à 7.4) não vale.
   */
  const aluno = async (c: Context<Env>, next: Next) => {
    let barrado: Response | undefined;
    const r = await alunoJwt(c, async () => {
      const s = sessao(c) as Extract<Sessao, { papel: 'aluno' }>;
      const [v] = await db.query<{ token_versao: number; sessao_versao: number }>(
        'SELECT t.token_versao, a.sessao_versao FROM alunos a JOIN turmas t ON t.id = a.turma_id WHERE a.id = $1 AND t.id = $2',
        [s.id, s.turma_id],
      );
      if (!v || Number(v.token_versao) !== s.token_versao) {
        barrado = c.json({ erro: 'Sessão encerrada: a turma tem um token novo. Entre de novo.' }, 401);
        return;
      }
      if (Number(v.sessao_versao) !== s.sessao_versao) {
        barrado = c.json({ erro: 'Sessão encerrada. Entre de novo.' }, 401);
        return;
      }
      await next();
    });
    return barrado ?? r;
  };
  /** Professor: além do JWT, a versão da sessão tem de ser a atual (reset de senha pelo Administrativo, 7.6). */
  const prof = async (c: Context<Env>, next: Next) => {
    let barrado: Response | undefined;
    const r = await profJwt(c, async () => {
      const s = sessao(c) as Extract<Sessao, { papel: 'professor' }>;
      const [v] = await db.query<{ sessao_versao: number }>('SELECT sessao_versao FROM professores WHERE id = $1', [s.id]);
      if (!v || Number(v.sessao_versao) !== s.sessao_versao) {
        barrado = c.json({ erro: 'Sessão encerrada: a senha foi trocada. Entre de novo.' }, 401);
        return;
      }
      await next();
    });
    return barrado ?? r;
  };
  /** Token da turma ainda não usado (o espaço é grande; a conferência evita a colisão rara). */
  const novoTokenTurma = async (tx: Banco = db) => {
    for (;;) {
      const token = gerarTokenTurma();
      if (!(await tx.query('SELECT 1 FROM turmas WHERE token_acesso = $1', [token])).length) return token;
    }
  };

  /** Questões do pacote publicado (texto guardado no banco), para a correção no servidor. */
  const questoesDoPacote = async (moduloId: string, versao: number): Promise<QuestaoAvaliavel[] | null> => {
    const [p] = await db.query<{ conteudo: string }>('SELECT conteudo FROM pacotes WHERE modulo_id = $1 AND versao = $2', [moduloId, versao]);
    if (!p) return null;
    const q = (JSON.parse(p.conteudo) as { conteudo?: { questoes?: unknown } }).conteudo?.questoes;
    return Array.isArray(q) ? (q as QuestaoAvaliavel[]) : null;
  };

  app.onError((e, c) => {
    console.error(e);
    return c.json({ erro: 'Erro interno.' }, 500);
  });

  // Cabeçalhos de segurança (nosniff, X-Frame-Options, Referrer-Policy, HSTS quando houver HTTPS)
  // e nenhuma resposta guardada em cache: quase todas carregam token ou dados de alunos.
  app.use(secureHeaders());
  app.use(async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });
  // Corpo grande é recusado antes de ser lido inteiro.
  app.use((c, next) =>
    bodyLimit({
      maxSize: limiteDoCorpo(c.req.method, c.req.path),
      onError: (c) => c.json({ erro: 'Conteúdo maior que o permitido.' }, 413),
    })(c, next),
  );

  app.get('/health', async (c) => {
    await db.query('SELECT 1');
    return c.json({ status: 'ok', versao_contrato: PUSH_CONTRACT_VERSION });
  });

  // --- Autenticação ---------------------------------------------------------
  // Professor e Administrativo entram com e-mail e senha; o token vale 1 dia.
  // LOGIN_MAX_FALHAS falhas seguidas (num intervalo de LOGIN_BLOQUEIO_MIN) bloqueiam a conta por
  // LOGIN_BLOQUEIO_MIN minutos. O bloqueio é temporário para ninguém travar a conta de outra pessoa
  // de propósito, e vale também para e-mail inexistente (não revela quais contas existem).
  /** Bloqueio ativo da chave: resposta 429 com Retry-After, ou null. */
  const bloqueada = async (c: Context, chave: string) => {
    const [b] = await db.query<{ segundos: number }>(
      'SELECT CEIL(EXTRACT(EPOCH FROM bloqueado_ate - now()))::int AS segundos FROM tentativas_login WHERE chave = $1 AND bloqueado_ate > now()',
      [chave],
    );
    if (!b) return null;
    c.header('Retry-After', String(b.segundos));
    return c.json({ erro: `Muitas tentativas. Tente de novo em ${Math.max(1, Math.ceil(b.segundos / 60))} min.` }, 429);
  };
  /** Soma uma falha (falha antiga, fora da janela, recomeça a contagem); na última, bloqueia e responde 429. */
  const falhou = async (c: Context, chave: string, maxFalhas: number) => {
    const [t] = await db.query<{ falhas: number }>(
      `INSERT INTO tentativas_login (chave, falhas, atualizado_em) VALUES ($1, 1, now())
       ON CONFLICT (chave) DO UPDATE SET
         falhas = CASE WHEN tentativas_login.atualizado_em < now() - make_interval(mins => $2) THEN 1 ELSE tentativas_login.falhas + 1 END,
         bloqueado_ate = NULL, atualizado_em = now()
       RETURNING falhas`,
      [chave, LOGIN_BLOQUEIO_MIN],
    );
    if (t.falhas < maxFalhas) return null;
    await db.query('UPDATE tentativas_login SET falhas = 0, bloqueado_ate = now() + make_interval(mins => $2) WHERE chave = $1', [chave, LOGIN_BLOQUEIO_MIN]);
    c.header('Retry-After', String(LOGIN_BLOQUEIO_MIN * 60));
    return c.json({ erro: `Muitas tentativas. Tente de novo em ${LOGIN_BLOQUEIO_MIN} min.` }, 429);
  };
  const acertou = (chave: string) => db.query('DELETE FROM tentativas_login WHERE chave = $1', [chave]);
  /** Endereço de quem chama (proxy primeiro); nos testes não há socket. */
  const ipDe = (c: Context) =>
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress ||
    'local';

  const loginPorSenha = (tabela: 'professores' | 'administradores', papel: 'professor' | 'admin') => async (c: Context) => {
    const { email, senha } = await c.req.json().catch(() => ({}));
    if (!texto(email) || !texto(senha)) return c.json({ erro: 'Informe e-mail e senha.' }, 400);
    const emailNorm = email.trim().toLowerCase();
    const chave = `${papel}:${emailNorm}`;
    const bloqueio = await bloqueada(c, chave);
    if (bloqueio) return bloqueio;
    const colunas = tabela === 'professores' ? 'id, nome, senha_hash, sessao_versao' : 'id, nome, senha_hash';
    const [p] = await db.query<{ id: number; nome: string; senha_hash: string; sessao_versao?: number }>(`SELECT ${colunas} FROM ${tabela} WHERE email = $1`, [emailNorm]);
    const certa = conferirSenha(senha, p?.senha_hash ?? HASH_FALSO);
    if (!p || !certa) return (await falhou(c, chave, LOGIN_MAX_FALHAS)) ?? c.json({ erro: 'E-mail ou senha incorretos.' }, 401);
    await acertou(chave);
    const s: Sessao = papel === 'professor' ? { papel, id: Number(p.id), sessao_versao: Number(p.sessao_versao) } : { papel, id: Number(p.id) };
    return c.json({ token: await emitirToken(s, segredo, 1), nome: p.nome });
  };
  app.post('/professor/login', loginPorSenha('professores', 'professor'));
  app.post('/admin/login', loginPorSenha('administradores', 'admin'));

  // --- Aluno: token da turma (tela 1) e código pessoal (tela 2) ---------------
  type TurmaDoToken = { id: number; codigo: string; prefixo: string; vagas: number; token_versao: number };
  /** Confere o token da turma com limite por endereço de rede; devolve a turma ou a resposta de erro. */
  const turmaPeloToken = async (c: Context, token: unknown): Promise<TurmaDoToken | Response> => {
    if (typeof token !== 'string' || !isTokenTurma(normalizarTokenTurma(token)))
      return c.json({ erro: 'Token da turma: 8 letras e números, como o professor passou.' }, 400);
    const chave = `token:${ipDe(c)}`;
    const bloqueio = await bloqueada(c, chave);
    if (bloqueio) return bloqueio;
    const [t] = await db.query<TurmaDoToken>('SELECT id, codigo, prefixo, vagas, token_versao FROM turmas WHERE token_acesso = $1', [normalizarTokenTurma(token)]);
    if (!t) return (await falhou(c, chave, TOKEN_MAX_FALHAS)) ?? c.json({ erro: 'Token da turma não encontrado. Confira com o professor.' }, 404);
    return t;
  };

  // Tela 1: o aluno digita o token; a resposta diz a turma e a sigla (para as instruções da tela 2).
  app.post('/aluno/turma', async (c) => {
    const { token } = await c.req.json().catch(() => ({}));
    const t = await turmaPeloToken(c, token);
    if (t instanceof Response) return t;
    return c.json({ turma: { codigo: t.codigo, prefixo: t.prefixo } });
  });

  // Tela 2: token + código pessoal (sigla + número + DDMMAAAA). 4 erros no mesmo número da turma
  // bloqueiam por 15 min. Número fora da lista ou sem código cadastrado responde igual a código errado.
  app.post('/aluno/login', async (c) => {
    const { token, codigo } = await c.req.json().catch(() => ({}));
    const t = await turmaPeloToken(c, token);
    if (t instanceof Response) return t;
    const lido = typeof codigo === 'string' ? lerCodigoPessoal(codigo, t.prefixo) : null;
    if (!lido) return c.json({ erro: `Código: ${t.prefixo} + número da chamada + data de nascimento (DDMMAAAA).` }, 400);
    const matricula = `${t.prefixo}-${lido.numero}`;
    const chave = `aluno:${t.id}:${matricula}`;
    const bloqueio = await bloqueada(c, chave);
    if (bloqueio) return bloqueio;
    const [a] = await db.query<{ id: number; nome: string; matricula: string; codigo_hash: string | null; sessao_versao: number }>(
      'SELECT id, nome, matricula, codigo_hash, sessao_versao FROM alunos WHERE turma_id = $1 AND matricula = $2',
      [t.id, matricula],
    );
    const certo = conferirSenha(lido.canonico, a?.codigo_hash ?? HASH_FALSO);
    if (!a || !a.codigo_hash || !certo) return (await falhou(c, chave, LOGIN_MAX_FALHAS)) ?? c.json({ erro: 'Código não confere. Confira com o professor.' }, 401);
    await acertou(chave);
    await db.query('UPDATE alunos SET primeiro_acesso_em = COALESCE(primeiro_acesso_em, now()), ultimo_acesso_em = now() WHERE id = $1', [a.id]);
    const jwt = await emitirToken(
      { papel: 'aluno', id: Number(a.id), turma_id: Number(t.id), token_versao: Number(t.token_versao), sessao_versao: Number(a.sessao_versao) },
      segredo,
    );
    return c.json({ token: jwt, aluno: { nome: a.nome, matricula: a.matricula }, turma: { codigo: t.codigo, prefixo: t.prefixo, vagas: t.vagas } });
  });

  // --- Cadastro (Administrativo) --------------------------------------------
  const turmaPorId = async (turmaId: string | undefined) =>
    (await db.query<{ id: number; prefixo: string }>('SELECT id, prefixo FROM turmas WHERE id = $1', [Number(turmaId) || 0]))[0];

  app.get('/admin/professores', admin, async (c) =>
    c.json(
      await db.query(
        `SELECT p.id, p.email, p.nome, coalesce(array_agg(t.codigo ORDER BY t.codigo) FILTER (WHERE t.id IS NOT NULL), '{}') AS turmas,
                (SELECT tl.bloqueado_ate FROM tentativas_login tl WHERE tl.chave = 'professor:' || p.email AND tl.bloqueado_ate > now()) AS bloqueado_ate
         FROM professores p LEFT JOIN professor_turma pt ON pt.professor_id = p.id LEFT JOIN turmas t ON t.id = pt.turma_id
         GROUP BY p.id ORDER BY p.nome`,
      ),
    ),
  );

  app.post('/admin/professores', admin, async (c) => {
    const { email, nome, senha } = await c.req.json().catch(() => ({}));
    if (!texto(email, 120) || !email.includes('@') || !texto(nome, 120) || typeof senha !== 'string' || senha.length < 8)
      return c.json({ erro: 'Informe e-mail, nome e senha (mínimo 8 caracteres).' }, 400);
    const existe = await db.query('SELECT 1 FROM professores WHERE email = $1', [email.trim().toLowerCase()]);
    if (existe.length) return c.json({ erro: 'Já existe professor com esse e-mail.' }, 409);
    const [p] = await db.query('INSERT INTO professores (email, nome, senha_hash) VALUES ($1, $2, $3) RETURNING id, email, nome', [
      email.trim().toLowerCase(), nome.trim(), hashSenha(senha),
    ]);
    return c.json(p, 201);
  });

  // --- Apoio à autenticação (7.6) ---------------------------------------------
  const professorPorId = async (id: string | undefined) =>
    (await db.query<{ id: number; email: string; nome: string }>('SELECT id, email, nome FROM professores WHERE id = $1', [Number(id) || 0]))[0];

  // Reset de senha: o professor procura o responsável. A senha nova encerra as sessões abertas
  // (versão da sessão sobe) e tira o bloqueio de login, se houver.
  app.put('/admin/professores/:id/senha', admin, async (c) => {
    const p = await professorPorId(c.req.param('id'));
    if (!p) return c.json({ erro: 'Professor não encontrado.' }, 404);
    const { senha } = await c.req.json().catch(() => ({}));
    if (typeof senha !== 'string' || senha.length < 8 || senha.length > 200) return c.json({ erro: 'Informe a senha nova (mínimo 8 caracteres).' }, 400);
    await db.transacao(async (tx) => {
      await tx.query('UPDATE professores SET senha_hash = $2, sessao_versao = sessao_versao + 1 WHERE id = $1', [p.id, hashSenha(senha)]);
      await tx.query('DELETE FROM tentativas_login WHERE chave = $1', [`professor:${p.email}`]);
    });
    return c.json({ ok: true, nome: p.nome });
  });

  // Desbloqueio antes dos 15 min (o bloqueio de alguém que errou de propósito trava a conta de outro).
  app.post('/admin/professores/:id/desbloquear', admin, async (c) => {
    const p = await professorPorId(c.req.param('id'));
    if (!p) return c.json({ erro: 'Professor não encontrado.' }, 404);
    const r = await db.query('DELETE FROM tentativas_login WHERE chave = $1 RETURNING chave', [`professor:${p.email}`]);
    return c.json({ desbloqueado: r.length > 0 });
  });

  // Token errado repetido bloqueia o endereço de rede (a escola costuma sair por um IP só): libera todos.
  app.post('/admin/bloqueios/rede/liberar', admin, async (c) => {
    const r = await db.query("DELETE FROM tentativas_login WHERE chave LIKE 'token:%' AND bloqueado_ate > now() RETURNING chave");
    return c.json({ liberados: r.length });
  });

  app.get('/admin/turmas', admin, async (c) =>
    c.json(
      await db.query(
        `SELECT t.id, t.codigo, t.prefixo, t.vagas,
                (SELECT count(*)::int FROM alunos a WHERE a.turma_id = t.id) AS alunos,
                coalesce((SELECT array_agg(pt.professor_id ORDER BY pt.professor_id) FROM professor_turma pt WHERE pt.turma_id = t.id), '{}') AS professores
         FROM turmas t ORDER BY t.codigo`,
      ),
    ),
  );

  app.post('/admin/turmas', admin, async (c) => {
    const { codigo, prefixo, vagas } = await c.req.json().catch(() => ({}));
    if (!texto(codigo, 40) || !texto(prefixo, 10) || !Number.isInteger(vagas) || vagas < 1) return c.json({ erro: 'Informe código, prefixo e vagas.' }, 400);
    const existe = await db.query('SELECT 1 FROM turmas WHERE upper(codigo) = upper($1)', [codigo.trim()]);
    if (existe.length) return c.json({ erro: 'Já existe turma com esse código.' }, 409);
    // O token da turma nasce com ela; o Administrativo recebe na resposta e o Professor vê no menu da turma.
    const [t] = await db.query(
      'INSERT INTO turmas (codigo, prefixo, vagas, token_acesso) VALUES ($1, $2, $3, $4) RETURNING id, codigo, prefixo, vagas, token_acesso AS token, token_versao',
      [codigo.trim(), prefixo.trim().toUpperCase(), vagas, await novoTokenTurma()],
    );
    return c.json(t, 201);
  });

  // Token novo (só em caso de necessidade): a versão sobe, todos os aparelhos da turma saem
  // e os dados dos alunos continuam no servidor.
  app.post('/admin/turmas/:id/token', admin, async (c) => {
    const t = await turmaPorId(c.req.param('id'));
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const r = await db.transacao(async (tx) => {
      const [nova] = await tx.query<{ token: string; versao: number }>(
        'UPDATE turmas SET token_acesso = $2, token_versao = token_versao + 1 WHERE id = $1 RETURNING token_acesso AS token, token_versao AS versao',
        [t.id, await novoTokenTurma(tx)],
      );
      const saiu = await tx.query(
        'UPDATE aparelhos SET sessao_ativa = false, atualizado_em = now() WHERE sessao_ativa AND aluno_id IN (SELECT id FROM alunos WHERE turma_id = $1) RETURNING id',
        [t.id],
      );
      return { token: nova.token, versao: Number(nova.versao), sessoes_encerradas: saiu.length };
    });
    return c.json(r);
  });

  // Token atual da turma (o Administrativo confere o que o professor passou; nunca vai em listagens).
  app.get('/admin/turmas/:id/token', admin, async (c) => {
    const t = await turmaPorId(c.req.param('id'));
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const [r] = await db.query<{ token: string; versao: number }>('SELECT token_acesso AS token, token_versao AS versao FROM turmas WHERE id = $1', [t.id]);
    return c.json({ token: r.token, versao: Number(r.versao) } satisfies TokenDaTurma);
  });

  // Alunos com a situação de acesso (pendência da 5.2): código cadastrado, acesso e bloqueio do código.
  app.get('/admin/turmas/:id/alunos', admin, async (c) => {
    const t = await turmaPorId(c.req.param('id'));
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    return c.json(
      await db.query(
        `SELECT a.matricula, a.nome, a.codigo_hash IS NOT NULL AS tem_codigo, ${ACESSO} AS acesso, a.primeiro_acesso_em, a.ultimo_acesso_em,
                (SELECT tl.bloqueado_ate FROM tentativas_login tl WHERE tl.chave = 'aluno:' || a.turma_id || ':' || a.matricula AND tl.bloqueado_ate > now()) AS bloqueado_ate
         FROM alunos a WHERE a.turma_id = $1 ORDER BY a.id`,
        [t.id],
      ),
    );
  });

  app.post('/admin/turmas/:id/alunos/:matricula/desbloquear', admin, async (c) => {
    const t = await turmaPorId(c.req.param('id'));
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const [a] = await db.query<{ matricula: string }>('SELECT matricula FROM alunos WHERE turma_id = $1 AND matricula = $2', [t.id, c.req.param('matricula')]);
    if (!a) return c.json({ erro: 'Aluno não encontrado.' }, 404);
    const r = await db.query('DELETE FROM tentativas_login WHERE chave = $1 RETURNING chave', [`aluno:${t.id}:${a.matricula}`]);
    return c.json({ desbloqueado: r.length > 0 });
  });

  // A matrícula fica presa à turma (prefixo-número): cada aluno pertence a uma turma só.
  app.post('/admin/turmas/:id/alunos', admin, async (c) => {
    const t = await turmaPorId(c.req.param('id'));
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const { alunos } = await c.req.json().catch(() => ({}));
    // nascimento (DD/MM/AAAA) é opcional só para corrigir nome; sem ele o aluno não tem código e não entra.
    const datas = Array.isArray(alunos) ? alunos.map((a) => (a?.nascimento === undefined ? undefined : typeof a.nascimento === 'string' ? lerDataNascimento(a.nascimento) : null)) : [];
    if (!Array.isArray(alunos) || !alunos.length || !alunos.every((a, i) => Number.isInteger(a?.numero) && a.numero > 0 && a.numero <= 9999 && texto(a?.nome, 120) && datas[i] !== null))
      return c.json({ erro: 'Envie alunos: [{ numero, nome, nascimento: "DD/MM/AAAA" }].' }, 400);
    await db.transacao(async (tx) => {
      for (const [i, a] of (alunos as { numero: number; nome: string }[]).entries()) {
        // Só o hash do código (sigla + número + DDMMAAAA) é guardado; a data não fica no banco.
        const hash = datas[i] ? hashSenha(montarCodigoPessoal(t.prefixo, a.numero, datas[i]!)) : null;
        await tx.query(
          `INSERT INTO alunos (turma_id, matricula, nome, codigo_hash) VALUES ($1, $2, $3, $4)
           ON CONFLICT (turma_id, matricula) DO UPDATE SET nome = excluded.nome, codigo_hash = COALESCE(excluded.codigo_hash, alunos.codigo_hash)`,
          [t.id, `${t.prefixo}-${a.numero}`, a.nome.trim(), hash],
        );
      }
    });
    return c.json(await db.query('SELECT matricula, nome, codigo_hash IS NOT NULL AS tem_codigo FROM alunos WHERE turma_id = $1 ORDER BY id', [t.id]), 201);
  });

  app.post('/admin/vinculos', admin, async (c) => {
    const { professor_id, turma_id } = await c.req.json().catch(() => ({}));
    const [p] = await db.query('SELECT 1 FROM professores WHERE id = $1', [Number(professor_id) || 0]);
    const t = await turmaPorId(String(turma_id));
    if (!p || !t) return c.json({ erro: 'Professor ou turma não encontrado.' }, 404);
    await db.query('INSERT INTO professor_turma (professor_id, turma_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [Number(professor_id), t.id]);
    return c.json({ professor_id: Number(professor_id), turma_id: Number(t.id) }, 201);
  });

  app.delete('/admin/vinculos/:professor/:turma', admin, async (c) => {
    const r = await db.query('DELETE FROM professor_turma WHERE professor_id = $1 AND turma_id = $2 RETURNING turma_id', [
      Number(c.req.param('professor')) || 0, Number(c.req.param('turma')) || 0,
    ]);
    if (!r.length) return c.json({ erro: 'Vínculo não encontrado.' }, 404);
    return c.json({ ok: true });
  });

  // --- Turmas do professor (só as vinculadas pelo Administrativo) -----------
  const turmaDoProfessor = async (turmaId: string | undefined, profId: number) =>
    (
      await db.query<{ id: number; prefixo: string }>(
        'SELECT t.id, t.prefixo FROM turmas t JOIN professor_turma pt ON pt.turma_id = t.id WHERE t.id = $1 AND pt.professor_id = $2',
        [Number(turmaId) || 0, profId],
      )
    )[0];

  app.get('/turmas', prof, async (c) => {
    const rows = await db.query(
      `SELECT t.id, t.codigo, t.prefixo, t.vagas, (SELECT count(*)::int FROM alunos a WHERE a.turma_id = t.id) AS alunos
       FROM turmas t JOIN professor_turma pt ON pt.turma_id = t.id WHERE pt.professor_id = $1 ORDER BY t.codigo`,
      [sessao(c).id],
    );
    return c.json(rows);
  });

  // Token da turma para o Professor passar aos alunos (só turma vinculada; nunca em listagens).
  app.get('/turmas/:id/token', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const [r] = await db.query<{ token: string; versao: number }>('SELECT token_acesso AS token, token_versao AS versao FROM turmas WHERE id = $1', [t.id]);
    return c.json({ token: r.token, versao: Number(r.versao) } satisfies TokenDaTurma);
  });

  app.get('/turmas/:id/alunos', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    return c.json(
      await db.query(`SELECT a.matricula, a.nome, ${ACESSO} AS acesso, a.primeiro_acesso_em, a.ultimo_acesso_em FROM alunos a WHERE a.turma_id = $1 ORDER BY a.id`, [t.id]),
    );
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
      // 7.8: guarda a versão do professor (com gabarito) e a do aluno (gabarito em hash), que é a que o aparelho baixa.
      const aluno = versaoDoAluno(corpo);
      await db.query(
        `INSERT INTO pacotes (modulo_id, versao, titulo, sha256, tamanho_bytes, conteudo, enviado_por, sal, conteudo_aluno, sha256_aluno, tamanho_aluno_bytes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [man.modulo_id, man.versao, lido.modulo.titulo, hash, Buffer.byteLength(corpo, 'utf8'), corpo, sessao(c).id, aluno.sal, aluno.conteudo, aluno.sha256, aluno.tamanho],
      );
    }
    return c.json({ modulo_id: man.modulo_id, versao: man.versao, sha256: hash, tamanho_bytes: Buffer.byteLength(corpo, 'utf8') }, antigo ? 200 : 201);
  });

  // Módulos e versões que o professor pode liberar (P4). O rascunho do editor fica só no aparelho.
  app.get('/pacotes', prof, async (c) =>
    c.json(
      await db.query(
        'SELECT modulo_id, versao, titulo, sha256, tamanho_bytes, criado_em FROM pacotes ORDER BY modulo_id, versao DESC',
      ),
    ),
  );

  /**
   * Download do pacote (bytes exatos, conferidos pelo hash do comando). Desde a 7.8 exige sessão:
   * o professor recebe a versão dele (com gabarito, para o editor); o aluno, a versão do aluno, e só
   * de módulo liberado para a turma dele. Sem cache (no-store do app inteiro): a resposta depende de quem pede.
   */
  const baixarPacote = async (c: Context<Env>) => {
    const s = sessao(c);
    const versao = Number(c.req.param('arquivo')!.replace(/\.json$/, ''));
    const modulo = c.req.param('modulo')!;
    const [p] =
      s.papel === 'aluno'
        ? await db.query<{ texto: string }>(
            `SELECT p.conteudo_aluno AS texto FROM pacotes p
             WHERE p.modulo_id = $1 AND p.versao = $2 AND EXISTS (SELECT 1 FROM liberacoes l WHERE l.pacote_id = p.id AND l.turma_id = $3)`,
            [modulo, versao || 0, s.turma_id],
          )
        : await db.query<{ texto: string }>('SELECT conteudo AS texto FROM pacotes WHERE modulo_id = $1 AND versao = $2', [modulo, versao || 0]);
    if (!p) return c.json({ erro: 'Pacote não encontrado.' }, 404);
    return c.body(p.texto, 200, { 'Content-Type': 'application/json; charset=utf-8' });
  };
  app.get('/pacotes/:modulo/:arquivo', async (c, next) => {
    const papel = await lerPapel(c, segredo);
    if (papel === 'aluno') return aluno(c, () => next());
    if (papel === 'professor') return prof(c, () => next());
    return c.json({ erro: 'Entre para baixar o pacote.' }, 401);
  }, baixarPacote);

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
      `SELECT l.id AS liberacao_id, ap.id AS aparelho_id, p.modulo_id, p.versao, p.sha256_aluno AS sha256, p.tamanho_aluno_bytes AS tamanho_bytes, l.criado_em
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

  /**
   * Envia o push dos comandos ainda não disponíveis e guarda o resultado (recibo de entrega do push).
   * Só para aparelhos com sessão ativa; o aviso é visível (título e corpo) para chegar com o app fechado.
   */
  const enviarPush = async (liberacaoId: number) => {
    const pend = await db.query<{ id_comando: string; payload: BaixarPacoteCommand; token_push: string; aparelho_id: number; titulo: string }>(
      `SELECT c.id_comando, c.payload, ap.token_push, ap.id AS aparelho_id, p.titulo
       FROM comandos c JOIN aparelhos ap ON ap.id = c.aparelho_id
       JOIN liberacoes l ON l.id = c.liberacao_id JOIN pacotes p ON p.id = l.pacote_id
       WHERE c.liberacao_id = $1 AND c.estado <> 'disponivel' AND ap.token_push IS NOT NULL
         AND ap.sessao_ativa AND (ap.sessao_expira_em IS NULL OR ap.sessao_expira_em > now())`,
      [liberacaoId],
    );
    const res = await push.enviar(
      pend.map((p) => ({ to: p.token_push, title: 'Módulo novo disponível', body: p.titulo, channelId: 'modulos', data: { ...p.payload } })),
    );
    let enviados = 0;
    for (const [i, p] of pend.entries()) {
      const r = res[i] ?? { ok: false, erro: 'sem resposta' };
      if (r.ok) enviados += 1;
      // Token que a Expo não reconhece mais (app desinstalado ou token trocado): apaga para não insistir.
      else if (r.erro === 'DeviceNotRegistered') await db.query('UPDATE aparelhos SET token_push = NULL, atualizado_em = now() WHERE id = $1 AND token_push = $2', [p.aparelho_id, p.token_push]);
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
    const [l] = await db.query<{ id: number }>('SELECT l.id FROM liberacoes l JOIN professor_turma pt ON pt.turma_id = l.turma_id WHERE l.id = $1 AND pt.professor_id = $2', [Number(c.req.param('id')) || 0, sessao(c).id]);
    if (!l) return c.json({ erro: 'Liberação não encontrada.' }, 404);
    await gerarComandos({ liberacao_id: Number(l.id) });
    return c.json({ push_enviados: await enviarPush(Number(l.id)) });
  });

  // Recibos por aluno: estado do comando no aparelho e se o push saiu.
  app.get('/liberacoes/:id/recibos', prof, async (c) => {
    const rows = await db.query(
      `SELECT a.matricula, a.nome, c.estado, c.erro, c.push_enviado_em, c.push_erro, c.atualizado_em
       FROM comandos c JOIN aparelhos ap ON ap.id = c.aparelho_id JOIN alunos a ON a.id = ap.aluno_id
       JOIN liberacoes l ON l.id = c.liberacao_id JOIN professor_turma pt ON pt.turma_id = l.turma_id
       WHERE l.id = $1 AND pt.professor_id = $2 ORDER BY a.id`,
      [Number(c.req.param('id')) || 0, sessao(c).id],
    );
    return c.json(rows);
  });

  // --- Acompanhamento da turma (P2 e P3) -------------------------------------
  type LinhaEstado = { liberacao_id: number; aluno_id: number; matricula: string; nome: string; acesso: AcessoAluno; recebido: boolean; baixado: boolean; correcao: Correcao | null };

  /** Estado de cada aluno da turma em cada liberação (opcionalmente de um aluno só). */
  const estadosNaTurma = async (turmaId: number, alunoId?: number) => {
    const rows = await db.query<LinhaEstado>(
      `SELECT l.id AS liberacao_id, a.id AS aluno_id, a.matricula, a.nome, ${ACESSO} AS acesso,
         EXISTS (SELECT 1 FROM respostas r WHERE r.aluno_id = a.id AND r.modulo_id = p.modulo_id AND r.versao = p.versao AND r.finalizada) AS recebido,
         EXISTS (SELECT 1 FROM comandos cm JOIN aparelhos ap ON ap.id = cm.aparelho_id WHERE cm.liberacao_id = l.id AND ap.aluno_id = a.id AND cm.estado = 'disponivel') AS baixado,
         (SELECT r.correcao FROM respostas r WHERE r.aluno_id = a.id AND r.modulo_id = p.modulo_id AND r.versao = p.versao AND r.tipo = 'questao' ORDER BY r.recebido_em DESC LIMIT 1) AS correcao
       FROM liberacoes l JOIN pacotes p ON p.id = l.pacote_id JOIN alunos a ON a.turma_id = l.turma_id
       WHERE l.turma_id = $1 AND ($2::bigint IS NULL OR a.id = $2::bigint)
       ORDER BY l.id, a.id`,
      [turmaId, alunoId ?? null],
    );
    return rows.map((r) => {
      const estado: EstadoNaLiberacao = r.recebido ? 'recebido' : r.baixado ? 'baixado' : r.acesso === 'ativo' ? 'enviado' : r.acesso;
      return { liberacao_id: Number(r.liberacao_id), matricula: r.matricula, nome: r.nome, acesso: r.acesso, estado, nota: r.correcao };
    });
  };

  const liberacoesDaTurma = (turmaId: number) =>
    db.query<{ id: number; modulo_id: string; versao: number; titulo: string; criado_em: Date }>(
      'SELECT l.id, p.modulo_id, p.versao, p.titulo, l.criado_em FROM liberacoes l JOIN pacotes p ON p.id = l.pacote_id WHERE l.turma_id = $1 ORDER BY l.criado_em DESC, l.id DESC',
      [turmaId],
    );

  // Painel da turma: um item por módulo liberado, com as contagens por estado.
  app.get('/turmas/:id/liberacoes', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const estados = await estadosNaTurma(Number(t.id));
    return c.json(
      (await liberacoesDaTurma(Number(t.id))).map((l) => {
        const contagens = Object.fromEntries(['recebido', 'baixado', 'enviado', 'deslogado', 'nunca_acessou'].map((e) => [e, 0])) as Record<EstadoNaLiberacao, number>;
        for (const e of estados) if (e.liberacao_id === Number(l.id)) contagens[e.estado] += 1;
        return { ...l, id: Number(l.id), contagens };
      }),
    );
  });

  // Lista de alunos de uma liberação com o estado de cada um (filtro por estado fica no app).
  app.get('/liberacoes/:id/alunos', prof, async (c) => {
    const [l] = await db.query<{ turma_id: number }>(
      'SELECT l.turma_id FROM liberacoes l JOIN professor_turma pt ON pt.turma_id = l.turma_id WHERE l.id = $1 AND pt.professor_id = $2',
      [Number(c.req.param('id')) || 0, sessao(c).id],
    );
    if (!l) return c.json({ erro: 'Liberação não encontrada.' }, 404);
    const id = Number(c.req.param('id'));
    return c.json((await estadosNaTurma(Number(l.turma_id))).filter((e) => e.liberacao_id === id).map(({ liberacao_id: _, ...e }) => e));
  });

  // Aluno na turma (P3): acesso, estado e nota por módulo liberado, e as respostas recebidas.
  app.get('/turmas/:id/alunos/:matricula', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    const [a] = await db.query<{ id: number; matricula: string; nome: string; acesso: AcessoAluno; primeiro_acesso_em: Date | null; ultimo_acesso_em: Date | null }>(
      `SELECT a.id, a.matricula, a.nome, ${ACESSO} AS acesso, a.primeiro_acesso_em, a.ultimo_acesso_em FROM alunos a WHERE a.turma_id = $1 AND upper(a.matricula) = upper($2)`,
      [t.id, c.req.param('matricula')],
    );
    if (!a) return c.json({ erro: 'Aluno não encontrado nesta turma.' }, 404);
    const estados = await estadosNaTurma(Number(t.id), Number(a.id));
    const modulos = (await liberacoesDaTurma(Number(t.id))).map((l) => {
      const e = estados.find((x) => x.liberacao_id === Number(l.id));
      return { liberacao_id: Number(l.id), modulo_id: l.modulo_id, versao: l.versao, titulo: l.titulo, estado: e?.estado, nota: e?.nota ?? null };
    });
    const respostas = await db.query(
      'SELECT id_envio, modulo_id, versao, tipo, respostas, finalizada, correcao, avaliacoes, recebido_em FROM respostas WHERE aluno_id = $1 ORDER BY recebido_em',
      [a.id],
    );
    const { id: _, ...aluno } = a;
    return c.json({ aluno, modulos, respostas });
  });

  // Avaliação do professor numa questão de foto: grava certa ou errada e recalcula a nota.
  app.put('/respostas/:id_envio/avaliacoes/:questao', prof, async (c) => {
    const { resultado } = await c.req.json().catch(() => ({}));
    if (!isAvaliacao(resultado)) return c.json({ erro: 'Informe resultado: certa ou errada.' }, 400);
    const [r] = await db.query<{ id_envio: string; modulo_id: string; versao: number; respostas: Record<string, number | string>; avaliacoes: Record<string, Avaliacao> }>(
      `SELECT r.id_envio, r.modulo_id, r.versao, r.respostas, r.avaliacoes FROM respostas r JOIN alunos a ON a.id = r.aluno_id
       JOIN professor_turma pt ON pt.turma_id = a.turma_id WHERE r.id_envio = $1 AND pt.professor_id = $2 AND r.tipo = 'questao'`,
      [c.req.param('id_envio'), sessao(c).id],
    );
    if (!r) return c.json({ erro: 'Resposta não encontrada.' }, 404);
    const questoes = await questoesDoPacote(r.modulo_id, r.versao);
    const q = questoes?.find((x) => x.id === c.req.param('questao'));
    if (!questoes || !q) return c.json({ erro: 'Questão não encontrada no pacote.' }, 404);
    if (q.tipo !== 'foto') return c.json({ erro: 'Só questões de foto são avaliadas pelo professor; as demais usam o gabarito.' }, 422);
    if (r.respostas[q.id] === undefined || r.respostas[q.id] === '') return c.json({ erro: 'O aluno ainda não enviou esta foto.' }, 409);
    const avaliacoes = { ...r.avaliacoes, [q.id]: resultado };
    const correcao = corrigir(questoes, r.respostas, avaliacoes);
    await db.query('UPDATE respostas SET avaliacoes = $2, correcao = $3 WHERE id_envio = $1', [r.id_envio, JSON.stringify(avaliacoes), JSON.stringify(correcao)]);
    return c.json(correcao);
  });

  // --- Aparelho do aluno -----------------------------------------------------
  app.post('/aparelhos', aluno, async (c) => {
    const { instalacao, plataforma, token_push } = await c.req.json().catch(() => ({}));
    if (!texto(instalacao, 100) || !texto(plataforma, 20)) return c.json({ erro: 'Informe instalacao e plataforma.' }, 400);
    const [ap] = await db.query<{ id: number }>(
      `INSERT INTO aparelhos (aluno_id, instalacao, plataforma, token_push, sessao_ativa, sessao_expira_em) VALUES ($1, $2, $3, $4, true, to_timestamp($5))
       ON CONFLICT (instalacao) DO UPDATE SET aluno_id = excluded.aluno_id, plataforma = excluded.plataforma, token_push = COALESCE(excluded.token_push, aparelhos.token_push),
         sessao_ativa = true, sessao_expira_em = excluded.sessao_expira_em, atualizado_em = now()
       RETURNING id`,
      [sessao(c).id, instalacao, plataforma, texto(token_push, 300) ? token_push : null, (sessao(c) as Sessao & { exp?: number }).exp ?? null],
    );
    await gerarComandos({ aparelho_id: Number(ap.id) });
    return c.json({ id: Number(ap.id) }, 201);
  });

  // Saída do aluno: o token dele deixa de valer em todos os aparelhos e o acesso passa a "deslogado".
  app.post('/aluno/sair', aluno, async (c) => {
    const { instalacao } = await c.req.json().catch(() => ({}));
    if (!texto(instalacao, 100)) return c.json({ erro: 'Informe instalacao.' }, 400);
    const r = await db.query('UPDATE aparelhos SET sessao_ativa = false, atualizado_em = now() WHERE instalacao = $1 AND aluno_id = $2 RETURNING id', [instalacao, sessao(c).id]);
    if (!r.length) return c.json({ erro: 'Aparelho não registrado.' }, 404);
    // Para voltar: token da turma + código pessoal.
    await db.query('UPDATE aparelhos SET sessao_ativa = false, atualizado_em = now() WHERE aluno_id = $1 AND sessao_ativa', [sessao(c).id]);
    await db.query('UPDATE alunos SET sessao_versao = sessao_versao + 1 WHERE id = $1', [sessao(c).id]);
    return c.json({ ok: true });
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
    // Nota pelo gabarito do pacote da mesma versão; foto fica pendente até a avaliação do professor.
    const [antes] = await db.query<{ avaliacoes: Record<string, Avaliacao> }>('SELECT avaliacoes FROM respostas WHERE id_envio = $1 AND aluno_id = $2', [r.id_envio, s.id]);
    const questoes = r.tipo === 'questao' ? await questoesDoPacote(r.modulo.id, r.modulo.versao) : null;
    // Foto da questão de foto (5.4): imagem em data URL, até LIMITE_FOTO_RESPOSTA.
    const fotoRuim = questoes?.find((q) => q.tipo === 'foto' && r.respostas[q.id] !== undefined && r.respostas[q.id] !== '' && !fotoDaRespostaValida(r.respostas[q.id]));
    if (fotoRuim) return c.json({ erro: `Foto da questão ${fotoRuim.id} precisa ser JPEG, PNG ou WebP de até 1,1 MB.` }, 422);
    const correcao = questoes ? corrigir(questoes, r.respostas, antes?.avaliacoes ?? {}) : null;
    const [row] = await db.query<{ novo: boolean }>(
      `INSERT INTO respostas (id_envio, aluno_id, modulo_id, versao, tipo, respostas, finalizada, criado_em, correcao) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id_envio) DO UPDATE SET respostas = excluded.respostas, finalizada = excluded.finalizada, versao = excluded.versao, correcao = excluded.correcao, recebido_em = now()
       WHERE respostas.aluno_id = excluded.aluno_id
       RETURNING (xmax = 0) AS novo`,
      [r.id_envio, s.id, r.modulo.id, r.modulo.versao, r.tipo, JSON.stringify(r.respostas), r.finalizada, r.criado_em, correcao ? JSON.stringify(correcao) : null],
    );
    if (!row) return c.json({ erro: 'id_envio já usado por outro aluno.' }, 409);
    return c.json({ ok: true, nota: correcao }, row.novo ? 201 : 200);
  });

  app.get('/turmas/:id/respostas', prof, async (c) => {
    const t = await turmaDoProfessor(c.req.param('id'), sessao(c).id);
    if (!t) return c.json({ erro: 'Turma não encontrada.' }, 404);
    return c.json(
      await db.query(
        `SELECT r.id_envio, a.matricula, a.nome, r.modulo_id, r.versao, r.tipo, r.respostas, r.finalizada, r.correcao, r.avaliacoes, r.recebido_em
         FROM respostas r JOIN alunos a ON a.id = r.aluno_id WHERE a.turma_id = $1 ORDER BY r.recebido_em`,
        [t.id],
      ),
    );
  });

  return app;
}
