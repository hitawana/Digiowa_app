import { db } from './db/banco';

/**
 * Preferências e sessão (o localStorage "digiowa.hf.*" do protótipo), na tabela
 * `preferencias` do banco local. Leitura síncrona para a rota inicial já sair certa;
 * falhas viram o valor padrão, sem quebrar a tela.
 */
export function ler<T>(chave: string, padrao: T): T {
  try {
    const r = db().getFirstSync<{ valor: string }>('SELECT valor FROM preferencias WHERE chave = ?', chave);
    return r ? (JSON.parse(r.valor) as T) : padrao;
  } catch {
    return padrao;
  }
}

export function gravar(chave: string, valor: unknown): void {
  try {
    db().runSync('INSERT OR REPLACE INTO preferencias (chave, valor) VALUES (?, ?)', chave, JSON.stringify(valor));
  } catch {
    // Sem banco: o app segue com o estado em memória.
  }
}

export function apagar(chave: string): void {
  try {
    db().runSync('DELETE FROM preferencias WHERE chave = ?', chave);
  } catch {
    // idem
  }
}
