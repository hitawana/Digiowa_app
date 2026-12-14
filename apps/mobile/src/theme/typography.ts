import {
  AtkinsonHyperlegibleMono_400Regular,
  AtkinsonHyperlegibleMono_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-mono';
import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_400Regular_Italic,
  AtkinsonHyperlegibleNext_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { BigShoulders_700Bold } from '@expo-google-fonts/big-shoulders';
import type { TextStyle } from 'react-native';

/** Fontes carregadas com useFonts; o peso vem do arquivo, não de fontWeight. */
export const fontAssets = {
  // Fonte para dislexia: OpenDyslexic (SIL OFL 1.1), arquivos locais em assets/fonts.
  OpenDyslexic_400Regular: require('../../assets/fonts/OpenDyslexic-Regular.otf'),
  OpenDyslexic_700Bold: require('../../assets/fonts/OpenDyslexic-Bold.otf'),
  BigShoulders_700Bold,
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_700Bold,
  AtkinsonHyperlegibleNext_400Regular_Italic,
  AtkinsonHyperlegibleMono_400Regular,
  AtkinsonHyperlegibleMono_700Bold,
};

export const fonts = {
  display: 'BigShoulders_700Bold',
  sans: 'AtkinsonHyperlegibleNext_400Regular',
  sansBold: 'AtkinsonHyperlegibleNext_700Bold',
  sansItalic: 'AtkinsonHyperlegibleNext_400Regular_Italic',
  mono: 'AtkinsonHyperlegibleMono_400Regular',
  monoBold: 'AtkinsonHyperlegibleMono_700Bold',
} as const;

export type FontRoles = { [K in keyof typeof fonts]: string };

/** Com "Fonte para dislexia" ligada, todos os papéis usam a OpenDyslexic (não há itálico local). */
export const fontsDislexia: FontRoles = {
  display: 'OpenDyslexic_700Bold',
  sans: 'OpenDyslexic_400Regular',
  sansBold: 'OpenDyslexic_700Bold',
  sansItalic: 'OpenDyslexic_400Regular',
  mono: 'OpenDyslexic_400Regular',
  monoBold: 'OpenDyslexic_700Bold',
};

/** ux/ D7/D8: escala de fonte do usuário. "grande" é o padrão do app. */
export type FontScaleName = 'menor' | 'grande' | 'extra-grande';
export const fontScales: Record<FontScaleName, number> = {
  menor: 1,
  grande: 1.12,
  'extra-grande': 1.25,
};

interface TypeSpec {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  /** em, como no protótipo; convertido para px na escala. */
  letterSpacing?: number;
  uppercase?: boolean;
  /** Não cresce com a escala de fonte (ex.: etiqueta decorativa, 12 px fixos). */
  fixed?: boolean;
}

/**
 * Rampa usada no protótipo final (app.css + bundle.css). Tudo multiplica pela
 * escala de fonte (--fz), exceto o que é fixo no protótipo.
 * Big Shoulders só de 34 px para cima; manchetes de desktop (64 a 112 px) não entram no app.
 */
const ramp = {
  /** .app-nome: nome do app na apresentação. */
  appName: { fontFamily: fonts.display, fontSize: 56, lineHeight: 50, letterSpacing: 0.01, uppercase: true },
  /** .titulo--xl */
  titleXl: { fontFamily: fonts.display, fontSize: 48, lineHeight: 46, uppercase: true },
  /** .titulo, .h-card__title, .h-dialog__title, .h-state__title */
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 34, uppercase: true },
  deck: { fontFamily: fonts.sansItalic, fontSize: 24, lineHeight: 34 },
  lead: { fontFamily: fonts.sans, fontSize: 20, lineHeight: 32 },
  /** body: 17 px, line-height 1,65 */
  body: { fontFamily: fonts.sans, fontSize: 17, lineHeight: 28 },
  bodyStrong: { fontFamily: fonts.sansBold, fontSize: 17, lineHeight: 28 },
  /** .small, h-card__text, h-field__help */
  small: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 24 },
  /** .h-label, .h-field__label */
  label: { fontFamily: fonts.monoBold, fontSize: 13, lineHeight: 18, letterSpacing: 0.08, uppercase: true },
  /** .h-btn */
  button: { fontFamily: fonts.monoBold, fontSize: 14, lineHeight: 18, letterSpacing: 0.06, uppercase: true },
  /** .barra__titulo */
  barTitle: { fontFamily: fonts.monoBold, fontSize: 13, lineHeight: 18, letterSpacing: 0.08, uppercase: true },
  /** .estado: status do módulo */
  status: { fontFamily: fonts.monoBold, fontSize: 13, lineHeight: 18, letterSpacing: 0.06, uppercase: true },
  /** .mono e metadados (.meta, .card-st, .tipos) */
  mono: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18, letterSpacing: 0.06 },
  monoStrong: { fontFamily: fonts.monoBold, fontSize: 13, lineHeight: 18, letterSpacing: 0.04 },
  data: { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20 },
  /** .etiqueta: 12 px fixos, decorativa. */
  tab: { fontFamily: fonts.monoBold, fontSize: 12, lineHeight: 14, letterSpacing: 0.14, uppercase: true, fixed: true },
  stamp: { fontFamily: fonts.monoBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.1, uppercase: true },
} satisfies Record<string, TypeSpec>;

export type TypeVariant = keyof typeof ramp;

const papelDe = Object.fromEntries(Object.entries(fonts).map(([papel, nome]) => [nome, papel])) as Record<string, keyof typeof fonts>;

/**
 * Com dislexia ligada: troca a família pela OpenDyslexic, tira a caixa alta forçada
 * e o espaçamento extra (o mesmo tratamento do protótipo).
 */
/** Fator dos títulos grandes com a fonte para dislexia (56→39, 48→34, 34→24 px na escala 1). */
const TITULOS_DISLEXIA = { appName: 0.7, titleXl: 0.7, title: 0.7 } as const;

export function buildType(scale: number, dislexia = false): Record<TypeVariant, TextStyle> {
  const out = {} as Record<TypeVariant, TextStyle>;
  for (const [name, spec] of Object.entries(ramp) as [TypeVariant, TypeSpec][]) {
    // A OpenDyslexic é bem mais larga: títulos grandes encolhem para não quebrar em muitas linhas.
    const k = (spec.fixed ? 1 : scale) * (dislexia && name in TITULOS_DISLEXIA ? TITULOS_DISLEXIA[name as keyof typeof TITULOS_DISLEXIA] : 1);
    const fontSize = Math.round(spec.fontSize * k);
    out[name] = {
      fontFamily: dislexia ? fontsDislexia[papelDe[spec.fontFamily]] : spec.fontFamily,
      fontSize,
      // A OpenDyslexic é mais alta: a linha nunca fica menor que o tamanho da letra.
      lineHeight: Math.max(Math.round(spec.lineHeight * k), dislexia ? Math.round(fontSize * 1.3) : 0),
      letterSpacing: !dislexia && spec.letterSpacing ? +(spec.letterSpacing * fontSize).toFixed(2) : 0,
      textTransform: spec.uppercase && !dislexia ? 'uppercase' : 'none',
    };
  }
  return out;
}
