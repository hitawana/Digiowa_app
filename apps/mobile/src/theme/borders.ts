import type { Palette } from './colors';

/** Todo o sistema é reto: nenhum canto arredondado (exceto círculos dos botões redondos). */
export const radius = 0;

export const border = {
  hairline: 1,
  strong: 2,
  rule: 3,
  heavy: 6,
} as const;

/**
 * Sombras duras: deslocamento sem desfoque. O protótipo final usa 4 px no celular
 * (--sombra-off), e o desabilitado mantém a geometria com sombra em line-strong.
 */
export function shadows(c: Palette) {
  return {
    hard: `4px 4px 0px ${c.shadow}`,
    hardSm: `2px 2px 0px ${c.shadow}`,
    disabled: `4px 4px 0px ${c.lineStrong}`,
    danger: `4px 4px 0px ${c.danger}`,
    /** Anel de foco: 2 px de papel + 3 px da cor de foco. */
    focus: `0px 0px 0px 2px ${c.paper}, 0px 0px 0px 5px ${c.focus}`,
  } as const;
}

/** Estado pressionado: o elemento desce 2 px e a sombra diminui. */
export const pressOffset = 2;
