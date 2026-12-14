import { useId } from 'react';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { StyleSheet } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/** Ícones de pixel (h-px) do protótipo, em grade 5 × 5. */
const ICONS = {
  menu: ['11111', '00000', '11111', '00000', '11111'],
  voltar: ['00100', '01000', '11111', '01000', '00100'],
  seta: ['00100', '00010', '11111', '00010', '00100'],
  fechar: ['10001', '01010', '00100', '01010', '10001'],
  // Partes do módulo (PARTES do protótipo): Aula, Questão, Laboratório.
  aula: ['11111', '00000', '11111', '00000', '11100'],
  questao: ['01110', '00010', '00100', '00000', '00100'],
  lab: ['01110', '00100', '00100', '01110', '11111'],
} as const;

export type PixelIconName = keyof typeof ICONS;

function rects(rows: readonly string[]) {
  const out: { x: number; y: number }[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '1') out.push({ x, y });
  });
  return out;
}

/** Ícone sempre decorativo: o rótulo acessível fica no botão (D10). */
export function PixelIcon({ name, size = 20, color }: { name: PixelIconName; size?: number; color?: string }) {
  const t = useTheme();
  const rows = ICONS[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 5 5" accessibilityElementsHidden importantForAccessibility="no">
      {rects(rows).map((r) => (
        <Rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={1} height={1} fill={color ?? t.colors.ink} />
      ))}
    </Svg>
  );
}

/**
 * Fonte pixelada própria do protótipo (textoPixel em app.js): grade de 8 linhas,
 * linha 0 para acento. Só existem os glifos desenhados no protótipo.
 */
const GLYPHS: Record<string, string[]> = {
  E: ['', '11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  T: ['', '11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  I: ['', '111', '010', '010', '010', '010', '010', '111'],
  n: ['', '0000', '0000', '1110', '1001', '1001', '1001', '1001'],
  s: ['', '0000', '0000', '0111', '1000', '0110', '0001', '1110'],
  i: ['', '1', '0', '1', '1', '1', '1', '1'],
  o: ['', '0000', '0000', '0110', '1001', '1001', '1001', '0110'],
  c: ['', '0000', '0000', '0111', '1000', '1000', '1000', '0111'],
  é: ['0001', '0010', '0000', '0110', '1001', '1111', '1000', '0111'],
};

export function hasPixelGlyphs(text: string) {
  return Array.from(text).every((ch) => ch === ' ' || ch in GLYPHS);
}

export function PixelText({ text, height, color }: { text: string; height?: number; color?: string }) {
  const t = useTheme();
  // Fonte para dislexia: o texto pixelado vira texto comum na fonte escolhida.
  if (t.dislexia) {
    return (
      <Text variant="monoStrong" style={color ? { color } : undefined}>
        {text}
      </Text>
    );
  }
  const cells: { x: number; y: number }[] = [];
  let x = 0;
  for (const ch of Array.from(text)) {
    if (ch === ' ') {
      x += 3;
      continue;
    }
    const g = GLYPHS[ch];
    if (!g) continue;
    const w = Math.max(...g.map((l) => l.length));
    g.forEach((line, y) => {
      for (let c = 0; c < line.length; c++) if (line[c] === '1') cells.push({ x: x + c, y });
    });
    x += w + 1;
  }
  const vw = Math.max(x - 1, 1);
  const h = height ?? Math.round(14 * t.fontScale);
  return (
    <Svg
      width={(h * vw) / 8}
      height={h}
      viewBox={`0 0 ${vw} 8`}
     
      accessibilityRole="image"
      accessibilityLabel={text}
    >
      {cells.map((r) => (
        <Rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={1} height={1} fill={color ?? t.colors.inkSoft} />
      ))}
    </Svg>
  );
}

/**
 * Quadriculado de 4 px (conic-gradient do protótipo): grão do botão granulado
 * e véu pontilhado do h-scrim.
 */
export function CheckerFill({ color }: { color: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <Pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse">
          <Rect x={2} y={0} width={2} height={2} fill={color} />
          <Rect x={0} y={2} width={2} height={2} fill={color} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Pontos de 1 px espalhados num ladrilho de 16 px (posições fixas, sem padrão diagonal): grão sutil, estático e barato. */
const GRAO_PONTOS = [
  [0, 3], [0, 4], [1, 12], [2, 14], [3, 9], [3, 14], [4, 5], [4, 7], [5, 2], [5, 3], [5, 12], [6, 1], [6, 3], [8, 2], [8, 13], [8, 14], [9, 6], [12, 13], [13, 1], [13, 4], [15, 10], [15, 14],
];

export function GrainFill({ color }: { color: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <Pattern id={id} width={16} height={16} patternUnits="userSpaceOnUse">
          {GRAO_PONTOS.map(([x, y]) => (
            <Rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} />
          ))}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
