import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isLoaded } from 'expo-font';
import { AccessibilityInfo } from 'react-native';

import { border, pressOffset, radius, shadows } from './borders';
import { accentFor, palettes, statusColors, type ButtonFill, type MarkFill, type ThemeName } from './colors';
import { layout, pixel, spacing, touchMin } from './spacing';
import { buildType, fontScales, fonts, fontsDislexia, type FontRoles, type FontScaleName } from './typography';

/** Preferências do aluno no protótipo final (PREFS_PADRAO em app.js). */
export interface ThemePrefs {
  tema: ThemeName;
  fonte: FontScaleName;
  /** Fonte para dislexia (OpenDyslexic local) em toda a interface. */
  dislexia: boolean;
  /** "Mais cor": cores de estado e disciplina (ligado no protótipo). */
  cor: boolean;
  /** Reduzir animações (D12); também segue o ajuste do sistema. */
  reduzir: boolean;
  botao: ButtonFill;
  marca: MarkFill;
}

export const defaultPrefs: ThemePrefs = {
  tema: 'light',
  fonte: 'grande',
  dislexia: false,
  cor: true,
  reduzir: false,
  botao: 'granulado',
  marca: 'granulado',
};

function buildTheme(prefs: ThemePrefs, systemReduceMotion: boolean) {
  const base = palettes[prefs.tema];
  const colors = { ...base, ...accentFor(base, prefs.tema, prefs.botao) };
  const scale = fontScales[prefs.fonte];
  const highContrast = prefs.tema === 'alto-contraste';
  // Só troca a fonte se o arquivo carregou de verdade; senão segue a letra padrão.
  const dislexia = prefs.dislexia && fonteDislexiaCarregada();
  return {
    name: prefs.tema,
    isDark: prefs.tema === 'dark',
    highContrast,
    colors,
    status: statusColors(colors, prefs.tema, prefs.cor),
    maisCor: prefs.cor,
    /** Superfície cheia do primário: alto contraste fica sempre liso. */
    fill: highContrast ? ('liso' as const) : prefs.botao,
    mark: highContrast ? ('liso' as const) : prefs.marca,
    markColor: highContrast ? '#000000' : prefs.marca === 'marrom' ? colors.marrom : colors.granulado,
    reduceMotion: prefs.reduzir || systemReduceMotion,
    type: buildType(scale, dislexia),
    fontScale: scale,
    dislexia,
    fonts: (dislexia ? fontsDislexia : fonts) as FontRoles,
    spacing,
    layout,
    pixel,
    touchMin,
    radius,
    border,
    shadows: shadows(colors),
    pressOffset,
  };
}

export type Theme = ReturnType<typeof buildTheme>;

export const fonteDislexiaCarregada = () => isLoaded('OpenDyslexic_400Regular') && isLoaded('OpenDyslexic_700Bold');

interface ThemeContextValue {
  theme: Theme;
  prefs: ThemePrefs;
  setPrefs: (next: Partial<ThemePrefs>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
  initialPrefs = defaultPrefs,
  onPrefsChange,
}: {
  children: ReactNode;
  initialPrefs?: Partial<ThemePrefs>;
  /** Chamado a cada mudança feita pelo aluno (para salvar no aparelho). */
  onPrefsChange?: (prefs: ThemePrefs) => void;
}) {
  const [prefs, setAll] = useState<ThemePrefs>({ ...defaultPrefs, ...initialPrefs });
  const [systemReduce, setSystemReduce] = useState(false);
  const primeira = useRef(true);

  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    onPrefsChange?.(prefs);
  }, [prefs, onPrefsChange]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSystemReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReduce);
    return () => sub.remove();
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: buildTheme(prefs, systemReduce),
      prefs,
      setPrefs: (next) => setAll((p) => ({ ...p, ...next })),
    }),
    [prefs, systemReduce],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

function useThemeContext() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme precisa estar dentro de <ThemeProvider>.');
  return ctx;
}

export function useTheme(): Theme {
  return useThemeContext().theme;
}

export function useThemePrefs() {
  const { prefs, setPrefs } = useThemeContext();
  return { prefs, setPrefs };
}
