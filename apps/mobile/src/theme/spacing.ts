/** Escala de espaçamento da Edição P&B (grade de 4 px). */
export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
  12: 48,
  16: 64,
} as const;

/** Lado de um pixel da grade de ícones, do grão e do progresso. */
export const pixel = 4;

/** ux/ D9: alvo de toque mínimo de 48 dp (o DS base usa 44). */
export const touchMin = 48;

/**
 * Padrões de grid, espaçamento e componentes do handoff de 11/12
 * (app.css, bloco "PADRÕES DE GRID, ESPAÇAMENTO E COMPONENTES").
 */
export const layout = {
  /** 24 px nos dois lados, em todas as telas. */
  telaMargem: spacing[6],
  /** 20 px: a etiqueta vertical cabe dentro da margem direita. */
  etiquetaLargura: spacing[6] - spacing[1],
  /** 24 px entre seções da tela. */
  ritmoSecao: spacing[6],
  /** 16 px entre blocos de uma seção. */
  ritmoBloco: spacing[4],
  /** 8 px entre rótulo e conteúdo. */
  ritmoItem: spacing[2],
  /** 16 px de padding interno em cards e caixas. */
  cardPad: spacing[4],
  /** Faixa lateral de destaque (card, Lab, objetivo, disciplina). */
  trilho: 6,
  /** Deslocamento da sombra dura; blocos com sombra encolhem este valor. */
  sombraOff: 4,
  /** Botão de ação (par de botões, Lab). */
  btnAlto: 56,
  /** Barra do app: alvo de 48 + 2 × 4. */
  barraAlto: touchMin + 2 * spacing[1],
  /** Fim da tela: 32 px. */
  telaFim: spacing[8],
} as const;
