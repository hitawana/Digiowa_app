import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { EstadoAppProvider, gravarPrefs } from '@/data/estado-app';
import { ThemeProvider, type ThemePrefs } from '@/theme';

export function renderWithTheme(ui: ReactElement, prefs?: ThemePrefs) {
  return render(<ThemeProvider initialPrefs={prefs}>{ui}</ThemeProvider>);
}

/** Tela com tema e estado do app (armazenamento em memória via mock do teste). */
export function renderTela(ui: ReactElement, prefs?: Partial<ThemePrefs>) {
  return render(
    <ThemeProvider initialPrefs={prefs} onPrefsChange={gravarPrefs}>
      <EstadoAppProvider>{ui}</EstadoAppProvider>
    </ThemeProvider>,
  );
}
