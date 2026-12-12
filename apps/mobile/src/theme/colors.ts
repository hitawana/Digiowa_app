/**
 * Paleta do protótipo final (versão 3 "Futuro"): base da Edição P&B (tokens.css)
 * com os ajustes de app.css de 11/12 ("paleta validada sem azul").
 * Fonte: prototipo-alta-fidelidade/app/app.css, blocos "AJUSTES 11/12 (b)" e D8.
 */
export type ThemeName = 'light' | 'dark' | 'alto-contraste' | 'daltonismo';

/** Cor das superfícies cheias (botão primário, círculos, barras). Decisão em aberto no protótipo. */
export type ButtonFill = 'granulado' | 'marrom' | 'gradiente';
/** Cor do texto de destaque (marca-texto). Decisão em aberto no protótipo. */
export type MarkFill = 'granulado' | 'marrom' | 'gradiente';

export interface Palette {
  paper: string;
  surface: string;
  surfaceSunken: string;
  ink: string;
  inkSoft: string;
  line: string;
  lineStrong: string;
  accent: string;
  accentHover: string;
  accentTint: string;
  noticeInk: string;
  onAccent: string;
  keyword: string;
  onKeyword: string;
  inverse: string;
  onInverse: string;
  success: string;
  danger: string;
  focus: string;
  /** Cor da sombra dura (deslocamento sem desfoque). */
  shadow: string;
  /** Paleta validada do protótipo (--proto-*). */
  granulado: string;
  grao: string;
  grafite: string;
  marrom: string;
  roxoSuave: string;
  /** Gradiente animado (roxo suave só aqui): 3 tons, sem retorno ao cinza. */
  gradiente: readonly string[];
  /** Grão sutil e brilho de espelho sobre o gradiente (cores já com alfa). */
  graoSutil: string;
  brilho: string;
}

/** Base clara da Edição P&B. */
const pbLight = {
  paper: '#f5f5f2',
  surface: '#ffffff',
  surfaceSunken: '#eaeae6',
  ink: '#0e0e0e',
  inkSoft: '#4a4a48',
  line: '#cfcfcb',
  lineStrong: '#7a7a76',
  keyword: '#4c1d95',
  onKeyword: '#ffffff',
  inverse: '#0e0e0e',
  onInverse: '#f5f5f2',
  success: '#2e6b3f',
  danger: '#b3261e',
  shadow: '#0e0e0e',
};

const protoLight = {
  granulado: '#55554f',
  grao: '#63635c',
  grafite: '#2f3134',
  marrom: '#7a3e1d',
  roxoSuave: '#6e5a9c',
  gradiente: ['#2f3134', '#7a3e1d', '#6e5a9c'],
  graoSutil: 'rgba(255,255,255,0.07)',
  brilho: 'rgba(255,255,255,0.12)',
} as const;

/** "Sem azul": destaque, foco, avisos e estados passam para a paleta validada. */
const light: Palette = {
  ...pbLight,
  ...protoLight,
  accent: protoLight.granulado,
  accentHover: protoLight.grafite,
  accentTint: '#ecebe7',
  noticeInk: protoLight.grafite,
  onAccent: '#ffffff',
  focus: protoLight.marrom,
};

/** Escuro (experimental no protótipo). */
const dark: Palette = {
  paper: '#0e0e0e',
  surface: '#1a1a1a',
  surfaceSunken: '#080808',
  ink: '#f5f5f2',
  inkSoft: '#b5b5b0',
  line: '#3a3a38',
  lineStrong: '#8a8a85',
  keyword: '#c9b6ff',
  onKeyword: '#0e0e0e',
  inverse: '#f5f5f2',
  onInverse: '#0e0e0e',
  success: '#7cc48f',
  danger: '#ff8a80',
  shadow: '#f5f5f2',
  granulado: '#b5b5b0',
  grao: '#c4c4bf',
  grafite: '#d6d6d2',
  marrom: '#e0a77a',
  roxoSuave: '#c4b5e6',
  gradiente: ['#d6d6d2', '#e0a77a', '#c4b5e6'],
  graoSutil: 'rgba(14,14,14,0.06)',
  brilho: 'rgba(255,255,255,0.18)',
  accent: '#b5b5b0',
  accentHover: '#ececea',
  accentTint: '#262624',
  noticeInk: '#d6d6d2',
  onAccent: '#0e0e0e',
  focus: '#e0a77a',
};

/**
 * D8: alto contraste sem azul. Base preto e branco; o destaque segue a cor do botão
 * escolhida (accentFor), sempre lisa e com contraste AAA (>= 7:1) sobre branco.
 * O #0033a0 do protótipo era resquício da base azul da Edição P&B: nenhum estudo
 * em ux/ pede azul, só contraste (D7: 4,5:1 texto, 3:1 ícones).
 */
const altoContraste: Palette = {
  ...light,
  paper: '#ffffff',
  surface: '#ffffff',
  surfaceSunken: '#ffffff',
  ink: '#000000',
  inkSoft: '#000000',
  line: '#000000',
  lineStrong: '#000000',
  accent: protoLight.grafite,
  accentHover: '#000000',
  accentTint: '#ffffff',
  noticeInk: '#000000',
  onAccent: '#ffffff',
  keyword: '#000000',
  onKeyword: '#ffffff',
  success: '#005a1c',
  danger: '#9b0000',
  focus: '#000000',
  shadow: '#000000',
};

/** D8: sem par vermelho/verde. */
const daltonismo: Palette = {
  ...light,
  success: '#005f73',
  danger: '#a63c00',
};

export const palettes: Record<ThemeName, Palette> = {
  light,
  dark,
  'alto-contraste': altoContraste,
  daltonismo,
};

/** Cor do botão primário conforme a escolha em aberto (granulado é o padrão). */
export function accentFor(c: Palette, theme: ThemeName, fill: ButtonFill) {
  if (theme === 'alto-contraste') {
    // Mesma cor do tema ativo, lisa; todas passam de 7:1 com branco (7,5 · 8,3 · 13,0).
    if (fill === 'marrom') return { accent: c.marrom, accentHover: '#5f2f15' };
    if (fill === 'gradiente') return { accent: c.grafite, accentHover: '#000000' };
    return { accent: c.granulado, accentHover: c.grafite };
  }
  const hover = theme === 'dark' ? '#ececea' : undefined;
  if (fill === 'marrom') return { accent: c.marrom, accentHover: hover ?? '#5f2f15' };
  if (fill === 'gradiente') return { accent: c.grafite, accentHover: hover ?? '#1c1d1f' };
  return { accent: c.granulado, accentHover: hover ?? c.grafite };
}

/**
 * Cores de estado e de disciplina. Com "mais cor" desligado tudo fica em ink (P&B puro);
 * ligado (padrão do protótipo) usa a paleta validada.
 */
export function statusColors(c: Palette, theme: ThemeName, maisCor: boolean) {
  if (!maisCor || theme === 'alto-contraste') {
    return { disc: c.ink, baixado: c.inkSoft, verificado: c.ink, concluido: c.ink, enviado: c.ink, errada: c.danger };
  }
  return {
    disc: c.marrom,
    baixado: c.granulado,
    verificado: c.grafite,
    concluido: theme === 'daltonismo' ? '#005f73' : theme === 'dark' ? '#7cc48f' : '#2e6b3f',
    enviado: c.marrom,
    errada: c.danger,
  };
}
