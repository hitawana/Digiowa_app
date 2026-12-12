/**
 * As 12 telas do protótipo final (prototipo-alta-fidelidade/app/app.js: TELAS,
 * TITULOS, SEM_VOLTAR e SEM_CG). Só navegação: dados e regras entram na Fase 2.
 */
export type Rota =
  | 'apresentacao'
  | 'acesso'
  | 'inicio'
  | 'pastas'
  | 'modulo'
  | 'resultado'
  | 'pendencias'
  | 'disciplinas'
  | 'disciplina'
  | 'perfil'
  | 'ajustes'
  | 'ajuda';

export interface ConfigRota {
  /** Título da barra (TITULOS). Módulo, pastas e disciplina mostram o nome real na Fase 2. */
  titulo: string;
  /** Esquerda da barra: menu só no início; sem botão em apresentação e acesso (SEM_VOLTAR). */
  esquerda: 'menu' | 'voltar' | 'nada';
  /** Barra de conexão e barra do app (SEM_CG = apresentação). */
  chrome: boolean;
  /** Botão "Aa" só com sessão aberta (depois do acesso). */
  aa: boolean;
  /** Próximas telas alcançáveis a partir desta no protótipo. */
  segue: { rota: Rota; rotulo: string }[];
}

export const ROTAS: Record<Rota, ConfigRota> = {
  apresentacao: { titulo: 'Digiowa', esquerda: 'nada', chrome: false, aa: false, segue: [{ rota: 'acesso', rotulo: 'Começar' }] },
  acesso: { titulo: 'Entrar', esquerda: 'nada', chrome: true, aa: false, segue: [{ rota: 'inicio', rotulo: 'Entrar' }] },
  inicio: {
    titulo: 'Meus módulos',
    esquerda: 'menu',
    chrome: true,
    aa: true,
    segue: [
      { rota: 'pastas', rotulo: 'Abrir módulo' },
      { rota: 'disciplinas', rotulo: 'Disciplinas' },
      { rota: 'ajustes', rotulo: 'Ajustes' },
      { rota: 'pendencias', rotulo: 'Pendências' },
      { rota: 'perfil', rotulo: 'Perfil' },
      { rota: 'ajuda', rotulo: 'Como funciona' },
    ],
  },
  pastas: { titulo: 'Módulo', esquerda: 'voltar', chrome: true, aa: true, segue: [{ rota: 'modulo', rotulo: 'Abrir parte' }] },
  modulo: { titulo: 'Módulo', esquerda: 'voltar', chrome: true, aa: true, segue: [{ rota: 'resultado', rotulo: 'Ver resultado' }] },
  resultado: { titulo: 'Resultado', esquerda: 'voltar', chrome: true, aa: true, segue: [{ rota: 'inicio', rotulo: 'Meus módulos' }] },
  pendencias: { titulo: 'Pendências', esquerda: 'voltar', chrome: true, aa: true, segue: [] },
  disciplinas: { titulo: 'Disciplinas', esquerda: 'voltar', chrome: true, aa: true, segue: [{ rota: 'disciplina', rotulo: 'Abrir disciplina' }] },
  disciplina: { titulo: 'Disciplina', esquerda: 'voltar', chrome: true, aa: true, segue: [{ rota: 'pastas', rotulo: 'Abrir módulo' }] },
  perfil: { titulo: 'Perfil', esquerda: 'voltar', chrome: true, aa: true, segue: [] },
  ajustes: { titulo: 'Ajustes', esquerda: 'voltar', chrome: true, aa: true, segue: [] },
  ajuda: { titulo: 'Como funciona', esquerda: 'voltar', chrome: true, aa: true, segue: [] },
};
