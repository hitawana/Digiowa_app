// Cliente das rotas do Administrativo em apps/api (src/app.ts).

export type Professor = { id: number; email: string; nome: string; turmas: string[] }
export type Turma = { id: number; codigo: string; prefixo: string; vagas: number; alunos: number; professores: number[] }
export type Aluno = { matricula: string; nome: string }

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
    chamar<Omit<Turma, 'alunos' | 'professores'>>('POST', '/admin/turmas', t, token),
  incluirAlunos: (turmaId: number, alunos: { numero: number; nome: string }[]) =>
    chamar<Aluno[]>('POST', `/admin/turmas/${turmaId}/alunos`, { alunos }, token),
  vincular: (professor_id: number, turma_id: number) =>
    chamar<unknown>('POST', '/admin/vinculos', { professor_id, turma_id }, token),
  desvincular: (professorId: number, turmaId: number) =>
    chamar<unknown>('DELETE', `/admin/vinculos/${professorId}/${turmaId}`, undefined, token),
})

/** Lê a lista colada, uma linha por aluno: "número; nome" (aceita ; , tab ou espaço depois do número). */
export function lerLista(texto: string): { alunos: { numero: number; nome: string }[]; invalidas: number[] } {
  const alunos: { numero: number; nome: string }[] = []
  const invalidas: number[] = []
  texto.split(/\r?\n/).forEach((linha, i) => {
    if (!linha.trim()) return
    const m = linha.trim().match(/^(\d+)\s*[;,\t ]\s*(.+)$/)
    const numero = m ? Number(m[1]) : NaN
    const nome = m?.[2].trim() ?? ''
    if (!Number.isInteger(numero) || numero < 1 || !nome || nome.length > 120) invalidas.push(i + 1)
    else alunos.push({ numero, nome })
  })
  return { alunos, invalidas }
}
