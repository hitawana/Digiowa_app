/**
 * Dados de desenvolvimento: um administrador, um professor vinculado a 2 turmas
 * (JDI 2026 com 40 alunos e INT 2026 com 30, como no protótipo) e os pacotes
 * dos módulos (os mesmos roteiros das fixtures do app), sem liberar nenhum.
 *
 *   npm run semear -w @digiowa/api
 */
import { montarCodigoPessoal, serializarPacote } from '@digiowa/contract';

import { MODULOS } from '../../mobile/src/data/fixtures/modulos.ts';
import { TURMAS } from '../../mobile/src/data/fixtures/turmas.ts';
import { gerarTokenTurma, hashSenha } from './auth.ts';
import { montar } from './config.ts';

// As senhas padrão abaixo são públicas (queimadas) e só valem no banco embutido local.
// Com DATABASE_URL (banco compartilhado), PROFESSOR_SENHA e ADMIN_SENHA são obrigatórias.
const SENHA_LOCAL = 'digiowa-dev';
function senha(nome: 'PROFESSOR_SENHA' | 'ADMIN_SENHA'): string {
  const valor = process.env[nome];
  if (valor) return valor;
  if (process.env.DATABASE_URL) throw new Error(`Defina ${nome}: com DATABASE_URL a senha padrão de desenvolvimento não é aceita.`);
  return SENHA_LOCAL;
}

const EMAIL = process.env.PROFESSOR_EMAIL || 'professor@digiowa.test';
const SENHA = senha('PROFESSOR_SENHA');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@digiowa.test';
const ADMIN_SENHA = senha('ADMIN_SENHA');

const { banco } = await montar();
await banco.query(
  "INSERT INTO administradores (email, nome, senha_hash) VALUES ($1, 'Administrativo de teste', $2) ON CONFLICT (email) DO UPDATE SET senha_hash = excluded.senha_hash",
  [ADMIN_EMAIL, hashSenha(ADMIN_SENHA)],
);
const [p] = await banco.query<{ id: number }>(
  "INSERT INTO professores (email, nome, senha_hash) VALUES ($1, 'Professor(a) de teste', $2) ON CONFLICT (email) DO UPDATE SET senha_hash = excluded.senha_hash RETURNING id",
  [EMAIL, hashSenha(SENHA)],
);
// Datas de nascimento fictícias e públicas (só desenvolvimento): o aluno nº n nasceu no n-ésimo dia
// de 2012 contado de 28 em 28 por mês. Ex.: JDI-17 → 17/01/2012 → código JDI1717012012; INT-30 → 02/02/2012.
// Aluno que já tem código mantém o dele.
const nascimentoFicticio = (n: number) => `${String(((n - 1) % 28) + 1).padStart(2, '0')}${String(Math.floor((n - 1) / 28) + 1).padStart(2, '0')}2012`;

const turmas = [TURMAS.JDI, { codigo: 'INT 2026', prefixo: 'INT', vagas: 30, nomes: {} as Record<number, string> }];
for (const t of turmas) {
  const [turma] = await banco.query<{ id: number }>(
    // Turma nova ganha token; turma que já existe mantém o dela (semear de novo não desloga ninguém).
    'INSERT INTO turmas (codigo, prefixo, vagas, token_acesso) VALUES ($1, $2, $3, $4) ON CONFLICT (codigo) DO UPDATE SET vagas = excluded.vagas RETURNING id',
    [t.codigo, t.prefixo, t.vagas, gerarTokenTurma()],
  );
  await banco.query('INSERT INTO professor_turma (professor_id, turma_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [p.id, turma.id]);
  for (let n = 1; n <= t.vagas; n++) {
    await banco.query(
      `INSERT INTO alunos (turma_id, matricula, nome, codigo_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (turma_id, matricula) DO UPDATE SET codigo_hash = COALESCE(alunos.codigo_hash, excluded.codigo_hash)`, [
      turma.id, `${t.prefixo}-${n}`, t.nomes[n] ?? `Aluno ${n}`, hashSenha(montarCodigoPessoal(t.prefixo, n, nascimentoFicticio(n))),
    ]);
  }
}
const { createHash } = await import('node:crypto');
for (const m of MODULOS) {
  const texto = serializarPacote(m);
  await banco.query(
    'INSERT INTO pacotes (modulo_id, versao, titulo, sha256, tamanho_bytes, conteudo, enviado_por) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (modulo_id, versao) DO NOTHING',
    [m.id, m.versao, m.titulo, createHash('sha256').update(texto, 'utf8').digest('hex'), Buffer.byteLength(texto, 'utf8'), texto, p.id],
  );
}
console.log(`Administrativo: ${ADMIN_EMAIL} · Professor: ${EMAIL} (senhas de desenvolvimento em ADMIN_SENHA/PROFESSOR_SENHA ou o padrão do script)`);
console.log(`Turmas ${turmas.map((t) => `${t.codigo} (${t.vagas})`).join(' e ')} vinculadas ao professor; ${MODULOS.length} pacotes prontos para liberar.`);
await banco.fechar();
