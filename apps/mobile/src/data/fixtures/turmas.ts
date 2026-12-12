/** Lista da turma (simulada): o professor cadastra, o aluno só entra. Igual a TURMAS no protótipo. */
export interface Turma {
  codigo: string;
  prefixo: string;
  vagas: number;
  nomes: Record<number, string>;
}

export const TURMAS: Record<string, Turma> = {
  JDI: { codigo: 'JDI 2026', prefixo: 'JDI', vagas: 40, nomes: { 12: 'Ana', 13: 'Bruno' } },
};
