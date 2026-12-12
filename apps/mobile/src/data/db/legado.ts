import type { SQLiteDatabase } from 'expo-sqlite';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Migração única do armazenamento das Fases 1 e 2 (um JSON por chave em Paths.document,
 * "digiowa.<chave>.json") para o banco. Cada arquivo é lido, gravado no banco e apagado:
 * depois disso só o banco existe. Roda a cada abertura, mas só encontra trabalho uma vez.
 */
const PREFS = ['prefs', 'apresentacao', 'turma', 'sessao', 'alunos', 'prefs-lab'];
// O nome do arquivo trocava tudo fora de [A-Za-z0-9.-] por "_" (ex.: dados.JDI_2026_JDI-12).
const nomeSeguro = (chave: string) => chave.replace(/[^A-Za-z0-9.-]/g, '_');

interface DadosLegados {
  progresso?: Record<string, { unidade?: number; fim?: boolean; respostas?: Record<string, number | string> }>;
  pendencias?: { id: string; mod: string; titulo: string; tipo: string; resumo: string; hora: string }[];
}

export function migrarJsonLegado(b: SQLiteDatabase): void {
  let arquivos: { nome: string; texto: () => string; apagar: () => void }[];
  try {
    arquivos = new Directory(Paths.document)
      .list()
      .filter((f): f is File => f instanceof File && f.name.startsWith('digiowa.') && f.name.endsWith('.json'))
      .map((f) => ({ nome: f.name.slice('digiowa.'.length, -'.json'.length), texto: () => f.textSync(), apagar: () => f.delete() }));
  } catch {
    return; // sem acesso à pasta: nada a migrar
  }
  if (!arquivos.length) return;

  const lido = new Map<string, unknown>();
  for (const a of arquivos) {
    try {
      lido.set(a.nome, JSON.parse(a.texto()));
    } catch {
      // arquivo ilegível: descartado
    }
  }
  // Para achar o aluno de cada "dados.*": as chaves "turma|matrícula" conhecidas.
  const alunos = Object.keys((lido.get('alunos') as Record<string, unknown>) ?? {});
  const sessao = lido.get('sessao') as { turma: string; mat: string } | undefined;
  if (sessao) alunos.push(`${sessao.turma}|${sessao.mat}`);

  b.withTransactionSync(() => {
    for (const chave of PREFS) {
      if (!lido.has(chave)) continue;
      // O que já está no banco é mais novo: não sobrescreve.
      b.runSync('INSERT OR IGNORE INTO preferencias (chave, valor) VALUES (?, ?)', chave, JSON.stringify(lido.get(chave)));
    }
    for (const [nome, valor] of lido) {
      if (!nome.startsWith('dados.')) continue;
      const aluno = alunos.find((k) => nomeSeguro(`dados.${k}`) === nome);
      if (!aluno) continue;
      const d = valor as DadosLegados;
      for (const [mod, p] of Object.entries(d.progresso ?? {})) {
        b.runSync('INSERT OR IGNORE INTO progresso (aluno, modulo_id, unidade, fim) VALUES (?, ?, ?, ?)', aluno, mod, p.unidade ?? 0, p.fim ? 1 : 0);
        for (const [q, v] of Object.entries(p.respostas ?? {})) {
          b.runSync('INSERT OR IGNORE INTO respostas (aluno, modulo_id, questao_id, valor) VALUES (?, ?, ?, ?)', aluno, mod, q, JSON.stringify(v));
        }
      }
      const agora = Date.now();
      (d.pendencias ?? []).forEach((p, i) => {
        b.runSync(
          'INSERT OR IGNORE INTO fila_envio (id, aluno, modulo_id, titulo, tipo, resumo, hora, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          p.id, aluno, p.mod, p.titulo, p.tipo, p.resumo, p.hora, agora - i,
        );
      });
    }
  });
  // "baixas" (download simulado da Fase 2) é substituído pelos comandos; também é apagado.
  for (const a of arquivos) {
    try {
      a.apagar();
    } catch {
      // tenta de novo na próxima abertura (INSERT OR IGNORE evita duplicar)
    }
  }
}
