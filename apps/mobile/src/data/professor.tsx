import type { AcessoAluno, Avaliacao, Correcao, EstadoNaLiberacao } from '@digiowa/contract';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { apagar, gravar, ler } from './armazenamento';
import { apagarSegredo, gravarSegredo, lerSegredo } from './cofre';
import { apagarRascunhos } from './rascunhos';
import { chamar, ErroEnvio } from './servidor';

/** Respostas da API do professor (apps/api, 5.3). */
export interface TurmaProf {
  id: number;
  codigo: string;
  prefixo: string;
  vagas: number;
  alunos: number;
}
export interface LiberacaoTurma {
  id: number;
  modulo_id: string;
  versao: number;
  titulo: string;
  criado_em: string;
  contagens: Record<EstadoNaLiberacao, number>;
}
export interface AlunoNaLiberacao {
  matricula: string;
  nome: string;
  acesso: AcessoAluno;
  estado: EstadoNaLiberacao;
  nota: Correcao | null;
}
export interface FichaAluno {
  aluno: { matricula: string; nome: string; acesso: AcessoAluno; primeiro_acesso_em: string | null; ultimo_acesso_em: string | null };
  modulos: { liberacao_id: number; modulo_id: string; versao: number; titulo: string; estado?: EstadoNaLiberacao; nota: Correcao | null }[];
  respostas: { id_envio: string; modulo_id: string; versao: number; tipo: string; respostas: Record<string, number | string>; finalizada: boolean; correcao: Correcao | null; avaliacoes: Record<string, Avaliacao> }[];
}
export interface PacotePublicado {
  modulo_id: string;
  versao: number;
  titulo: string;
  tamanho_bytes: number;
  criado_em: string;
}

/** Rótulos de tela (sem misturar com os do aluno). */
export const ROTULO_ESTADO: Record<EstadoNaLiberacao, string> = {
  recebido: 'Recebido',
  baixado: 'Baixado',
  enviado: 'Enviado',
  deslogado: 'Deslogado',
  nunca_acessou: 'Nunca acessou',
};
export const ROTULO_ACESSO: Record<AcessoAluno, string> = { ativo: 'Acesso ativo', deslogado: 'Deslogado', nunca_acessou: 'Nunca acessou' };

interface SessaoProf {
  token: string;
  nome: string;
  email: string;
}

interface EstadoProfessor {
  sessaoProf: SessaoProf | null;
  /** Turma escolhida (id). Começa na primeira vinculada. */
  turmaId: number | null;
  escolherTurma: (id: number) => void;
  entrarProf: (email: string, senha: string) => Promise<void>;
  sairProf: () => void;
  /** Chamada autenticada; 401 encerra a sessão (token de 1 dia). */
  api: <T>(metodo: 'GET' | 'POST' | 'PUT', caminho: string, corpo?: unknown) => Promise<T>;
}

const Ctx = createContext<EstadoProfessor | null>(null);

export function ProfessorProvider({ children }: { children: ReactNode }) {
  const [sessaoProf, setSessao] = useState<SessaoProf | null>(() => lerSegredo<SessaoProf | null>('prof.sessao', null));
  const [turmaId, setTurma] = useState<number | null>(() => ler('prof.turma', null));

  const sairProf = useCallback(() => {
    setSessao(null);
    apagarSegredo('prof.sessao');
    // Rascunho do editor é só deste aparelho e desta conta: sair apaga (decisão de 14/12).
    apagarRascunhos();
  }, []);

  const api = useCallback(
    async <T,>(metodo: 'GET' | 'POST' | 'PUT', caminho: string, corpo?: unknown) => {
      if (!sessaoProf) throw new ErroEnvio('Faça login.', 'recusado');
      try {
        return await chamar<T>(metodo, caminho, corpo, sessaoProf.token);
      } catch (e) {
        if ((e as { status?: number }).status === 401) sairProf();
        throw e;
      }
    },
    [sessaoProf, sairProf],
  );

  const entrarProf = useCallback(async (email: string, senha: string) => {
    const r = await chamar<{ token: string; nome: string }>('POST', '/professor/login', { email, senha });
    const s = { token: r.token, nome: r.nome, email };
    setSessao(s);
    gravarSegredo('prof.sessao', s);
  }, []);

  const escolherTurma = useCallback((id: number) => {
    setTurma(id);
    gravar('prof.turma', id);
  }, []);

  const value = useMemo(() => ({ sessaoProf, turmaId, escolherTurma, entrarProf, sairProf, api }), [sessaoProf, turmaId, escolherTurma, entrarProf, sairProf, api]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProfessor(): EstadoProfessor {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProfessor fora do ProfessorProvider');
  return v;
}

/**
 * Busca da API com cópia salva no aparelho (D1: sem rede, o painel mostra a última atualização).
 * `recarregar` refaz a busca; `atualizadoEm` é a hora da última resposta.
 */
export function useDadosProf<T>(caminho: string | null) {
  const { api } = useProfessor();
  const chave = caminho ? `prof.cache.${caminho}` : null;
  const [salvo, setSalvo] = useState<{ dados: T; em: string } | null>(() => (chave ? ler(chave, null) : null));
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tique, setTique] = useState(0);

  useEffect(() => {
    setSalvo(chave ? ler(chave, null) : null);
  }, [chave]);

  useEffect(() => {
    if (!caminho || !chave) return;
    let vivo = true;
    setCarregando(true);
    api<T>('GET', caminho)
      .then((dados) => {
        if (!vivo) return;
        const novo = { dados, em: new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) };
        setSalvo(novo);
        gravar(chave, novo);
        setErro(null);
      })
      .catch((e: Error) => vivo && setErro(e.message))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [api, caminho, chave, tique]);

  const recarregar = useCallback(() => setTique((n) => n + 1), []);
  return { dados: salvo?.dados ?? null, atualizadoEm: salvo?.em ?? null, carregando, erro, recarregar };
}
