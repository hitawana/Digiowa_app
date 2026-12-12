import { buildType, fontScales } from './typography';

test('escala "grande" é o padrão e aumenta 12%', () => {
  expect(fontScales.grande).toBe(1.12);
  expect(buildType(fontScales.grande).body.fontSize).toBe(19);
});

test('rótulos ficam em caixa alta com espaçamento em px', () => {
  const label = buildType(1).label;
  expect(label.textTransform).toBe('uppercase');
  expect(label.letterSpacing).toBeCloseTo(1.04);
});

test('nenhum texto abaixo de 12 px (mínimo do DS)', () => {
  for (const style of Object.values(buildType(1))) {
    expect(style.fontSize).toBeGreaterThanOrEqual(12);
  }
});

test('etiqueta vertical fica em 12 px fixos em qualquer escala', () => {
  expect(buildType(fontScales['extra-grande']).tab.fontSize).toBe(12);
});
