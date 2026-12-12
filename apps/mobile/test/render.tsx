import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ThemeProvider, type ThemePrefs } from '@/theme';

export function renderWithTheme(ui: ReactElement, prefs?: ThemePrefs) {
  return render(<ThemeProvider initialPrefs={prefs}>{ui}</ThemeProvider>);
}
