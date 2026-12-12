import { accentFor, palettes, statusColors, type ButtonFill, type ThemeName } from './colors';
import { contrastRatio } from './contrast';

const AZUIS = ['#2563eb', '#1d4ed8', '#5b8dff', '#86abff', '#e5edff', '#1e40af', '#0033a0', '#00256f'];
const TEMAS: ThemeName[] = ['light', 'dark', 'alto-contraste', 'daltonismo'];
const FILLS: ButtonFill[] = ['granulado', 'marrom', 'gradiente'];

test('nenhum tema usa azul, inclusive o alto contraste', () => {
  for (const tema of TEMAS) {
    const valores = Object.values(palettes[tema]).flat().map((v) => String(v).toLowerCase());
    for (const azul of AZUIS) expect(valores).not.toContain(azul);
    for (const fill of FILLS) {
      const a = accentFor(palettes[tema], tema, fill);
      expect(AZUIS).not.toContain(a.accent.toLowerCase());
    }
  }
});

test('alto contraste segue a cor do botão ativa, lisa e com contraste AAA', () => {
  const c = palettes['alto-contraste'];
  expect(accentFor(c, 'alto-contraste', 'granulado').accent).toBe('#55554f');
  expect(accentFor(c, 'alto-contraste', 'marrom').accent).toBe('#7a3e1d');
  expect(accentFor(c, 'alto-contraste', 'gradiente').accent).toBe('#2f3134');
  for (const fill of FILLS) {
    const { accent } = accentFor(c, 'alto-contraste', fill);
    expect(contrastRatio(accent, c.onAccent)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(accent, c.paper)).toBeGreaterThanOrEqual(7);
  }
  expect(contrastRatio(c.ink, c.paper)).toBe(21);
});

test('D7: texto do botão sobre cada tom do gradiente passa de 4,5:1', () => {
  for (const tema of ['light', 'dark'] as const) {
    const c = palettes[tema];
    for (const tom of c.gradiente) expect(contrastRatio(tom, c.onAccent)).toBeGreaterThanOrEqual(4.5);
  }
});

test('botão granulado é o padrão; marrom troca a cor', () => {
  expect(accentFor(palettes.light, 'light', 'granulado').accent).toBe('#55554f');
  expect(accentFor(palettes.light, 'light', 'marrom').accent).toBe('#7a3e1d');
});

test('"mais cor" pinta a disciplina de marrom; desligado volta ao P&B', () => {
  expect(statusColors(palettes.light, 'light', true).disc).toBe('#7a3e1d');
  expect(statusColors(palettes.light, 'light', false).disc).toBe(palettes.light.ink);
});
