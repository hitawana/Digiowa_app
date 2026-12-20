// Cliente das rotas do Administrativo em apps/api (src/app.ts).
import { lerDataNascimento, type TokenDaTurma } from '@digiowa/contract'

/** bloqueado_ate: login bloqueado por erros seguidos (ISO); null quando livre. */
export type Professor = { id: number; email: string; nome: string; turmas: string[]; bloqueado_ate: string | null }
export type Turma = { id: number; codigo: string; prefixo: string; vagas: number; alunos: number; professores: number[] }
/** tem_codigo: a lista foi gravada com a data de nascimento (sem ela o aluno não entra no app). */
export type Aluno = { matricula: string; nome: string; tem_codigo: boolean }
/** Situação de acesso do aluno (7.6): código cadastrado, sessão no app e bloqueio do código. */
export type AcessoAluno = Aluno & {
  acesso: 'nunca_acessou' | 'ativo' | 'deslogado'
  primeiro_acesso_em: string | null
  ultimo_acesso_em: string | null
  bloqueado_ate: string | null
}
export type AlunoNovo = { numero: number; nome: string; nascimento: string }

const CHAVE = 'digiowa.admin.sessao'

export type Sessao = { token: string; nome: string }

export const sessaoSalva = (): Sessao | null => {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? 'null')
  } catch {
    return null
  }
}
export const salvarSessao = (s: Sessao | null) =>
  s ? sessionStorage.setItem(CHAVE, JSON.stringify(s)) : sessionStorage.removeItem(CHAVE)

export class ErroApi extends Error {
  readonly status: number
  constructor(mensagem: string, status: number) {
    super(mensagem)
    this.status = status
  }
}

async function chamar<T>(metodo: string, rota: string, corpo?: unknown, token?: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${rota}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
  } catch {
    throw new ErroApi('Sem conexão com a API. Confira se ela está rodando e tente de novo.', 0)
  }
  const dados = await res.json().catch(() => null)
  if (!res.ok) throw new ErroApi(dados?.erro ?? `A API respondeu ${res.status}.`, res.status)
  return dados as T
}

export const entrar = (email: string, senha: string) =>
  chamar<{ token: string; nome: string }>('POST', '/admin/login', { email, senha })

export const api = (token: string) => ({
  professores: () => chamar<Professor[]>('GET', '/admin/professores', undefined, token),
  criarProfessor: (p: { email: string; nome: string; senha: string }) =>
    chamar<Pick<Professor, 'id' | 'email' | 'nome'>>('POST', '/admin/professores', p, token),
  turmas: () => chamar<Turma[]>('GET', '/admin/turmas', undefined, token),
  criarTurma: (t: { codigo: string; prefixo: string; vagas: number }) =>
    chamar<Omit<Turma, 'alunos' | 'professores'> & { token: string; token_versao: number }>('POST', '/admin/turmas', t, token),
  /** Token novo: desloga todos os aparelhos da turma; os dados dos alunos continuam. */
  novoTokenTurma: (turmaId: number) =>
    chamar<TokenDaTurma & { sessoes_encerradas: number }>('POST', `/admin/turmas/${turmaId}/token`, undefined, token),
  /** Token atual (o mesmo que o professor vê no menu da turma). */
  tokenTurma: (turmaId: number) => chamar<TokenDaTurma>('GET', `/admin/turmas/${turmaId}/token`, undefined, token),
  acessos: (turmaId: number) => chamar<AcessoAluno[]>('GET', `/admin/turmas/${turmaId}/alunos`, undefined, token),
  desbloquearAluno: (turmaId: number, matricula: string) =>
    chamar<{ desbloqueado: boolean }>('POST', `/admin/turmas/${turmaId}/alunos/${encodeURIComponent(matricula)}/desbloquear`, undefined, token),
  /** Reset da senha: encerra as sessões abertas do professor e tira o bloqueio. */
  trocarSenhaProfessor: (professorId: number, senha: string) =>
    chamar<{ ok: true; nome: string }>('PUT', `/admin/professores/${professorId}/senha`, { senha }, token),
  desbloquearProfessor: (professorId: number) =>
    chamar<{ desbloqueado: boolean }>('POST', `/admin/professores/${professorId}/desbloquear`, undefined, token),
  /** Token errado repetido bloqueia o endereço de rede da escola: libera todos. */
  liberarRede: () => chamar<{ liberados: number }>('POST', '/admin/bloqueios/rede/liberar', undefined, token),
  incluirAlunos: (turmaId: number, alunos: AlunoNovo[]) =>
    chamar<Aluno[]>('POST', `/admin/turmas/${turmaId}/alunos`, { alunos }, token),
  vincular: (professor_id: number, turma_id: number) =>
    chamar<unknown>('POST', '/admin/vinculos', { professor_id, turma_id }, token),
  desvincular: (professorId: number, turmaId: number) =>
    chamar<unknown>('DELETE', `/admin/vinculos/${professorId}/${turmaId}`, undefined, token),
})

/**
 * Lê a lista colada, uma linha por aluno: "número; nome; DD/MM/AAAA" (separador ; , ou tab).
 * A data vira o código pessoal do aluno na API (só o hash é guardado) e não fica no painel.
 */
export function lerLista(texto: string): { alunos: AlunoNovo[]; invalidas: number[] } {
  const alunos: AlunoNovo[] = []
  const invalidas: number[] = []
  texto.split(/\r?\n/).forEach((linha, i) => {
    if (!linha.trim()) return
    const m = linha.trim().match(/^(\d+)\s*[;,\t]\s*(.+?)\s*[;,\t]\s*([\d/.-]+)$/)
    const numero = m ? Number(m[1]) : NaN
    const nome = m?.[2].trim() ?? ''
    const data = m ? lerDataNascimento(m[3]) : null
    if (!Number.isInteger(numero) || numero < 1 || numero > 9999 || !nome || nome.length > 120 || !data) invalidas.push(i + 1)
    else alunos.push({ numero, nome, nascimento: `${data.slice(0, 2)}/${data.slice(2, 4)}/${data.slice(4)}` })
  })
  return { alunos, invalidas }
}
