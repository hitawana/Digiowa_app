import { TURMAS, type Turma } from './fixtures/turmas';

/** Máscara do campo: só A-Z, 0-9 e hífen; hífen automático entre turma e número. */
export function mascararMatricula(v: string): string {
  return v
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/^([A-Z]{2,4})(\d)/, '$1-$2');
}

export type ConferenciaMatricula = { ok: true; turma: Turma; numero: number; matricula: string } | { ok: false; erro: string };

/** Acesso único TURMA-CHAMADA (ex.: JDI-33), com as mesmas mensagens do protótipo. */
export function conferirMatricula(valor: string): ConferenciaMatricula {
  const m = valor.trim().toUpperCase().match(/^([A-Z]{2,4})-?(\d{1,2})$/);
  if (!m) return { ok: false, erro: 'Use turma e número. Ex.: JDI-33.' };
  const turma = TURMAS[m[1]];
  const numero = parseInt(m[2], 10);
  if (!turma) return { ok: false, erro: `Turma ${m[1]} não encontrada. Confira com o professor.` };
  if (numero < 1 || numero > turma.vagas) return { ok: false, erro: `Nº ${numero} não está na lista da ${m[1]}.` };
  return { ok: true, turma, numero, matricula: `${turma.prefixo}-${numero}` };
}
