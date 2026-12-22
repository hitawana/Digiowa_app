import { ESTADOS_DO_MODULO, type EstadoDoModulo, type ModuloNoAparelho as Modulo } from '@digiowa/contract';

import type { Rede } from '@/components';

import { DISCIPLINAS } from './fixtures/modulos';
import { catalogo, conteudoBaixado, estadoBase, partesPrevistas } from './repositorio';

/**
 * Dados do aluno no aparelho e as regras de estado dos módulos
 * (dados, prog, estadoDe, statusCard, partes e disciplinas do protótipo).
 */

export interface ProgressoModulo {
  unidade: number;
  respostas: Record<string, number | string>;
  fim: boolean;
}
export interface Pendencia {
  id: string;
  mod: string;
  titulo: string;
  tipo: 'Questão' | 'Lab';
  resumo: string;
  hora: string;
}
export interface DadosAluno {
  progresso: Record<string, ProgressoModulo>;
  pendencias: Pendencia[];
}
export const dadosVazios = (): DadosAluno => ({ progresso: {}, pendencias: [] });

export const ROTULO_ESTADO: Record<EstadoDoModulo, string> = {
  baixado: 'Baixado',
  verificado: 'Verificado',
  concluido: 'Concluído',
  enviado: 'Enviado',
};
export const FILTROS: ('todos' | EstadoDoModulo)[] = ['todos', ...ESTADOS_DO_MODULO];

export type ParteId = 'aula' | 'questao' | 'lab';
export const ROTULO_PARTE: Record<ParteId, string> = { aula: 'Aula', questao: 'Questão', lab: 'Laboratório' };

export const moduloPorId = (id: string) => catalogo().find((m) => m.id === id);
export const disciplinaDe = (m: Modulo) => DISCIPLINAS.find((d) => d.id === m.disciplinaId)!;

/** Partes presentes no módulo, na ordem Aula, Questão, Laboratório. */
export function partes(m: Modulo): ParteId[] {
  // Pacote ainda não chegou: as partes vêm do catálogo da turma.
  if (!m.aula && !m.questoes.length && !m.laboratorio && !conteudoBaixado(m.id)) return partesPrevistas(m.id);
  const out: ParteId[] = [];
  if (m.aula) out.push('aula');
  if (m.questoes.length) out.push('questao');
  if (m.laboratorio) out.push('lab');
  return out;
}
export const tiposTexto = (m: Modulo) => partes(m).map((p) => ROTULO_PARTE[p]);

export const pendenciasDoModulo = (d: DadosAluno, id: string) => d.pendencias.filter((p) => p.mod === id).length;

export function estadoDe(m: Modulo, d: DadosAluno): EstadoDoModulo {
  const p = d.progresso[m.id];
  if (p?.fim) return pendenciasDoModulo(d, m.id) > 0 ? 'concluido' : 'enviado';
  return estadoBase(m.id);
}

export type StatusCard = { id: 'baixando' | 'novo' | 'andamento' | EstadoDoModulo; rotulo: string };

/** Status do card: download · novo · em andamento · concluído/enviado. */
export function statusCard(m: Modulo, d: DadosAluno, pct: number, rede: Rede, falhou?: 'rede' | 'pacote'): StatusCard {
  if (falhou === 'pacote') return { id: 'baixando', rotulo: 'Pacote com erro' };
  if (pct < 100) return { id: 'baixando', rotulo: rede === 'offline' ? `Download parado ${pct}%` : `Baixando ${pct}%` };
  const p = d.progresso[m.id];
  if (!p) return { id: 'novo', rotulo: 'Baixado' };
  if (!p.fim) return { id: 'andamento', rotulo: 'Em andamento' };
  const e = estadoDe(m, d);
  return { id: e, rotulo: ROTULO_ESTADO[e] };
}

/** Resumo de cada pasta (parte) do módulo. */
export function resumoParte(m: Modulo, parte: ParteId, d: DadosAluno): string {
  const p = d.progresso[m.id];
  if (parte === 'aula') {
    const n = m.aula?.unidades.length ?? 0;
    return `Unidade ${Math.min(p?.unidade ?? 0, n - 1) + 1} de ${n}`;
  }
  if (parte === 'questao') {
    if (p?.fim) return 'Finalizada';
    const feitas = m.questoes.filter((q) => p?.respostas[q.id] !== undefined && p.respostas[q.id] !== '').length;
    return `${feitas} de ${m.questoes.length} respondidas`;
  }
  return m.laboratorio?.tipo === '3d' ? '2D leve e 3D opcional' : 'Laboratório 2D';
}

/** Disciplinas com os módulos de cada uma, na ordem dos módulos. */
export function disciplinasComModulos() {
  return DISCIPLINAS.map((disc) => ({ disc, mods: catalogo().filter((m) => m.disciplinaId === disc.id) })).filter((x) => x.mods.length);
}


/** Histórico de exemplo do aluno 12 (semearAluno do protótipo), para testar pendências. */
export function dadosDeExemplo(): DadosAluno {
  return {
    progresso: {
      'lpoo-2-2': { unidade: 0, respostas: { q1: 1, q2: 2, q3: 1, q4: '5' }, fim: true },
      'acso-1-1': { unidade: 1, respostas: { q1: 1 }, fim: false },
    },
    pendencias: [
      { id: 's1', mod: 'lpoo-2-2', titulo: 'Laços de repetição e conversão de código', tipo: 'Questão', resumo: 'Finalizada', hora: 'Ontem 17:42' },
      { id: 's2', mod: 'acso-1-1', titulo: 'Camadas do sistema: hardware, firmware, SO e drivers', tipo: 'Questão', resumo: '1 de 4 respondidas', hora: '08:10' },
    ],
  };
}

const agora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Progresso do módulo, criado vazio se ainda não existe (prog do protótipo). */
export function progresso(d: DadosAluno, id: string): ProgressoModulo {
  return d.progresso[id] ?? { unidade: 0, respostas: {}, fim: false };
}

/** Grava o progresso e atualiza (ou cria) a pendência daquele tipo, mais nova no topo. */
export function salvarProgresso(
  d: DadosAluno,
  m: Modulo,
  p: ProgressoModulo,
  pendencia?: { tipo: Pendencia['tipo']; resumo: string },
): DadosAluno {
  let pendencias = d.pendencias;
  if (pendencia) {
    const hora = agora();
    const ex = pendencias.find((x) => x.mod === m.id && x.tipo === pendencia.tipo);
    pendencias = ex
      ? pendencias.map((x) => (x === ex ? { ...x, resumo: pendencia.resumo, hora } : x))
      : [{ id: `p${Date.now()}`, mod: m.id, titulo: m.titulo, tipo: pendencia.tipo, resumo: pendencia.resumo, hora }, ...pendencias];
  }
  return { progresso: { ...d.progresso, [m.id]: p }, pendencias };
}

export const respondidas = (m: Modulo, p: ProgressoModulo) =>
  m.questoes.filter((q) => p.respostas[q.id] !== undefined && p.respostas[q.id] !== '').length;
