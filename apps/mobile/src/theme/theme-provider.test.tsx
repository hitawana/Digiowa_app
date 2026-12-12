import { fireEvent, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { renderWithTheme } from '../../test/render';
import { useTheme, useThemePrefs } from './theme-provider';

function Probe() {
  const t = useTheme();
  const { setPrefs } = useThemePrefs();
  return (
    <Pressable accessibilityRole="button" onPress={() => setPrefs({ tema: 'dark' })}>
      <Text>{t.colors.paper}</Text>
    </Pressable>
  );
}

test('troca de tema atualiza as cores', async () => {
  await renderWithTheme(<Probe />);
  expect(screen.getByText('#f5f5f2')).toBeTruthy();
  fireEvent.press(screen.getByRole('button'));
  expect(await screen.findByText('#0e0e0e')).toBeTruthy();
});
