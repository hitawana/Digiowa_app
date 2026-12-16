/**
 * Tipos de domínio do conteúdo do aluno (Fase 2). Espelham o protótipo final
 * (prototipo-alta-fidelidade/app/app.js: MODULOS, ESTADOS) e o formato dos
 * roteiros em Modulos/*.md: Aula (unidades), Questões e Laboratório.
 */

/** Estados do módulo no aparelho (ESTADOS do protótipo), na ordem do ciclo. */
export const ESTADOS_DO_MODULO = ['baixado', 'verificado', 'concluido', 'enviado'] as const;
export type EstadoDoModulo = (typeof ESTADOS_DO_MODULO)[number];

export interface Disciplina {
  id: string;
  nome: string;
  /** Sigla curta mostrada no card, ex.: ACSO. */
  sigla: string;
  cargaHoraria?: number;
}

/** Uma unidade curta da aula (Tela T4). */
export interface Unidade {
  titulo: string;
  texto: string;
  /** Esquema 2D leve: passos do fluxo, em ordem. */
  esquema?: string[];
  /** Resumo-chave, destaque técnico ou síntese da unidade. */
  destaque?: string;
  /** Foto inserida pelo professor no editor (P5). Vai dentro do pacote único. */
  imagem?: ImagemDaAula;
}

/** Onde a foto aparece na unidade (posição escolhida no editor). */
export const POSICOES_DA_IMAGEM = ['antes_do_texto', 'depois_do_texto', 'depois_do_esquema'] as const;
export type PosicaoDaImagem = (typeof POSICOES_DA_IMAGEM)[number];

/** Foto da Aula embutida no pacote: data URL base64, já reduzida antes do envio. */
export interface ImagemDaAula {
  /** data:image/jpeg|png|webp;base64,... */
  dados: string;
  /** Texto alternativo obrigatório (D10). */
  descricao: string;
  posicao: PosicaoDaImagem;
}

const IMAGEM_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

export interface Aula {
  unidades: Unidade[];
}

export interface QuestaoMultipla {
  id: string;
  tipo: 'multipla';
  enunciado: string;
  opcoes: string[];
  /** Índice da opção correta em `opcoes`. */
  gabarito: number;
  explicacao: string;
}

export interface QuestaoPratica {
  id: string;
  tipo: 'pratica';
  enunciado: string;
  /** Respostas aceitas, comparadas sem caixa e sem espaços extras. */
  aceitas: string[];
  gabaritoTexto: string;
  explicacao: string;
}

/**
 * Questão de foto (L3, etapa 5.4): o aluno fotografa o que fez e o professor avalia depois.
 * A resposta é a foto em data URL (JPEG, PNG ou WebP em base64), enviada junto com as demais.
 */
export interface QuestaoFoto {
  id: string;
  tipo: 'foto';
  enunciado: string;
  /** O que o professor confere na foto. */
  criterio: string;
  explicacao: string;
}

export type Questao = QuestaoMultipla | QuestaoPratica | QuestaoFoto;

export interface Laboratorio {
  tipo: '2d' | '3d';
  nome: string;
  titulo: string;
  tarefa: string;
}

/** Módulo com 1, 2 ou 3 partes: Aula, Questões e Laboratório. */
export interface Modulo {
  id: string;
  /** Numeração do roteiro, ex.: 1.1. */
  numero: string;
  titulo: string;
  disciplinaId: string;
  objetivo: string;
  versao: number;
  aula: Aula | null;
  questoes: Questao[];
  laboratorio: Laboratorio | null;
}

/** Resposta do aluno a uma questão, salva no aparelho. */
export interface Resposta {
  moduloId: string;
  questaoId: string;
  /** Índice escolhido (múltipla) ou texto digitado (prática). */
  valor: number | string;
  respondidaEm: string;
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erros: string[] };

const texto = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

function validarQuestao(q: any, onde: string, erros: string[]) {
  if (!q || typeof q !== 'object') return erros.push(`${onde}: questão ausente`);
  if (!texto(q.id)) erros.push(`${onde}: id vazio`);
  if (!texto(q.enunciado)) erros.push(`${onde}: enunciado vazio`);
  if (!texto(q.explicacao)) erros.push(`${onde}: explicação vazia`);
  if (q.tipo === 'multipla') {
    if (!Array.isArray(q.opcoes) || q.opcoes.length < 2 || !q.opcoes.every(texto)) erros.push(`${onde}: precisa de 2 opções ou mais`);
    else if (!Number.isInteger(q.gabarito) || q.gabarito < 0 || q.gabarito >= q.opcoes.length) erros.push(`${onde}: gabarito fora das opções`);
  } else if (q.tipo === 'pratica') {
    if (!Array.isArray(q.aceitas) || q.aceitas.length === 0 || !q.aceitas.every(texto)) erros.push(`${onde}: sem respostas aceitas`);
    if (!texto(q.gabaritoTexto)) erros.push(`${onde}: gabarito vazio`);
  } else if (q.tipo === 'foto') {
    if (!texto(q.criterio)) erros.push(`${onde}: sem critério de avaliação da foto`);
  } else erros.push(`${onde}: tipo desconhecido`);
}

/** Confere um módulo vindo de pacote ou fixture. Devolve a lista de erros, não lança. */
export function validarModulo(value: unknown): Resultado<Modulo> {
  const erros: string[] = [];
  const m = value as any;
  if (!m || typeof m !== 'object') return { ok: false, erros: ['módulo ausente'] };
  for (const campo of ['id', 'numero', 'titulo', 'disciplinaId', 'objetivo'] as const) {
    if (!texto(m[campo])) erros.push(`${campo} vazio`);
  }
  if (!Number.isInteger(m.versao) || m.versao < 1) erros.push('versao precisa ser inteiro >= 1');

  if (m.aula !== null) {
    if (!m.aula || !Array.isArray(m.aula.unidades) || m.aula.unidades.length === 0) erros.push('aula sem unidades');
    else
      m.aula.unidades.forEach((u: any, i: number) => {
        if (!texto(u?.titulo) || !texto(u?.texto)) erros.push(`unidade ${i + 1}: título ou texto vazio`);
        if (u?.imagem !== undefined) {
          const im = u.imagem;
          if (!im || typeof im.dados !== 'string' || !IMAGEM_DATA_URL.test(im.dados)) erros.push(`unidade ${i + 1}: imagem precisa ser JPEG, PNG ou WebP em base64`);
          if (!texto(im?.descricao)) erros.push(`unidade ${i + 1}: imagem sem descrição`);
          if (!POSICOES_DA_IMAGEM.includes(im?.posicao)) erros.push(`unidade ${i + 1}: posição da imagem inválida`);
          if (im?.posicao === 'depois_do_esquema' && !Array.isArray(u.esquema)) erros.push(`unidade ${i + 1}: imagem depois do esquema numa unidade sem esquema`);
        }
      });
  }
  if (!Array.isArray(m.questoes)) erros.push('questoes precisa ser lista');
  else {
    m.questoes.forEach((q: any, i: number) => validarQuestao(q, `questão ${i + 1}`, erros));
    const ids = m.questoes.map((q: any) => q?.id);
    if (new Set(ids).size !== ids.length) erros.push('ids de questão repetidos');
  }
  if (m.laboratorio !== null) {
    const l = m.laboratorio;
    if (!l || (l.tipo !== '2d' && l.tipo !== '3d') || !texto(l.nome) || !texto(l.titulo) || !texto(l.tarefa)) erros.push('laboratório incompleto');
  }
  const partes = (m.aula ? 1 : 0) + (Array.isArray(m.questoes) && m.questoes.length ? 1 : 0) + (m.laboratorio ? 1 : 0);
  if (partes === 0) erros.push('módulo sem nenhuma parte');

  return erros.length ? { ok: false, erros } : { ok: true, valor: m as Modulo };
}

/** Compara a resposta prática com as aceitas: sem caixa, sem espaços nas pontas e espaços repetidos. */
/** Tamanho máximo da foto de uma resposta, em caracteres da data URL (cerca de 1,1 MB de imagem). */
export const LIMITE_FOTO_RESPOSTA = 1_500_000;

/** Resposta de questão de foto: imagem em data URL dentro do limite. */
export function fotoDaRespostaValida(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.length <= LIMITE_FOTO_RESPOSTA && IMAGEM_DATA_URL.test(valor);
}

export function respostaAceita(q: QuestaoPratica, valor: string): boolean {
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  return q.aceitas.some((a) => norm(a) === norm(valor));
}
