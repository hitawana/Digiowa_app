import { screen } from '@testing-library/react-native';

import { palettes } from '@/theme';

import { renderWithTheme } from '../../test/render';
import { TextField } from './text-field';

test('mostra o erro e pinta a borda de perigo', async () => {
  await renderWithTheme(<TextField label="Código" error="Código não encontrado." />);
  expect(screen.getByText('! Código não encontrado.')).toBeTruthy();
  expect(screen.getByLabelText('Código')).toHaveStyle({ borderColor: palettes.light.danger });
});

test('campo com prefixo anuncia o prefixo', async () => {
  await renderWithTheme(<TextField label="Matrícula" prefix="JDI-" code />);
  expect(screen.getByLabelText('Matrícula, JDI-')).toHaveStyle({ minHeight: 64 });
});
