import { router } from 'expo-router';
import { View } from 'react-native';

import { CircleButton, Mark, Passos, PixelText, Screen, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

/** Apresentação: aparece uma vez por aparelho, sem barra de rede nem barra do app (SEM_CG). */
export function Apresentacao() {
  const t = useTheme();
  const { marcarApresentacao, sessao } = useEstadoApp();

  const comecar = () => {
    marcarApresentacao();
    router.replace(sessao ? '/inicio' : '/acesso');
  };

  return (
    <Screen centered contentContainerStyle={{ paddingTop: t.spacing[4] }}>
      <Text variant="appName" accessibilityRole="header" style={{ textAlign: 'center' }}>
        Digiowa
      </Text>
      <View style={{ borderTopWidth: t.border.heavy, borderBottomWidth: t.border.hairline, borderColor: t.colors.ink, paddingVertical: t.spacing[4] }}>
        <Text variant="titleXl">
          {'Estudo '}
          <Mark variant="titleXl">Offline</Mark>
        </Text>
      </View>
      <Passos />
      <View style={{ alignItems: 'center' }}>
        <PixelText text="Ensino Técnico TI" color={t.colors.inkSoft} />
      </View>
      <View style={{ paddingTop: t.spacing[2] }}>
        <CircleButton accessibilityLabel="Começar" onPress={comecar} />
      </View>
    </Screen>
  );
}
