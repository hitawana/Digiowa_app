import { normalizarTokenTurma } from '@digiowa/contract';

/**
 * Verificador local da entrada (7.5): depois de entrar com internet, o aparelho guarda
 * sha256(sal + token + código canônico) para o aluno voltar sem internet, só neste aparelho.
 * Não guarda o token nem o código. O código tem pouca entropia (data de nascimento): o hash
 * evita a leitura direta, não a força bruta por quem já tem o aparelho aberto.
 */
export interface Verificador {
  turma: { codigo: string; prefixo: string };
  matricula: string;
  nome: string;
  sal: string;
  hash: string;
}

type Hash = (texto: string) => Promise<string>;

const material = (sal: string, token: string, canonico: string) => `${sal}|${normalizarTokenTurma(token)}|${canonico}`;

export async function criarVerificador(
  dados: Omit<Verificador, 'sal' | 'hash'>,
  token: string,
  canonico: string,
  sha256: Hash,
  sal: string,
): Promise<Verificador> {
  return { ...dados, sal, hash: await sha256(material(sal, token, canonico)) };
}

/** Procura, entre os verificadores do aparelho, o que confere com o token e o código digitados. */
export async function conferirVerificador(lista: Verificador[], token: string, canonico: string, sha256: Hash): Promise<Verificador | null> {
  for (const v of lista) if ((await sha256(material(v.sal, token, canonico))) === v.hash) return v;
  return null;
}
