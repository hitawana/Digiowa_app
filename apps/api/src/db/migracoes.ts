import type { Banco } from './banco.ts';

/**
 * Migrações versionadas: cada item roda uma vez, em ordem, numa transação,
 * e fica registrado em schema_migracoes.
 */
export const MIGRACOES: { nome: string; sql: string }[] = [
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
];

export async function migrar(b: Banco): Promise<string[]> {
  await b.query('CREATE TABLE IF NOT EXISTS schema_migracoes (nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())');
  const feitas = new Set((await b.query<{ nome: string }>('SELECT nome FROM schema_migracoes')).map((r) => r.nome));
  const novas: string[] = [];
  for (const m of MIGRACOES) {
    if (feitas.has(m.nome)) continue;
    await b.transacao(async (tx) => {
      for (const cmd of m.sql.split(';').map((s) => s.trim()).filter(Boolean)) await tx.query(cmd);
      await tx.query('INSERT INTO schema_migracoes (nome) VALUES ($1)', [m.nome]);
    });
    novas.push(m.nome);
  }
  return novas;
}
