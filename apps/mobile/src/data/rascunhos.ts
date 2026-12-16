import type { Modulo } from '@digiowa/contract';

import { apagar, gravar, ler } from './armazenamento';

/**
 * Rascunho do editor (P5): fica só no aparelho do professor, gravado ao tocar em
 * "Salvar para editar depois". Continua salvo ao fechar o app; some ao sair da conta.
 */
export interface Rascunho {
  modulo: Modulo;
  /** Versão publicada de onde a edição partiu. */
  base: number;
  salvoEm: string;
}

const INDICE = 'prof.rascunhos';
const chave = (moduloId: string) => `prof.rascunho.${moduloId}`;

export const lerRascunho = (moduloId: string) => ler<Rascunho | null>(chave(moduloId), null);
export const temRascunho = (moduloId: string) => ler<string[]>(INDICE, []).includes(moduloId);

export function salvarRascunho(moduloId: string, r: Rascunho) {
  gravar(chave(moduloId), r);
  const ids = ler<string[]>(INDICE, []);
  if (!ids.includes(moduloId)) gravar(INDICE, [...ids, moduloId]);
}

export function apagarRascunho(moduloId: string) {
  apagar(chave(moduloId));
  gravar(
    INDICE,
    ler<string[]>(INDICE, []).filter((id) => id !== moduloId),
  );
}

export function apagarRascunhos() {
  for (const id of ler<string[]>(INDICE, [])) apagar(chave(id));
  apagar(INDICE);
}
