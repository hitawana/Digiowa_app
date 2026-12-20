/** Mocks comuns das telas: rotas do expo-router e armazenamento em memória. */
export const rotas = { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => false) };

export const memoria = new Map<string, unknown>();
export const armazenamentoMock = {
  ler: (k: string, padrao: unknown) => (memoria.has(k) ? memoria.get(k) : padrao),
  gravar: (k: string, v: unknown) => void memoria.set(k, v),
  apagar: (k: string) => void memoria.delete(k),
};

/** Parâmetros da rota atual (useLocalSearchParams). */
export const params: Record<string, string> = {};

/**
 * Banco local em memória (o expo-sqlite é nativo). Os dados do aluno ficam em
 * memoria['dados.<turma>|<matrícula>'], o catálogo vem das fixtures.
 */
const { MODULOS, PACOTES_INICIAIS } = require('../src/data/fixtures/modulos');
const vazio = () => ({ progresso: {}, pendencias: [] });
export const repositorioMock = {
  catalogo: () => MODULOS,
  partesPrevistas: () => [],
  conteudoBaixado: () => true,
  estadoBase: (id: string) => PACOTES_INICIAIS[id]?.base ?? 'baixado',
  registrarCatalogo: () => {},
  guardarModulo: () => {},
  listarComandos: () => [],
  salvarComando: () => {},
  lerDados: (aluno: string) => memoria.get(`dados.${aluno}`) ?? vazio(),
  gravarDados: (aluno: string, d: unknown) => void memoria.set(`dados.${aluno}`, d),
  itensFila: (aluno: string) =>
    ((memoria.get(`dados.${aluno}`) as { pendencias: { id: string }[] } | undefined)?.pendencias ?? []).map((p, i) => ({ ...p, criadoEm: -i, tentativas: 0, proximaEm: 0 })),
  adiarItemFila: () => {},
};
export const servidorMock = {
  SERVIDOR: 'http://10.0.2.2:8787',
  /** Constante por padrão (pacotes); os testes do verificador trocam pela de verdade. */
  sha256: jest.fn(async (_t: string) => 'a'.repeat(64)),
  salAleatorio: () => 'sal-de-teste',
  baixarPacote: jest.fn(async () => {
    throw new Error('sem servidor nos testes');
  }),
  enviarResposta: jest.fn(async () => {}),
  conferirTokenTurma: jest.fn(async () => ({ turma: { codigo: 'JDI 2026', prefixo: 'JDI' } })),
  entrarNaApi: jest.fn(async () => ({ token: 't', aluno: { nome: 'Ana', matricula: 'JDI-12' }, turma: { codigo: 'JDI 2026', prefixo: 'JDI', vagas: 40 } })),
  registrarAparelho: jest.fn(async () => ({})),
  buscarComandos: jest.fn(async () => []),
  enviarRecibo: jest.fn(async () => ({})),
  sairNaApi: jest.fn(async () => ({})),
  /** Cliente genérico (telas do professor); cada teste define as respostas. */
  chamar: jest.fn(async (..._args: any[]): Promise<unknown> => {
    throw new Error('sem servidor nos testes');
  }),
  ErroEnvio: class extends Error {
    constructor(m: string, public tipo: string) {
      super(m);
    }
  },
  indicaInstabilidade: (e: { tipo?: string }) => e?.tipo !== 'recusado',
};

/** Rede real do aparelho nos testes (expo-network é nativo). */
export const redeReal = { valor: 'offline' };
