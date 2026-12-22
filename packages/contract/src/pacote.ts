import { SHA256_HEX } from './push.ts';
import { validarModulo, type Modulo } from './dominio.ts';
import { validarModuloAluno, type ModuloAluno } from './gabarito.ts';

/**
 * Formato do pacote do módulo baixado pelo aparelho: um JSON com manifesto
 * (formato, id, versão) e o conteúdo. O hash SHA-256 é calculado sobre o
 * texto exato do arquivo e vem no comando `baixar_pacote`.
 */
export const PACOTE_FORMATO = 1 as const;

export interface ManifestoPacote {
  formato: typeof PACOTE_FORMATO;
  modulo_id: string;
  versao: number;
}

export interface PacoteModulo {
  manifesto: ManifestoPacote;
  conteudo: Modulo;
}

/** Texto canônico do pacote (o servidor publica exatamente estes bytes). */
export function serializarPacote(m: Modulo): string {
  const pacote: PacoteModulo = { manifesto: { formato: PACOTE_FORMATO, modulo_id: m.id, versao: m.versao }, conteudo: m };
  return JSON.stringify(pacote);
}

export type LeituraPacote<M = Modulo> = { ok: true; modulo: M } | { ok: false; erro: string };

/** Texto canônico do pacote do aluno (7.8): mesmo manifesto, conteúdo sem gabarito em claro. */
export function serializarPacoteDoAluno(m: ModuloAluno): string {
  return JSON.stringify({ manifesto: { formato: PACOTE_FORMATO, modulo_id: m.id, versao: m.versao }, conteudo: m });
}

/** Pacote que o aparelho do aluno baixa: as mesmas conferências, com a validação da versão do aluno. */
export function lerPacoteDoAluno(texto: string, sha256Calculado: string, esperado: { id: string; versao: number; sha256: string }): LeituraPacote<ModuloAluno> {
  return lerPacoteCom(texto, sha256Calculado, esperado, validarModuloAluno);
}

/** Confere hash, manifesto e conteúdo. Qualquer divergência é pacote inválido. */
export function lerPacote(texto: string, sha256Calculado: string, esperado: { id: string; versao: number; sha256: string }): LeituraPacote {
  return lerPacoteCom(texto, sha256Calculado, esperado, validarModulo);
}

function lerPacoteCom<M extends { id: string }>(
  texto: string,
  sha256Calculado: string,
  esperado: { id: string; versao: number; sha256: string },
  validar: (v: unknown) => { ok: true; valor: M } | { ok: false; erros: string[] },
): LeituraPacote<M> {
  if (!SHA256_HEX.test(esperado.sha256) || sha256Calculado.toLowerCase() !== esperado.sha256) {
    return { ok: false, erro: 'Hash não confere: pacote corrompido.' };
  }
  let p: { manifesto?: ManifestoPacote; conteudo?: unknown };
  try {
    p = JSON.parse(texto) as typeof p;
  } catch {
    return { ok: false, erro: 'Pacote ilegível.' };
  }
  const man = p?.manifesto;
  if (man?.formato !== PACOTE_FORMATO) return { ok: false, erro: 'Formato de pacote desconhecido.' };
  if (man.modulo_id !== esperado.id || man.versao !== esperado.versao) return { ok: false, erro: 'Pacote de outro módulo ou versão.' };
  const v = validar(p.conteudo);
  if (!v.ok) return { ok: false, erro: `Conteúdo inválido: ${v.erros[0]}.` };
  if (v.valor.id !== esperado.id) return { ok: false, erro: 'Conteúdo de outro módulo.' };
  return { ok: true, modulo: v.valor };
}

/** Resposta enviada pelo aparelho ao servidor (uma por pendência da fila). */
export const RESPOSTA_CONTRATO_VERSAO = 1 as const;

export interface RespostaEnviada {
  versao_contrato: typeof RESPOSTA_CONTRATO_VERSAO;
  id_envio: string;
  aluno: { turma: string; matricula: string };
  modulo: { id: string; versao: number };
  tipo: 'questao' | 'lab';
  /** Questão: id da questão → índice escolhido ou texto. Lab: resumo da prática. */
  respostas: Record<string, number | string>;
  finalizada: boolean;
  criado_em: string;
}

export function isRespostaEnviada(value: unknown): value is RespostaEnviada {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, any>;
  return (
    v.versao_contrato === RESPOSTA_CONTRATO_VERSAO &&
    typeof v.id_envio === 'string' &&
    typeof v.aluno?.turma === 'string' &&
    typeof v.aluno?.matricula === 'string' &&
    typeof v.modulo?.id === 'string' &&
    Number.isInteger(v.modulo?.versao) &&
    (v.tipo === 'questao' || v.tipo === 'lab') &&
    typeof v.respostas === 'object' &&
    v.respostas !== null &&
    Object.values(v.respostas).every((x) => typeof x === 'number' || typeof x === 'string') &&
    typeof v.finalizada === 'boolean' &&
    typeof v.criado_em === 'string'
  );
}
