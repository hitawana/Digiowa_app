import { fireEvent, screen } from '@testing-library/react-native';

import { palettes } from '@/theme';

import { renderWithTheme } from '../../test/render';
import { Button } from './button';
import { ButtonPair } from './button-pair';

test('dispara onPress', async () => {
  const onPress = jest.fn();
  await renderWithTheme(<Button title="Baixar" onPress={onPress} />);
  fireEvent.press(screen.getByRole('button', { name: 'Baixar' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('desabilitado: sem opacidade (D7) e mantém a geometria com sombra em line-strong', async () => {
  const onPress = jest.fn();
  await renderWithTheme(<Button title="Baixar" disabled onPress={onPress} />);
  const botao = screen.getByRole('button', { name: 'Baixar' });
  fireEvent.press(botao);
  expect(onPress).not.toHaveBeenCalled();
  expect(botao).toBeDisabled();
  expect(botao).toHaveStyle({ backgroundColor: palettes.light.surfaceSunken });
  expect(botao).toHaveStyle({ boxShadow: `4px 4px 0px ${palettes.light.lineStrong}` });
  expect(botao).not.toHaveStyle({ opacity: 0.45 });
});

test('alvo de toque mínimo de 48 (D9)', async () => {
  await renderWithTheme(<Button title="Ok" />);
  expect(screen.getByRole('button', { name: 'Ok' })).toHaveStyle({ minHeight: 48 });
});

test('primário usa o granulado por padrão (sem azul)', async () => {
  await renderWithTheme(<Button title="Abrir" variant="primary" />);
  expect(screen.getByRole('button', { name: 'Abrir' })).toHaveStyle({ backgroundColor: '#55554f' });
});

test('par de botões: os dois com 56 de altura', async () => {
  await renderWithTheme(<ButtonPair first={{ title: 'Anterior' }} second={{ title: 'Próxima' }} />);
  expect(screen.getByRole('button', { name: 'Anterior' })).toHaveStyle({ minHeight: 56 });
  expect(screen.getByRole('button', { name: 'Próxima' })).toHaveStyle({ minHeight: 56 });
});
