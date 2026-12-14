import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'

import { api, entrar, ErroApi, lerLista, salvarSessao, sessaoSalva, type Aluno, type Professor, type Sessao, type Turma } from './api.ts'

type Aba = 'professores' | 'turmas' | 'vinculos'
type Aviso = { tipo: 'ok' | 'erro'; texto: string } | null

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'professores', rotulo: 'Professores' },
  { id: 'turmas', rotulo: 'Turmas' },
  { id: 'vinculos', rotulo: 'Vínculos' },
]

function Campo({ rotulo, ajuda, children }: { rotulo: string; ajuda?: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span className="campo__rotulo">{rotulo}</span>
      {children}
      {ajuda && <span className="campo__ajuda">{ajuda}</span>}
    </label>
  )
}

function Mensagem({ aviso }: { aviso: Aviso }) {
  return (
    <p className={`aviso ${aviso ? `aviso--${aviso.tipo}` : 'aviso--vazio'}`} role={aviso?.tipo === 'erro' ? 'alert' : 'status'}>
      {aviso && (
        <>
          <span className="aviso__marca" aria-hidden="true">{aviso.tipo === 'ok' ? '✓' : '!'}</span>
          {aviso.texto}
        </>
      )}
    </p>
  )
}

// --- Entrar ------------------------------------------------------------------
function Entrar({ aoEntrar }: { aoEntrar: (s: Sessao) => void }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [aviso, setAviso] = useState<Aviso>(null)
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setAviso(null)
    try {
      const r = await entrar(email, senha)
      aoEntrar({ token: r.token, nome: r.nome })
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="entrar">
      <form className="vidro vidro--destaque entrar__cartao" onSubmit={enviar}>
        <p className="chapeu">Painel Administrativo</p>
        <h1 className="titulo-display">Digiowa</h1>
        <p className="texto-apoio">Cadastro de professores, turmas e alunos, e vínculo entre professor e turma.</p>
        <Campo rotulo="E-mail">
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Campo>
        <Campo rotulo="Senha">
          <input type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
        </Campo>
        <Mensagem aviso={aviso} />
        <button className="botao botao--principal" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  )
}

// --- Professores -------------------------------------------------------------
function Professores({ lista, aoCriar }: { lista: Professor[]; aoCriar: (p: { email: string; nome: string; senha: string }) => Promise<void> }) {
  const [form, setForm] = useState({ nome: '', email: '', senha: '' })
  const [aviso, setAviso] = useState<Aviso>(null)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await aoCriar(form)
      setAviso({ tipo: 'ok', texto: `${form.nome} cadastrado.` })
      setForm({ nome: '', email: '', senha: '' })
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  return (
    <div className="grade">
      <form className="vidro vidro--destaque bloco" onSubmit={enviar}>
        <h2 className="titulo-bloco">Novo professor</h2>
        <Campo rotulo="Nome">
          <input required maxLength={120} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        </Campo>
        <Campo rotulo="E-mail">
          <input type="email" required maxLength={120} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Campo>
        <Campo rotulo="Senha inicial" ajuda="Mínimo de 8 caracteres.">
          <input type="password" autoComplete="new-password" required minLength={8} value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} />
        </Campo>
        <Mensagem aviso={aviso} />
        <button className="botao botao--principal">Cadastrar professor</button>
      </form>

      <section className="vidro bloco" aria-labelledby="lista-prof">
        <h2 className="titulo-bloco" id="lista-prof">Professores <span className="contagem">{lista.length}</span></h2>
        {lista.length === 0 ? (
          <p className="texto-apoio">Cadastre o primeiro professor ao lado.</p>
        ) : (
          <ul className="lista">
            {lista.map((p) => (
              <li key={p.id} className="lista__item">
                <strong>{p.nome}</strong>
                <span className="dado">{p.email}</span>
                <span className="tags">
                  {p.turmas.length ? p.turmas.map((t) => <span key={t} className="tag">{t}</span>) : <span className="texto-apoio">Sem turma vinculada</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

// --- Turmas e alunos ---------------------------------------------------------
function Turmas({
  lista,
  aoCriar,
  aoIncluirAlunos,
}: {
  lista: Turma[]
  aoCriar: (t: { codigo: string; prefixo: string; vagas: number }) => Promise<void>
  aoIncluirAlunos: (turmaId: number, alunos: { numero: number; nome: string }[]) => Promise<Aluno[]>
}) {
  const [form, setForm] = useState({ codigo: '', prefixo: '', vagas: '40' })
  const [aviso, setAviso] = useState<Aviso>(null)
  const [turmaId, setTurmaId] = useState<number | ''>('')
  const [texto, setTexto] = useState('')
  const [avisoLista, setAvisoLista] = useState<Aviso>(null)
  const [alunos, setAlunos] = useState<Aluno[] | null>(null)

  const turma = lista.find((t) => t.id === turmaId)

  const criar = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await aoCriar({ codigo: form.codigo, prefixo: form.prefixo, vagas: Number(form.vagas) })
      setAviso({ tipo: 'ok', texto: `Turma ${form.codigo} criada.` })
      setForm({ codigo: '', prefixo: '', vagas: '40' })
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  const incluir = async (e: FormEvent) => {
    e.preventDefault()
    if (!turma) return
    const { alunos: lidos, invalidas } = lerLista(texto)
    if (invalidas.length) return setAvisoLista({ tipo: 'erro', texto: `Confira as linhas ${invalidas.join(', ')}: use "número; nome".` })
    if (!lidos.length) return setAvisoLista({ tipo: 'erro', texto: 'Cole pelo menos uma linha no formato "número; nome".' })
    try {
      const r = await aoIncluirAlunos(turma.id, lidos)
      setAlunos(r)
      setTexto('')
      setAvisoLista({ tipo: 'ok', texto: `${lidos.length} aluno(s) gravado(s) em ${turma.codigo}.` })
    } catch (err) {
      setAvisoLista({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  return (
    <div className="grade">
      <div className="pilha">
        <form className="vidro vidro--destaque bloco" onSubmit={criar}>
          <h2 className="titulo-bloco">Nova turma</h2>
          <Campo rotulo="Código" ajuda="É o que o aluno digita para entrar, por exemplo JDI 2026.">
            <input required maxLength={40} value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} />
          </Campo>
          <div className="linha-campos">
            <Campo rotulo="Prefixo" ajuda="Início da matrícula, por exemplo JDI.">
              <input required maxLength={10} value={form.prefixo} onChange={(e) => setForm({ ...form, prefixo: e.target.value })} />
            </Campo>
            <Campo rotulo="Vagas">
              <input type="number" required min={1} step={1} value={form.vagas} onChange={(e) => setForm({ ...form, vagas: e.target.value })} />
            </Campo>
          </div>
          <Mensagem aviso={aviso} />
          <button className="botao botao--principal">Criar turma</button>
        </form>

        <form className="vidro bloco" onSubmit={incluir}>
          <h2 className="titulo-bloco">Lista de alunos</h2>
          <Campo rotulo="Turma">
            <select required value={turmaId} onChange={(e) => (setTurmaId(e.target.value ? Number(e.target.value) : ''), setAlunos(null), setAvisoLista(null))}>
              <option value="">Escolha a turma</option>
              {lista.map((t) => (
                <option key={t.id} value={t.id}>{t.codigo}</option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Alunos" ajuda={`Uma linha por aluno: "número; nome". A matrícula fica ${turma ? `${turma.prefixo}-número` : 'PREFIXO-número'}. Nome repetido no mesmo número é atualizado.`}>
            <textarea rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'12; Ana\n13; Bruno'} />
          </Campo>
          <Mensagem aviso={avisoLista} />
          <button className="botao botao--principal" disabled={!turma}>Gravar lista</button>
          {alunos && (
            <ol className="lista lista--compacta" aria-label={`Alunos de ${turma?.codigo ?? ''}`}>
              {alunos.map((a) => (
                <li key={a.matricula} className="lista__item lista__item--linha">
                  <span className="dado">{a.matricula}</span> {a.nome}
                </li>
              ))}
            </ol>
          )}
        </form>
      </div>

      <section className="vidro bloco" aria-labelledby="lista-turmas">
        <h2 className="titulo-bloco" id="lista-turmas">Turmas <span className="contagem">{lista.length}</span></h2>
        {lista.length === 0 ? (
          <p className="texto-apoio">Crie a primeira turma ao lado.</p>
        ) : (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Turma</th>
                  <th scope="col">Prefixo</th>
                  <th scope="col">Alunos</th>
                  <th scope="col">Professores</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((t) => (
                  <tr key={t.id}>
                    <th scope="row">{t.codigo}</th>
                    <td className="dado">{t.prefixo}</td>
                    <td className="dado">{t.alunos} de {t.vagas}</td>
                    <td className="dado">{t.professores.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

// --- Vínculos ----------------------------------------------------------------
function Vinculos({
  professores,
  turmas,
  aoVincular,
  aoDesvincular,
}: {
  professores: Professor[]
  turmas: Turma[]
  aoVincular: (p: number, t: number) => Promise<void>
  aoDesvincular: (p: number, t: number) => Promise<void>
}) {
  const [profId, setProfId] = useState<number | ''>('')
  const [turmaId, setTurmaId] = useState<number | ''>('')
  const [aviso, setAviso] = useState<Aviso>(null)

  const prof = professores.find((p) => p.id === profId)
  const vinculadas = prof ? turmas.filter((t) => t.professores.includes(prof.id)) : []
  const livres = prof ? turmas.filter((t) => !t.professores.includes(prof.id)) : []

  const agir = async (acao: () => Promise<void>, ok: string) => {
    try {
      await acao()
      setAviso({ tipo: 'ok', texto: ok })
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  const vincular = (e: FormEvent) => {
    e.preventDefault()
    const t = turmas.find((x) => x.id === turmaId)
    if (!prof || !t) return
    void agir(() => aoVincular(prof.id, t.id), `${t.codigo} vinculada a ${prof.nome}.`).then(() => setTurmaId(''))
  }

  return (
    <div className="grade">
      <form className="vidro vidro--destaque bloco" onSubmit={vincular}>
        <h2 className="titulo-bloco">Vincular turma</h2>
        <p className="texto-apoio">O professor só vê no app as turmas vinculadas aqui. Uma turma pode ter mais de um professor.</p>
        <Campo rotulo="Professor">
          <select required value={profId} onChange={(e) => (setProfId(e.target.value ? Number(e.target.value) : ''), setTurmaId(''), setAviso(null))}>
            <option value="">Escolha o professor</option>
            {professores.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Turma">
          <select required disabled={!prof} value={turmaId} onChange={(e) => setTurmaId(e.target.value ? Number(e.target.value) : '')}>
            <option value="">{prof && !livres.length ? 'Todas as turmas já estão vinculadas' : 'Escolha a turma'}</option>
            {livres.map((t) => (
              <option key={t.id} value={t.id}>{t.codigo}</option>
            ))}
          </select>
        </Campo>
        <Mensagem aviso={aviso} />
        <button className="botao botao--principal" disabled={!prof || turmaId === ''}>Vincular</button>
      </form>

      <section className="vidro bloco" aria-labelledby="lista-vinc">
        <h2 className="titulo-bloco" id="lista-vinc">{prof ? `Turmas de ${prof.nome}` : 'Turmas vinculadas'}</h2>
        {!prof ? (
          <p className="texto-apoio">Escolha um professor para ver e mudar as turmas dele.</p>
        ) : vinculadas.length === 0 ? (
          <p className="texto-apoio">{prof.nome} ainda não tem turma vinculada.</p>
        ) : (
          <ul className="lista">
            {vinculadas.map((t) => (
              <li key={t.id} className="lista__item lista__item--acao">
                <span>
                  <strong>{t.codigo}</strong>
                  <span className="dado"> · {t.alunos} alunos</span>
                </span>
                <button
                  type="button"
                  className="botao botao--secundario"
                  aria-label={`Desvincular ${t.codigo} de ${prof.nome}`}
                  onClick={() => void agir(() => aoDesvincular(prof.id, t.id), `${t.codigo} desvinculada de ${prof.nome}.`)}
                >
                  Desvincular
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

// --- Painel ------------------------------------------------------------------
function Painel({ sessao, aoSair }: { sessao: Sessao; aoSair: () => void }) {
  const [aba, setAba] = useState<Aba>('professores')
  const [professores, setProfessores] = useState<Professor[]>([])
  const [turmas, setTurmas] = useState<Turma[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const cliente = api(sessao.token)

  // Sessão vencida (401) volta para o login; os demais erros sobem para quem chamou.
  const proteger = useCallback(
    async <T,>(f: () => Promise<T>): Promise<T> => {
      try {
        return await f()
      } catch (err) {
        if (err instanceof ErroApi && err.status === 401) aoSair()
        throw err
      }
    },
    [aoSair],
  )

  const carregar = useCallback(async () => {
    const c = api(sessao.token)
    try {
      const [p, t] = await proteger(() => Promise.all([c.professores(), c.turmas()]))
      setProfessores(p)
      setTurmas(t)
      setErro(null)
    } catch (err) {
      setErro((err as Error).message)
    }
  }, [sessao.token, proteger])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const depois = <T,>(f: () => Promise<T>) => async () => {
    const r = await proteger(f)
    await carregar()
    return r
  }

  return (
    <div className="painel">
      <header className="topo vidro">
        <div className="topo__marca">
          <span className="titulo-marca">Digiowa</span>
          <span className="chapeu">Administrativo</span>
        </div>
        <div className="topo__usuario">
          <span className="dado">{sessao.nome}</span>
          <button type="button" className="botao botao--secundario" onClick={aoSair}>Sair</button>
        </div>
      </header>

      <nav className="abas" aria-label="Seções do painel">
        {ABAS.map((a) => (
          <button key={a.id} type="button" className={`aba ${aba === a.id ? 'aba--ativa' : ''}`} aria-current={aba === a.id ? 'page' : undefined} onClick={() => setAba(a.id)}>
            {a.rotulo}
          </button>
        ))}
      </nav>

      <main className="conteudo">
        {erro && (
          <div className="vidro bloco bloco--erro" role="alert">
            <p>{erro}</p>
            <button type="button" className="botao botao--secundario" onClick={() => void carregar()}>Tentar de novo</button>
          </div>
        )}
        {aba === 'professores' && <Professores lista={professores} aoCriar={(p) => depois(() => cliente.criarProfessor(p))().then(() => undefined)} />}
        {aba === 'turmas' && (
          <Turmas
            lista={turmas}
            aoCriar={(t) => depois(() => cliente.criarTurma(t))().then(() => undefined)}
            aoIncluirAlunos={(id, a) => depois(() => cliente.incluirAlunos(id, a))()}
          />
        )}
        {aba === 'vinculos' && (
          <Vinculos
            professores={professores}
            turmas={turmas}
            aoVincular={(p, t) => depois(() => cliente.vincular(p, t))().then(() => undefined)}
            aoDesvincular={(p, t) => depois(() => cliente.desvincular(p, t))().then(() => undefined)}
          />
        )}
      </main>
    </div>
  )
}

export default function App() {
  const [sessao, setSessao] = useState<Sessao | null>(sessaoSalva)

  const mudar = useCallback((s: Sessao | null) => {
    salvarSessao(s)
    setSessao(s)
  }, [])
  const sair = useCallback(() => mudar(null), [mudar])

  return sessao ? <Painel sessao={sessao} aoSair={sair} /> : <Entrar aoEntrar={mudar} />
}
