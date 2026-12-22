import { createHash, randomBytes } from 'node:crypto';

import { paraModuloDoAluno, serializarPacoteDoAluno, type Modulo } from '@digiowa/contract';

import { gerarTokenTurma } from '../auth.ts';
import type { Banco } from './banco.ts';

/**
 * Migrações versionadas: cada item roda uma vez, em ordem, numa transação,
 * e fica registrado em schema_migracoes. `depois` roda na mesma transação, depois do SQL
 * (para valores que o SQL não gera bem, como o token aleatório da turma).
 */
export const MIGRACOES: { nome: string; sql: string; depois?: (tx: Banco) => Promise<void> }[] = [
  {
    nome: '001_inicial',
    sql: `
    CREATE TABLE professores (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      nome TEXT NOT NULL,
      senha_hash TEXT NOT NULL,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE turmas (
      id BIGSERIAL PRIMARY KEY,
      codigo TEXT NOT NULL UNIQUE,
      prefixo TEXT NOT NULL,
      vagas INTEGER NOT NULL CHECK (vagas > 0),
      professor_id BIGINT NOT NULL REFERENCES professores(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE alunos (
      id BIGSERIAL PRIMARY KEY,
      turma_id BIGINT NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
      matricula TEXT NOT NULL,
      nome TEXT NOT NULL,
      UNIQUE (turma_id, matricula)
    );
    CREATE TABLE aparelhos (
      id BIGSERIAL PRIMARY KEY,
      aluno_id BIGINT NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
      instalacao TEXT NOT NULL UNIQUE,
      token_push TEXT,
      plataforma TEXT NOT NULL,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE pacotes (
      id BIGSERIAL PRIMARY KEY,
      modulo_id TEXT NOT NULL,
      versao INTEGER NOT NULL,
      titulo TEXT NOT NULL,
      sha256 CHAR(64) NOT NULL,
      tamanho_bytes INTEGER NOT NULL,
      conteudo TEXT NOT NULL,
      enviado_por BIGINT NOT NULL REFERENCES professores(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (modulo_id, versao)
    );
    CREATE TABLE liberacoes (
      id BIGSERIAL PRIMARY KEY,
      turma_id BIGINT NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
      pacote_id BIGINT NOT NULL REFERENCES pacotes(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (turma_id, pacote_id)
    );
    CREATE TABLE comandos (
      id_comando TEXT PRIMARY KEY,
      liberacao_id BIGINT NOT NULL REFERENCES liberacoes(id) ON DELETE CASCADE,
      aparelho_id BIGINT NOT NULL REFERENCES aparelhos(id) ON DELETE CASCADE,
      payload JSONB NOT NULL,
      estado TEXT NOT NULL DEFAULT 'emitido',
      erro TEXT,
      push_enviado_em TIMESTAMPTZ,
      push_erro TEXT,
      tentativas_push INTEGER NOT NULL DEFAULT 0,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (liberacao_id, aparelho_id)
    );
    CREATE TABLE respostas (
      id_envio TEXT PRIMARY KEY,
      aluno_id BIGINT NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
      modulo_id TEXT NOT NULL,
      versao INTEGER NOT NULL,
      tipo TEXT NOT NULL,
      respostas JSONB NOT NULL,
      finalizada BOOLEAN NOT NULL,
      criado_em TIMESTAMPTZ NOT NULL,
      recebido_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX comandos_aparelho ON comandos (aparelho_id, estado);
    CREATE INDEX respostas_aluno ON respostas (aluno_id, modulo_id);
    `,
  },
  {
    // Perfis (Fase 5): o Administrativo cadastra; professor ↔ turma passa a ser N para N.
    // Cada aluno continua em exatamente uma turma (alunos.turma_id).
    nome: '002_perfis',
    sql: `
    CREATE TABLE administradores (
      id BIGSERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      nome TEXT NOT NULL,
      senha_hash TEXT NOT NULL,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE professor_turma (
      professor_id BIGINT NOT NULL REFERENCES professores(id) ON DELETE CASCADE,
      turma_id BIGINT NOT NULL REFERENCES turmas(id) ON DELETE CASCADE,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (professor_id, turma_id)
    );
    CREATE INDEX professor_turma_turma ON professor_turma (turma_id);
    INSERT INTO professor_turma (professor_id, turma_id) SELECT professor_id, id FROM turmas;
    ALTER TABLE turmas DROP COLUMN professor_id
    `,
  },
  {
    // Fase 5 (2ª parte da 5.3): acesso do aluno (nunca acessou, ativo, deslogado),
    // nota calculada no servidor e avaliação do professor nas questões de foto.
    nome: '003_acompanhamento',
    sql: `
    ALTER TABLE alunos ADD COLUMN primeiro_acesso_em TIMESTAMPTZ;
    ALTER TABLE alunos ADD COLUMN ultimo_acesso_em TIMESTAMPTZ;
    ALTER TABLE aparelhos ADD COLUMN sessao_ativa BOOLEAN NOT NULL DEFAULT true;
    ALTER TABLE aparelhos ADD COLUMN sessao_expira_em TIMESTAMPTZ;
    ALTER TABLE respostas ADD COLUMN correcao JSONB;
    ALTER TABLE respostas ADD COLUMN avaliacoes JSONB NOT NULL DEFAULT '{}'::jsonb;
    UPDATE alunos SET primeiro_acesso_em = (SELECT min(ap.atualizado_em) FROM aparelhos ap WHERE ap.aluno_id = alunos.id),
                      ultimo_acesso_em = (SELECT max(ap.atualizado_em) FROM aparelhos ap WHERE ap.aluno_id = alunos.id)
      WHERE EXISTS (SELECT 1 FROM aparelhos ap WHERE ap.aluno_id = alunos.id)
    `,
  },
  {
    // Fase 7 (7.2): falhas de login por conta ("papel:email") e bloqueio temporário.
    nome: '004_tentativas_login',
    sql: `
    CREATE TABLE tentativas_login (
      chave TEXT PRIMARY KEY,
      falhas INTEGER NOT NULL DEFAULT 0,
      bloqueado_ate TIMESTAMPTZ,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    )
    `,
  },
  {
    // Fase 7 (7.3): token da turma (único) e a versão dele; token novo incrementa a versão.
    nome: '005_token_turma',
    sql: `
    ALTER TABLE turmas ADD COLUMN token_acesso TEXT UNIQUE;
    ALTER TABLE turmas ADD COLUMN token_versao INTEGER NOT NULL DEFAULT 1
    `,
    depois: async (tx) => {
      for (const t of await tx.query<{ id: number }>('SELECT id FROM turmas WHERE token_acesso IS NULL ORDER BY id'))
        await tx.query('UPDATE turmas SET token_acesso = $2 WHERE id = $1', [t.id, gerarTokenTurma()]);
      await tx.query('ALTER TABLE turmas ALTER COLUMN token_acesso SET NOT NULL');
    },
  },
  {
    // Fase 7 (7.4): hash do código pessoal (sigla + número + DDMMAAAA; a data nunca fica aberta)
    // e versão da sessão do aluno (Sair sobe a versão e invalida os tokens antigos).
    nome: '006_codigo_pessoal',
    sql: `
    ALTER TABLE alunos ADD COLUMN codigo_hash TEXT;
    ALTER TABLE alunos ADD COLUMN sessao_versao INTEGER NOT NULL DEFAULT 1
    `,
  },
  {
    // Fase 7 (7.6): versão da sessão do professor (o reset de senha pelo Administrativo sobe a
    // versão e encerra as sessões abertas com a senha antiga).
    nome: '007_sessao_professor',
    sql: `ALTER TABLE professores ADD COLUMN sessao_versao INTEGER NOT NULL DEFAULT 1`,
  },
  {
    // Fase 7 (7.8): o pacote guardado continua sendo a versão do professor (com gabarito);
    // o aparelho do aluno baixa a versão do aluno (gabarito em hash com o sal do pacote).
    // Os pacotes já publicados ganham a versão do aluno aqui, e os comandos ainda não baixados
    // passam a apontar o hash e o tamanho dela.
    nome: '008_pacote_aluno',
    sql: `
    ALTER TABLE pacotes ADD COLUMN sal CHAR(32);
    ALTER TABLE pacotes ADD COLUMN conteudo_aluno TEXT;
    ALTER TABLE pacotes ADD COLUMN sha256_aluno CHAR(64);
    ALTER TABLE pacotes ADD COLUMN tamanho_aluno_bytes INTEGER
    `,
    depois: async (tx) => {
      for (const p of await tx.query<{ id: number; conteudo: string }>('SELECT id, conteudo FROM pacotes')) {
        const v = versaoDoAluno(p.conteudo);
        await tx.query('UPDATE pacotes SET sal = $2, conteudo_aluno = $3, sha256_aluno = $4, tamanho_aluno_bytes = $5 WHERE id = $1', [p.id, v.sal, v.conteudo, v.sha256, v.tamanho]);
      }
      await tx.query(`UPDATE comandos c SET payload = jsonb_set(jsonb_set(c.payload, '{pacote,sha256}', to_jsonb(p.sha256_aluno::text)), '{pacote,tamanho_bytes}', to_jsonb(p.tamanho_aluno_bytes)),
        atualizado_em = now()
        FROM liberacoes l JOIN pacotes p ON p.id = l.pacote_id
        WHERE l.id = c.liberacao_id AND c.estado <> 'disponivel'`);
      for (const col of ['sal', 'conteudo_aluno', 'sha256_aluno', 'tamanho_aluno_bytes']) await tx.query(`ALTER TABLE pacotes ALTER COLUMN ${col} SET NOT NULL`);
    },
  },
];

const sha256 = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');

/** Versão do aluno de um pacote do professor (texto exato publicado), com sal novo. */
export function versaoDoAluno(conteudoProfessor: string) {
  const m = (JSON.parse(conteudoProfessor) as { conteudo: Modulo }).conteudo;
  const sal = randomBytes(16).toString('hex');
  const conteudo = serializarPacoteDoAluno(paraModuloDoAluno(m, sal, sha256));
  return { sal, conteudo, sha256: sha256(conteudo), tamanho: Buffer.byteLength(conteudo, 'utf8') };
}

export async function migrar(b: Banco): Promise<string[]> {
  await b.query('CREATE TABLE IF NOT EXISTS schema_migracoes (nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())');
  const feitas = new Set((await b.query<{ nome: string }>('SELECT nome FROM schema_migracoes')).map((r) => r.nome));
  const novas: string[] = [];
  for (const m of MIGRACOES) {
    if (feitas.has(m.nome)) continue;
    await b.transacao(async (tx) => {
      for (const cmd of m.sql.split(';').map((s) => s.trim()).filter(Boolean)) await tx.query(cmd);
      await m.depois?.(tx);
      await tx.query('INSERT INTO schema_migracoes (nome) VALUES ($1)', [m.nome]);
    });
    novas.push(m.nome);
  }
  return novas;
}
