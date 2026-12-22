import * as SecureStore from 'expo-secure-store';

import { apagar, ler } from './armazenamento';

/**
 * Sessões (JWT do aluno e do professor) no armazenamento seguro do sistema (7.7): Android Keystore
 * via expo-secure-store, fora do banco local comum. A leitura é síncrona, como a do armazenamento,
 * para a rota inicial já sair certa. Até a 7.7 a sessão ficava no banco comum: na primeira leitura
 * o valor antigo vai para o cofre e sai do banco.
 */

/** O SecureStore só aceita [A-Za-z0-9._-] na chave; o resto (e o "_") vira _hex_ para não colidir. */
export const chaveSegura = (chave: string) => `dg.${chave.replace(/[^A-Za-z0-9.-]/g, (ch) => `_${ch.charCodeAt(0).toString(16)}_`)}`;

export function lerSegredo<T>(chave: string, padrao: T): T {
  try {
    const v = SecureStore.getItem(chaveSegura(chave));
    if (v !== null) {
      const valor = JSON.parse(v) as T | null;
      return valor ?? padrao;
    }
  } catch {
    // Cofre indisponível: segue para o valor antigo ou o padrão.
  }
  const antigo = ler<T | null>(chave, null);
  if (antigo === null) return padrao;
  if (gravarSegredo(chave, antigo)) return antigo;
  // Sem cofre o valor antigo não fica mais no banco comum: a pessoa entra de novo.
  apagar(chave);
  return padrao;
}

/** Grava no cofre e garante que não sobra cópia no banco comum. false = cofre indisponível (sessão só na memória). */
export function gravarSegredo(chave: string, valor: unknown): boolean {
  apagar(chave);
  try {
    SecureStore.setItem(chaveSegura(chave), JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

/** A exclusão do SecureStore só existe assíncrona: marca como vazio na hora (leitura síncrona já vê) e apaga depois. */
export function apagarSegredo(chave: string): void {
  apagar(chave);
  const k = chaveSegura(chave);
  try {
    SecureStore.setItem(k, 'null');
  } catch {
    // idem
  }
  SecureStore.deleteItemAsync(k).catch(() => undefined);
}
