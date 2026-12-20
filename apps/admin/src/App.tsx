import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'

import { formatarTokenTurma } from '@digiowa/contract'

import { api, entrar, ErroApi, lerLista, salvarSessao, sessaoSalva, type AcessoAluno, type Aluno, type AlunoNovo, type Professor, type Sessao, type Turma } from './api.ts'

type Aba = 'professores' | 'turmas' | 'vinculos' | 'acessos'
type Aviso = { tipo: 'ok' | 'erro'; texto: string } | null

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: 'professores', rotulo: 'Professores' },
  { id: 'turmas', rotulo: 'Turmas' },
  { id: 'vinculos', rotulo: 'Vínculos' },
  { id: 'acessos', rotulo: 'Acessos' },
]

const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '')
const dataHora = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'
const ROTULO_ACESSO: Record<AcessoAluno['acesso'], string> = { nunca_acessou: 'Nunca entrou', ativo: 'No app', deslogado: 'Saiu' }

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
function Professores({
  lista,
  aoCriar,
  aoTrocarSenha,
  aoDesbloquear,
}: {
  lista: Professor[]
  aoCriar: (p: { email: string; nome: string; senha: string }) => Promise<void>
  aoTrocarSenha: (id: number, senha: string) => Promise<void>
  aoDesbloquear: (id: number) => Promise<void>
}) {
  const [form, setForm] = useState({ nome: '', email: '', senha: '' })
  const [aviso, setAviso] = useState<Aviso>(null)
  // Reset de senha: um professor por vez, com a senha nova digitada pelo Administrativo.
  const [resetId, setResetId] = useState<number | null>(null)
  const [senhaNova, setSenhaNova] = useState('')
  const [avisoLista, setAvisoLista] = useState<Aviso>(null)

  const agir = async (acao: () => Promise<void>, ok: string) => {
    try {
      await acao()
      setAvisoLista({ tipo: 'ok', texto: ok })
      return true
    } catch (err) {
      setAvisoLista({ tipo: 'erro', texto: (err as Error).message })
      return false
    }
  }

  const trocarSenha = async (e: FormEvent, p: Professor) => {
    e.preventDefault()
    const ok = await agir(() => aoTrocarSenha(p.id, senhaNova), `Senha de ${p.nome} trocada. As sessões abertas dele foram encerradas; passe a senha nova pessoalmente.`)
    if (ok) {
      setResetId(null)
      setSenhaNova('')
    }
  }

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
                  {p.bloqueado_ate && <span className="tag tag--alerta">Bloqueado até {hora(p.bloqueado_ate)}</span>}
                </span>
                <span className="acoes">
                  {p.bloqueado_ate && (
                    <button type="button" className="botao botao--secundario" aria-label={`Desbloquear o login de ${p.nome}`} onClick={() => void agir(() => aoDesbloquear(p.id), `Login de ${p.nome} desbloqueado.`)}>
                      Desbloquear
                    </button>
                  )}
                  <button
                    type="button"
                    className="botao botao--secundario"
                    aria-expanded={resetId === p.id}
                    aria-label={`Trocar a senha de ${p.nome}`}
                    onClick={() => (setResetId(resetId === p.id ? null : p.id), setSenhaNova(''), setAvisoLista(null))}
                  >
                    Trocar senha
                  </button>
                </span>
                {resetId === p.id && (
                  <form className="reset" onSubmit={(e) => void trocarSenha(e, p)}>
                    <Campo rotulo={`Senha nova de ${p.nome}`} ajuda="Mínimo de 8 caracteres. As sessões abertas com a senha antiga são encerradas.">
                      <input type="password" autoComplete="new-password" required minLength={8} maxLength={200} value={senhaNova} onChange={(e) => setSenhaNova(e.target.value)} autoFocus />
                    </Campo>
                    <button className="botao botao--principal">Salvar senha nova</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        <Mensagem aviso={avisoLista} />
      </section>
    </div>
  )
}

// --- Turmas e alunos ---------------------------------------------------------
function Turmas({
  lista,
  aoCriar,
  aoIncluirAlunos,
  aoNovoToken,
}: {
  lista: Turma[]
  aoCriar: (t: { codigo: string; prefixo: string; vagas: number }) => Promise<{ token: string }>
  aoIncluirAlunos: (turmaId: number, alunos: AlunoNovo[]) => Promise<Aluno[]>
  aoNovoToken: (turmaId: number) => Promise<{ token: string; sessoes_encerradas: number }>
}) {
  const [form, setForm] = useState({ codigo: '', prefixo: '', vagas: '40' })
  const [aviso, setAviso] = useState<Aviso>(null)
  const [turmaId, setTurmaId] = useState<number | ''>('')
  const [texto, setTexto] = useState('')
  const [avisoLista, setAvisoLista] = useState<Aviso>(null)
  const [alunos, setAlunos] = useState<Aluno[] | null>(null)
  const [avisoToken, setAvisoToken] = useState<Aviso>(null)

  const turma = lista.find((t) => t.id === turmaId)

  const criar = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const t = await aoCriar({ codigo: form.codigo, prefixo: form.prefixo, vagas: Number(form.vagas) })
      setAviso({ tipo: 'ok', texto: `Turma ${form.codigo} criada. Token da turma: ${formatarTokenTurma(t.token)} (o professor vê no menu da turma).` })
      setForm({ codigo: '', prefixo: '', vagas: '40' })
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  const gerarToken = async (t: Turma) => {
    const ok = window.confirm(
      `Gerar um token novo para ${t.codigo}?\n\nTodos os alunos da turma saem do app e precisam entrar de novo com o token novo. As respostas e notas continuam guardadas.`,
    )
    if (!ok) return
    try {
      const r = await aoNovoToken(t.id)
      setAvisoToken({ tipo: 'ok', texto: `Token novo de ${t.codigo}: ${formatarTokenTurma(r.token)}. ${r.sessoes_encerradas} aparelho(s) saíram.` })
    } catch (err) {
      setAvisoToken({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  const incluir = async (e: FormEvent) => {
    e.preventDefault()
    if (!turma) return
    const { alunos: lidos, invalidas } = lerLista(texto)
    if (invalidas.length) return setAvisoLista({ tipo: 'erro', texto: `Confira as linhas ${invalidas.join(', ')}: use "número; nome; DD/MM/AAAA" com uma data que exista.` })
    if (!lidos.length) return setAvisoLista({ tipo: 'erro', texto: 'Cole pelo menos uma linha no formato "número; nome; DD/MM/AAAA".' })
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
          <Campo rotulo="Alunos" ajuda={`Uma linha por aluno: "número; nome; data de nascimento (DD/MM/AAAA)". A matrícula fica ${turma ? `${turma.prefixo}-número` : 'PREFIXO-número'}. O aluno entra no app com o código ${turma ? turma.prefixo : 'SIGLA'} + número + data (DDMMAAAA). A data não fica guardada; mesmo número atualiza nome e código.`}>
            <textarea rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={'12; Ana; 05/03/2012\n13; Bruno; 14/07/2011'} autoComplete="off" spellCheck={false} />
          </Campo>
          <Mensagem aviso={avisoLista} />
          <button className="botao botao--principal" disabled={!turma}>Gravar lista</button>
          {alunos && (
            <ol className="lista lista--compacta" aria-label={`Alunos de ${turma?.codigo ?? ''}`}>
              {alunos.map((a) => (
                <li key={a.matricula} className="lista__item lista__item--linha">
                  <span className="dado">{a.matricula}</span> {a.nome}
                  {!a.tem_codigo && <span className="tag"> sem data: não entra no app</span>}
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
                  <th scope="col">Token</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((t) => (
                  <tr key={t.id}>
                    <th scope="row">{t.codigo}</th>
                    <td className="dado">{t.prefixo}</td>
                    <td className="dado">{t.alunos} de {t.vagas}</td>
                    <td className="dado">{t.professores.length}</td>
                    <td>
                      <button type="button" className="botao botao--secundario" onClick={() => void gerarToken(t)} aria-label={`Gerar token novo para ${t.codigo}`}>
                        Gerar novo
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Mensagem aviso={avisoToken} />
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

// --- Acessos (7.6) -----------------------------------------------------------
function Acessos({
  turmas,
  verToken,
  listar,
  aoDesbloquear,
  aoLiberarRede,
}: {
  turmas: Turma[]
  verToken: (turmaId: number) => Promise<{ token: string; versao: number }>
  listar: (turmaId: number) => Promise<AcessoAluno[]>
  aoDesbloquear: (turmaId: number, matricula: string) => Promise<void>
  aoLiberarRede: () => Promise<{ liberados: number }>
}) {
  const [turmaId, setTurmaId] = useState<number | ''>('')
  const [alunos, setAlunos] = useState<AcessoAluno[] | null>(null)
  const [token, setToken] = useState<{ token: string; versao: number } | null>(null)
  const [aviso, setAviso] = useState<Aviso>(null)
  const [avisoRede, setAvisoRede] = useState<Aviso>(null)
  const turma = turmas.find((t) => t.id === turmaId)

  const carregar = useCallback(
    async (id: number) => {
      try {
        setAlunos(await listar(id))
      } catch (err) {
        setAviso({ tipo: 'erro', texto: (err as Error).message })
      }
    },
    [listar],
  )

  const escolher = (valor: string) => {
    const id = valor ? Number(valor) : ''
    setTurmaId(id)
    setAlunos(null)
    setToken(null)
    setAviso(null)
    if (id !== '') void carregar(id)
  }

  const mostrarToken = async () => {
    if (!turma) return
    try {
      setToken(await verToken(turma.id))
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  const desbloquear = async (a: AcessoAluno) => {
    if (!turma) return
    try {
      await aoDesbloquear(turma.id, a.matricula)
      setAviso({ tipo: 'ok', texto: `Código de ${a.nome} (${a.matricula}) desbloqueado.` })
      await carregar(turma.id)
    } catch (err) {
      setAviso({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  const liberarRede = async () => {
    try {
      const r = await aoLiberarRede()
      setAvisoRede({ tipo: 'ok', texto: r.liberados ? `${r.liberados} endereço(s) de rede liberado(s).` : 'Nenhuma rede estava bloqueada.' })
    } catch (err) {
      setAvisoRede({ tipo: 'erro', texto: (err as Error).message })
    }
  }

  const bloqueados = alunos?.filter((a) => a.bloqueado_ate).length ?? 0

  return (
    <div className="grade">
      <div className="pilha">
        <section className="vidro vidro--destaque bloco" aria-labelledby="acesso-turma">
          <h2 className="titulo-bloco" id="acesso-turma">Turma</h2>
          <Campo rotulo="Turma">
            <select value={turmaId} onChange={(e) => escolher(e.target.value)}>
              <option value="">Escolha a turma</option>
              {turmas.map((t) => (
                <option key={t.id} value={t.id}>{t.codigo}</option>
              ))}
            </select>
          </Campo>
          {turma && (
            <div className="token-turma">
              {token ? (
                <p>
                  Token da turma: <strong className="dado dado--grande">{formatarTokenTurma(token.token)}</strong>{' '}
                  <span className="texto-apoio">(versão {token.versao})</span>
                </p>
              ) : (
                <button type="button" className="botao botao--secundario" onClick={() => void mostrarToken()}>Ver token da turma</button>
              )}
              <p className="texto-apoio">É o mesmo que o professor vê no menu da turma. Para trocar, use "Gerar novo" na aba Turmas.</p>
            </div>
          )}
        </section>

        <section className="vidro bloco" aria-labelledby="acesso-rede">
          <h2 className="titulo-bloco" id="acesso-rede">Rede da escola</h2>
          <p className="texto-apoio">Muitos tokens errados vindos da mesma rede bloqueiam a entrada dos alunos dessa rede por 15 min. Libere aqui se a turma inteira ficou parada.</p>
          <Mensagem aviso={avisoRede} />
          <button type="button" className="botao botao--secundario" onClick={() => void liberarRede()}>Liberar entrada da rede</button>
        </section>
      </div>

      <section className="vidro bloco" aria-labelledby="acesso-alunos">
        <h2 className="titulo-bloco" id="acesso-alunos">
          {turma ? `Alunos de ${turma.codigo}` : 'Alunos'} {alunos && <span className="contagem">{alunos.length}</span>}
        </h2>
        {!turma ? (
          <p className="texto-apoio">Escolha a turma para ver quem já entrou no app.</p>
        ) : !alunos ? (
          <p className="texto-apoio">Carregando…</p>
        ) : alunos.length === 0 ? (
          <p className="texto-apoio">A turma ainda não tem alunos. Grave a lista na aba Turmas.</p>
        ) : (
          <>
            {bloqueados > 0 && <p className="texto-apoio">{bloqueados} aluno(s) com o código bloqueado por erros seguidos.</p>}
            <div className="tabela-rolagem">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Matrícula</th>
                    <th scope="col">Nome</th>
                    <th scope="col">Acesso</th>
                    <th scope="col">Último acesso</th>
                    <th scope="col">Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {alunos.map((a) => (
                    <tr key={a.matricula}>
                      <th scope="row" className="dado">{a.matricula}</th>
                      <td>{a.nome}</td>
                      <td>{ROTULO_ACESSO[a.acesso]}</td>
                      <td className="dado">{dataHora(a.ultimo_acesso_em)}</td>
                      <td>
                        {!a.tem_codigo && <span className="tag">Sem data: não entra</span>}
                        {a.bloqueado_ate && (
                          <>
                            <span className="tag tag--alerta">Bloqueado até {hora(a.bloqueado_ate)}</span>{' '}
                            <button type="button" className="botao botao--secundario" aria-label={`Desbloquear o código de ${a.nome}`} onClick={() => void desbloquear(a)}>
                              Desbloquear
                            </button>
                          </>
                        )}
                        {a.tem_codigo && !a.bloqueado_ate && <span className="texto-apoio">Ok</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <Mensagem aviso={aviso} />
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
        {aba === 'professores' && (
          <Professores
            lista={professores}
            aoCriar={(p) => depois(() => cliente.criarProfessor(p))().then(() => undefined)}
            aoTrocarSenha={(id, s) => depois(() => cliente.trocarSenhaProfessor(id, s))().then(() => undefined)}
            aoDesbloquear={(id) => depois(() => cliente.desbloquearProfessor(id))().then(() => undefined)}
          />
        )}
        {aba === 'turmas' && (
          <Turmas
            lista={turmas}
            aoCriar={(t) => depois(() => cliente.criarTurma(t))()}
            aoIncluirAlunos={(id, a) => depois(() => cliente.incluirAlunos(id, a))()}
            aoNovoToken={(id) => depois(() => cliente.novoTokenTurma(id))()}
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
        {aba === 'acessos' && (
          <Acessos
            turmas={turmas}
            verToken={(id) => proteger(() => cliente.tokenTurma(id))}
            listar={(id) => proteger(() => cliente.acessos(id))}
            aoDesbloquear={(id, m) => proteger(() => cliente.desbloquearAluno(id, m)).then(() => undefined)}
            aoLiberarRede={() => proteger(() => cliente.liberarRede())}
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
