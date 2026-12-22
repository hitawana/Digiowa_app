import { validarModulo, type Modulo, type QuestaoFoto, type QuestaoMultipla, type QuestaoPratica, type Resultado } from './dominio.ts';
import { SHA256_HEX } from './push.ts';

/**
 * Gabarito no pacote do aluno (7.8). O servidor guarda a versão do professor (com gabarito) e serve
 * ao aluno uma versão em que cada resposta certa vira sha256(material), com um sal por pacote.
 * A nota oficial continua no servidor. Limite real: o hash só impede a leitura casual do arquivo;
 * na múltipla escolha bastam poucas tentativas para achar a opção certa.
 */
export interface QuestaoMultiplaAluno extends Omit<QuestaoMultipla, 'gabarito'> {
  gabaritoHash: string;
}
export interface QuestaoPraticaAluno extends Omit<QuestaoPratica, 'aceitas' | 'gabaritoTexto'> {
  aceitasHash: string[];
}
export type QuestaoAluno = QuestaoMultiplaAluno | QuestaoPraticaAluno | QuestaoFoto;
export interface ModuloAluno extends Omit<Modulo, 'questoes'> {
  questoes: QuestaoAluno[];
  /** Sal do pacote (32 hex), sorteado pelo servidor na publicação. */
  sal: string;
}
/** O aparelho guarda os dois formatos: o do aluno (baixado) e o das fixtures embutidas. */
export type ModuloNoAparelho = Modulo | ModuloAluno;

export const SAL_PACOTE = /^[0-9a-f]{32}$/;

/** Mesma regra da correção: sem caixa, sem espaços nas pontas e sem espaços repetidos. */
export const normalizarResposta = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Texto que entra no hash: sal + questão + resposta normalizada (índice na múltipla). */
export const materialGabarito = (sal: string, questaoId: string, resposta: number | string) =>
  `digiowa-gabarito|${sal}|${questaoId}|${typeof resposta === 'number' ? `n:${resposta}` : `t:${normalizarResposta(resposta)}`}`;

/** Versão do aluno a partir da do professor (no servidor, com o sha256 síncrono do Node). */
export function paraModuloDoAluno(m: Modulo, sal: string, hash: (texto: string) => string): ModuloAluno {
  const questoes = m.questoes.map((q): QuestaoAluno => {
    if (q.tipo === 'multipla') {
      const { gabarito, ...resto } = q;
      return { ...resto, gabaritoHash: hash(materialGabarito(sal, q.id, gabarito)) };
    }
    if (q.tipo === 'pratica') {
      const { aceitas, gabaritoTexto: _texto, ...resto } = q;
      return { ...resto, aceitasHash: [...new Set(aceitas.map((a) => hash(materialGabarito(sal, q.id, a))))].sort() };
    }
    return q;
  });
  return { ...m, questoes, sal };
}

export const ehModuloDoAluno = (m: ModuloNoAparelho): m is ModuloAluno => typeof (m as ModuloAluno).sal === 'string';

/** Confere a versão do aluno: nada de gabarito em claro, hashes bem formados e o resto como no módulo comum. */
export function validarModuloAluno(value: unknown): Resultado<ModuloAluno> {
  const m = value as any;
  if (!m || typeof m !== 'object') return { ok: false, erros: ['módulo ausente'] };
  const erros: string[] = [];
  if (typeof m.sal !== 'string' || !SAL_PACOTE.test(m.sal)) erros.push('sal do pacote inválido');
  if (!Array.isArray(m.questoes)) return validarModulo(m) as Resultado<never>;
  // Sombra com respostas fictícias só para reaproveitar a validação do resto do módulo.
  const sombra = {
    ...m,
    questoes: m.questoes.map((q: any, i: number) => {
      const onde = `questão ${i + 1}`;
      if (q?.tipo === 'multipla') {
        if ('gabarito' in q) erros.push(`${onde}: gabarito em claro no pacote do aluno`);
        if (typeof q.gabaritoHash !== 'string' || !SHA256_HEX.test(q.gabaritoHash)) erros.push(`${onde}: gabarito sem hash`);
        const { gabaritoHash: _h, ...resto } = q;
        return { ...resto, gabarito: 0 };
      }
      if (q?.tipo === 'pratica') {
        if ('aceitas' in q || 'gabaritoTexto' in q) erros.push(`${onde}: gabarito em claro no pacote do aluno`);
        if (!Array.isArray(q.aceitasHash) || !q.aceitasHash.length || !q.aceitasHash.every((h: unknown) => typeof h === 'string' && SHA256_HEX.test(h)))
          erros.push(`${onde}: respostas aceitas sem hash`);
        const { aceitasHash: _h, ...resto } = q;
        return { ...resto, aceitas: ['-'], gabaritoTexto: '-' };
      }
      return q;
    }),
  };
  const v = validarModulo(sombra);
  if (!v.ok) erros.push(...v.erros);
  return erros.length ? { ok: false, erros } : { ok: true, valor: m as ModuloAluno };
}

export interface CorrecaoNoAparelho {
  ok: boolean;
  /** Índice da opção certa (múltipla), quando dá para saber; null nas demais. */
  gabarito: number | null;
}

/** Correção local, só para o aluno ver o resultado; a nota oficial é a do servidor. */
export async function corrigirNoAparelho(
  q: QuestaoMultipla | QuestaoPratica | QuestaoMultiplaAluno | QuestaoPraticaAluno,
  valor: number | string | undefined,
  sal: string | undefined,
  sha256: (texto: string) => Promise<string> | string,
): Promise<CorrecaoNoAparelho> {
  if (q.tipo === 'multipla') {
    if ('gabarito' in q) return { ok: valor === q.gabarito, gabarito: q.gabarito };
    let certa: number | null = null;
    for (let i = 0; i < q.opcoes.length && sal; i++) if ((await sha256(materialGabarito(sal, q.id, i))) === q.gabaritoHash) certa = i;
    return { ok: certa !== null && valor === certa, gabarito: certa };
  }
  if (typeof valor !== 'string' || !valor.trim()) return { ok: false, gabarito: null };
  if ('aceitas' in q) return { ok: q.aceitas.some((a) => normalizarResposta(a) === normalizarResposta(valor)), gabarito: null };
  return { ok: !!sal && q.aceitasHash.includes(await sha256(materialGabarito(sal, q.id, valor))), gabarito: null };
}
