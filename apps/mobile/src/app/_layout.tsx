import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { EstadoAppProvider, gravarPrefs, prefsSalvas } from '@/data/estado-app';
import { ProfessorProvider } from '@/data/professor';
import { SimuladorRede } from '@/dev/simulador-rede';
import { fontAssets, ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets);
  // Preferências salvas no aparelho (tema, letra, reduzir animações, cor do botão).
  const [prefsIniciais] = useState(prefsSalvas);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <ThemeProvider initialPrefs={prefsIniciais} onPrefsChange={gravarPrefs}>
      <EstadoAppProvider>
        <ProfessorProvider>
          <Navigator />
          <SimuladorRede />
        </ProfessorProvider>
      </EstadoAppProvider>
    </ThemeProvider>
  );
}

function Navigator() {
  const t = useTheme();
  return (
    <>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.paper } }} />
    </>
  );
}
