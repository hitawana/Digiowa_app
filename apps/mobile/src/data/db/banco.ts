import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { migrarJsonLegado } from './legado';

/**
 * Banco local do aparelho (expo-sqlite). Migrações versionadas por PRAGMA user_version:
 * cada item da lista roda uma vez, em ordem, dentro de uma transação.
 */
const MIGRACOES: string[] = [
  // v1: catálogo de módulos, progresso, respostas, fila de envio, comandos recebidos e preferências.
  `
  CREATE TABLE modulos (
    id TEXT PRIMARY KEY NOT NULL,
    versao INTEGER NOT NULL,
    disciplina_id TEXT NOT NULL,
    numero TEXT NOT NULL,
    titulo TEXT NOT NULL,
    partes TEXT NOT NULL,
    estado_base TEXT NOT NULL,
    conteudo TEXT,
    ordem INTEGER NOT NULL
  );
  CREATE TABLE progresso (
    aluno TEXT NOT NULL,
    modulo_id TEXT NOT NULL,
    unidade INTEGER NOT NULL DEFAULT 0,
    fim INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (aluno, modulo_id)
  );
  CREATE TABLE respostas (
    aluno TEXT NOT NULL,
    modulo_id TEXT NOT NULL,
    questao_id TEXT NOT NULL,
    valor TEXT NOT NULL,
    PRIMARY KEY (aluno, modulo_id, questao_id)
  );
  CREATE TABLE fila_envio (
    id TEXT PRIMARY KEY NOT NULL,
    aluno TEXT NOT NULL,
    modulo_id TEXT NOT NULL,
    titulo TEXT NOT NULL,
    tipo TEXT NOT NULL,
    resumo TEXT NOT NULL,
    hora TEXT NOT NULL,
    criado_em INTEGER NOT NULL,
    tentativas INTEGER NOT NULL DEFAULT 0,
    proxima_em INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE comandos (
    id_comando TEXT PRIMARY KEY NOT NULL,
    modulo_id TEXT NOT NULL,
    comando TEXT NOT NULL,
    estado TEXT NOT NULL,
    motivo TEXT,
    erro TEXT,
    atualizado_em INTEGER NOT NULL
  );
  CREATE TABLE preferencias (
    chave TEXT PRIMARY KEY NOT NULL,
    valor TEXT NOT NULL
  );
  `,
];

let banco: SQLiteDatabase | null = null;

export function db(): SQLiteDatabase {
  if (banco) return banco;
  const b = openDatabaseSync('digiowa.db');
  b.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const versao = b.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  for (let v = versao; v < MIGRACOES.length; v++) {
    b.withTransactionSync(() => {
      b.execSync(MIGRACOES[v]);
      b.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
  migrarJsonLegado(b);
  banco = b;
  return b;
}
