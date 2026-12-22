import type { BaixarPacoteCommand, CommandState, EstadoDoModulo, ItemFila, MotivoFalha, ModuloNoAparelho as Modulo } from '@digiowa/contract';

import type { DadosAluno, ParteId, Pendencia } from './aluno';
import { db } from './db/banco';

/**
 * Repositório local: tudo que as telas leem e gravam passa por aqui (troca as fixtures da Fase 2).
 * O catálogo fica em memória depois da primeira leitura, para as telas lerem de forma síncrona.
 */

export interface ComandoLocal {
  cmd: BaixarPacoteCommand;
  estado: CommandState;
  motivo?: MotivoFalha;
  erro?: string;
}
export type ItemPendente = Pendencia & ItemFila;

interface LinhaModulo {
  id: string;
  versao: number;
  disciplina_id: string;
  numero: string;
  titulo: string;
  partes: string;
  estado_base: string;
  conteudo: string | null;
}

let cache: { mods: Modulo[]; linhas: Map<string, LinhaModulo> } | null = null;

function carregar() {
  if (cache) return cache;
  const linhas = db().getAllSync<LinhaModulo>('SELECT * FROM modulos ORDER BY ordem');
  const mods = linhas.map<Modulo>((l) =>
    l.conteudo
      ? (JSON.parse(l.conteudo) as Modulo)
      : // Ainda baixando: só os dados do catálogo da turma; o conteúdo chega no pacote.
        { id: l.id, versao: l.versao, disciplinaId: l.disciplina_id, numero: l.numero, titulo: l.titulo, objetivo: '', aula: null, questoes: [], laboratorio: null },
  );
  cache = { mods, linhas: new Map(linhas.map((l) => [l.id, l])) };
  return cache;
}

export const catalogo = (): Modulo[] => carregar().mods;
export const partesPrevistas = (id: string): ParteId[] => JSON.parse(carregar().linhas.get(id)?.partes ?? '[]');
export const conteudoBaixado = (id: string) => !!carregar().linhas.get(id)?.conteudo;
export const estadoBase = (id: string): EstadoDoModulo => (carregar().linhas.get(id)?.estado_base as EstadoDoModulo) ?? 'baixado';

/** Catálogo recebido com a turma: módulos já no aparelho e os que ainda vão chegar por comando. */
export function registrarCatalogo(itens: { m: Modulo; partes: ParteId[]; estadoBase: EstadoDoModulo; comConteudo: boolean }[]) {
  const b = db();
  b.withTransactionSync(() => {
    itens.forEach(({ m, partes, estadoBase: base, comConteudo }, ordem) => {
      b.runSync(
        `INSERT INTO modulos (id, versao, disciplina_id, numero, titulo, partes, estado_base, conteudo, ordem)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET titulo = excluded.titulo, partes = excluded.partes, ordem = excluded.ordem`,
        m.id, m.versao, m.disciplinaId, m.numero, m.titulo, JSON.stringify(partes), base, comConteudo ? JSON.stringify(m) : null, ordem,
      );
    });
  });
  cache = null;
}

/** Pacote verificado: guarda o conteúdo e marca o módulo como verificado. */
export function guardarModulo(m: Modulo) {
  // Módulo liberado depois pelo professor entra no catálogo aqui, no fim da lista.
  const partes: ParteId[] = [...(m.aula ? ['aula' as const] : []), ...(m.questoes.length ? ['questao' as const] : []), ...(m.laboratorio ? ['lab' as const] : [])];
  db().runSync(
    `INSERT INTO modulos (id, versao, disciplina_id, numero, titulo, partes, estado_base, conteudo, ordem)
     VALUES (?, ?, ?, ?, ?, ?, 'verificado', ?, (SELECT COALESCE(MAX(ordem), -1) + 1 FROM modulos))
     ON CONFLICT(id) DO UPDATE SET conteudo = excluded.conteudo, versao = excluded.versao, titulo = excluded.titulo, partes = excluded.partes, estado_base = 'verificado'`,
    m.id, m.versao, m.disciplinaId, m.numero, m.titulo, JSON.stringify(partes), JSON.stringify(m),
  );
  cache = null;
}

// --- Comandos recebidos ------------------------------------------------------
export function listarComandos(): ComandoLocal[] {
  return db()
    .getAllSync<{ comando: string; estado: CommandState; motivo: MotivoFalha | null; erro: string | null }>('SELECT comando, estado, motivo, erro FROM comandos ORDER BY atualizado_em')
    .map((r) => ({ cmd: JSON.parse(r.comando), estado: r.estado, motivo: r.motivo ?? undefined, erro: r.erro ?? undefined }));
}

export function salvarComando(c: ComandoLocal) {
  db().runSync(
    'INSERT OR REPLACE INTO comandos (id_comando, modulo_id, comando, estado, motivo, erro, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
    c.cmd.id_comando, c.cmd.modulo.id, JSON.stringify(c.cmd), c.estado, c.motivo ?? null, c.erro ?? null, Date.now(),
  );
}

// --- Dados do aluno: progresso, respostas e fila de envio --------------------
export function lerDados(aluno: string): DadosAluno {
  const b = db();
  const progresso: DadosAluno['progresso'] = {};
  for (const p of b.getAllSync<{ modulo_id: string; unidade: number; fim: number }>('SELECT modulo_id, unidade, fim FROM progresso WHERE aluno = ?', aluno)) {
    progresso[p.modulo_id] = { unidade: p.unidade, fim: !!p.fim, respostas: {} };
  }
  for (const r of b.getAllSync<{ modulo_id: string; questao_id: string; valor: string }>('SELECT modulo_id, questao_id, valor FROM respostas WHERE aluno = ?', aluno)) {
    (progresso[r.modulo_id] ??= { unidade: 0, fim: false, respostas: {} }).respostas[r.questao_id] = JSON.parse(r.valor);
  }
  const pendencias = itensFila(aluno).map(({ id, mod, titulo, tipo, resumo, hora }) => ({ id, mod, titulo, tipo, resumo, hora }));
  return { progresso, pendencias };
}

/** Grava o estado completo do aluno numa transação (progresso, respostas e o que entrou ou saiu da fila). */
export function gravarDados(aluno: string, d: DadosAluno) {
  const b = db();
  b.withTransactionSync(() => {
    for (const [mod, p] of Object.entries(d.progresso)) {
      b.runSync('INSERT OR REPLACE INTO progresso (aluno, modulo_id, unidade, fim) VALUES (?, ?, ?, ?)', aluno, mod, p.unidade, p.fim ? 1 : 0);
      for (const [q, v] of Object.entries(p.respostas)) {
        b.runSync('INSERT OR REPLACE INTO respostas (aluno, modulo_id, questao_id, valor) VALUES (?, ?, ?, ?)', aluno, mod, q, JSON.stringify(v));
      }
    }
    const ids = d.pendencias.map((p) => p.id);
    b.runSync(`DELETE FROM fila_envio WHERE aluno = ? AND id NOT IN (${ids.map(() => '?').join(',') || "''"})`, aluno, ...ids);
    const agora = Date.now();
    d.pendencias.forEach((p, i) => {
      b.runSync(
        `INSERT INTO fila_envio (id, aluno, modulo_id, titulo, tipo, resumo, hora, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET resumo = excluded.resumo, hora = excluded.hora`,
        p.id, aluno, p.mod, p.titulo, p.tipo, p.resumo, p.hora, agora - i,
      );
    });
  });
}

export function itensFila(aluno: string): ItemPendente[] {
  return db()
    .getAllSync<{ id: string; modulo_id: string; titulo: string; tipo: Pendencia['tipo']; resumo: string; hora: string; criado_em: number; tentativas: number; proxima_em: number }>(
      'SELECT * FROM fila_envio WHERE aluno = ? ORDER BY criado_em DESC',
      aluno,
    )
    .map((r) => ({ id: r.id, mod: r.modulo_id, titulo: r.titulo, tipo: r.tipo, resumo: r.resumo, hora: r.hora, criadoEm: r.criado_em, tentativas: r.tentativas, proximaEm: r.proxima_em }));
}

export function adiarItemFila(i: ItemFila) {
  db().runSync('UPDATE fila_envio SET tentativas = ?, proxima_em = ? WHERE id = ?', i.tentativas, i.proximaEm, i.id);
}
