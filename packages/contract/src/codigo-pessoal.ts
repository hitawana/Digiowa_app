/**
 * Código pessoal do aluno (Fase 7, etapa 7.4): sigla da turma + número da chamada + data de
 * nascimento em DDMMAAAA, sem traços (ordem decidida em 16/12). Ex.: JDI, nº 12, 05/03/2012 → JDI1205032012.
 * A API guarda só o hash da forma canônica; a data nunca é guardada aberta.
 */

/** Data real em DDMMAAAA (8 dígitos), entre 1900 e o ano atual. */
export function dataDDMMAAAAValida(ddmmaaaa: string, hoje = new Date()): boolean {
  if (!/^\d{8}$/.test(ddmmaaaa)) return false;
  const dia = Number(ddmmaaaa.slice(0, 2));
  const mes = Number(ddmmaaaa.slice(2, 4));
  const ano = Number(ddmmaaaa.slice(4));
  if (ano < 1900 || ano > hoje.getFullYear()) return false;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

/** Lê a data como o Administrativo digita ("DD/MM/AAAA", "DD-MM-AAAA", "DD.MM.AAAA" ou "DDMMAAAA"). */
export function lerDataNascimento(texto: string): string | null {
  const m = texto.trim().match(/^(\d{1,2})[/.-]?(\d{1,2})[/.-]?(\d{4})$/);
  if (!m) return null;
  const ddmmaaaa = `${m[1].padStart(2, '0')}${m[2].padStart(2, '0')}${m[3]}`;
  // Sem separador só vale com 8 dígitos (evita ler "1232012" de dois jeitos).
  if (!/[/.-]/.test(texto) && texto.trim().length !== 8) return null;
  return dataDDMMAAAAValida(ddmmaaaa) ? ddmmaaaa : null;
}

/** Forma canônica: sigla em maiúsculas + número sem zeros à esquerda + DDMMAAAA. */
export const montarCodigoPessoal = (sigla: string, numero: number, ddmmaaaa: string) => `${sigla.trim().toUpperCase()}${numero}${ddmmaaaa}`;

export interface CodigoPessoalLido {
  sigla: string;
  numero: number;
  nascimento: string;
  /** Forma canônica, a que é comparada com o hash. */
  canonico: string;
}

/**
 * Lê o que o aluno digitou: ignora espaços, traços, barras e pontos e aceita minúsculas.
 * A data são sempre os 8 últimos dígitos; o número é o que sobra entre a sigla e a data.
 * Com `sigla` (a da turma, que a API conhece), ela pode ter dígitos; sem ela, só letras.
 */
export function lerCodigoPessoal(texto: string, sigla?: string): CodigoPessoalLido | null {
  const limpo = texto.toUpperCase().replace(/[\s./-]/g, '');
  let s: string;
  let resto: string;
  if (sigla !== undefined) {
    s = sigla.trim().toUpperCase();
    if (!s || !limpo.startsWith(s)) return null;
    resto = limpo.slice(s.length);
  } else {
    const ms = limpo.match(/^([A-Z]{1,10})(.*)$/);
    if (!ms) return null;
    [, s, resto] = ms;
  }
  const m = resto.match(/^(\d{1,4})(\d{8})$/);
  if (!m) return null;
  const numero = Number(m[1]);
  if (numero < 1 || !dataDDMMAAAAValida(m[2])) return null;
  return { sigla: s, numero, nascimento: m[2], canonico: montarCodigoPessoal(s, numero, m[2]) };
}
