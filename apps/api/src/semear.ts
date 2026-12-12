/**
 * Dados de desenvolvimento: professor, turma JDI 2026 com 40 alunos e os 4 pacotes
 * dos módulos (os mesmos roteiros das fixtures do app), sem liberar nenhum.
 *
 *   npm run semear -w @digiowa/api
 */
import { serializarPacote } from '@digiowa/contract';

import { MODULOS } from '../../mobile/src/data/fixtures/modulos.ts';
import { TURMAS } from '../../mobile/src/data/fixtures/turmas.ts';
import { hashSenha } from './auth.ts';
import { montar } from './config.ts';

const EMAIL = process.env.PROFESSOR_EMAIL ?? 'professor@digiowa.test';
const SENHA = process.env.PROFESSOR_SENHA ?? 'digiowa-dev';

const { banco } = await montar();
const [p] = await banco.query<{ id: number }>(
  "INSERT INTO professores (email, nome, senha_hash) VALUES ($1, 'Professor(a) de teste', $2) ON CONFLICT (email) DO UPDATE SET senha_hash = excluded.senha_hash RETURNING id",
  [EMAIL, hashSenha(SENHA)],
);
const t = TURMAS.JDI;
const [turma] = await banco.query<{ id: number }>(
  'INSERT INTO turmas (codigo, prefixo, vagas, professor_id) VALUES ($1, $2, $3, $4) ON CONFLICT (codigo) DO UPDATE SET vagas = excluded.vagas RETURNING id',
  [t.codigo, t.prefixo, t.vagas, p.id],
);
for (let n = 1; n <= t.vagas; n++) {
  await banco.query('INSERT INTO alunos (turma_id, matricula, nome) VALUES ($1, $2, $3) ON CONFLICT (turma_id, matricula) DO NOTHING', [
    turma.id, `${t.prefixo}-${n}`, t.nomes[n] ?? `Aluno ${n}`,
  ]);
}
const { createHash } = await import('node:crypto');
for (const m of MODULOS) {
  const texto = serializarPacote(m);
  await banco.query(
    'INSERT INTO pacotes (modulo_id, versao, titulo, sha256, tamanho_bytes, conteudo, enviado_por) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (modulo_id, versao) DO NOTHING',
    [m.id, m.versao, m.titulo, createHash('sha256').update(texto, 'utf8').digest('hex'), Buffer.byteLength(texto, 'utf8'), texto, p.id],
  );
}
console.log(`Professor: ${EMAIL} (senha de desenvolvimento em PROFESSOR_SENHA ou o padrão do script)`);
console.log(`Turma ${t.codigo} com ${t.vagas} alunos e ${MODULOS.length} pacotes prontos para liberar.`);
await banco.fechar();
