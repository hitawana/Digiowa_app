import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { AppBar, Button, ConnectionBar, IconButton, Notice, Screen, Text } from '@/components';
import { ROTAS, type Rota } from '@/navigation/rotas';

const href = (r: Rota | 'design-system') => `/${r}` as Href;

/**
 * Casca de navegação da Fase 1: cada rota usa o Screen e as barras do Design System
 * e liga às telas seguintes do protótipo. O conteúdo real entra na Fase 2.
 */
export function TelaProvisoria({ rota }: { rota: Rota }) {
  const cfg = ROTAS[rota];

  const esquerda =
    cfg.esquerda === 'voltar' ? (
      <IconButton icon="voltar" accessibilityLabel="Voltar" onPress={() => router.back()} />
    ) : cfg.esquerda === 'menu' ? (
      // O menu lateral é construído na Fase 2; por enquanto o início lista os destinos do menu.
      <IconButton icon="menu" accessibilityLabel="Abrir menu" />
    ) : undefined;

  const chrome = cfg.chrome ? (
    <>
      <ConnectionBar rede="offline" texto="Offline" />
      <AppBar
        title={cfg.titulo}
        left={esquerda}
        right={cfg.aa ? <IconButton label="Aa" accessibilityLabel="Ajustes de leitura" onPress={() => router.push(href('ajustes'))} /> : undefined}
      />
    </>
  ) : undefined;

  return (
    <Screen chrome={chrome} centered={!cfg.chrome}>
      <Text variant={cfg.chrome ? 'title' : 'appName'} accessibilityRole="header">
        {cfg.titulo}
      </Text>
      <Notice title="Em construção">Conteúdo desta tela entra na Fase 2.</Notice>
      <View style={{ gap: 12 }}>
        {cfg.segue.map((s, i) => (
          <Button
            key={s.rota}
            title={s.rotulo}
            variant={i === 0 ? 'primary' : 'secondary'}
            full
            onPress={() => (rota === 'acesso' ? router.replace(href(s.rota)) : router.push(href(s.rota)))}
          />
        ))}
        {__DEV__ && rota === 'ajustes' && (
          <Button title="Vitrine do Design System" variant="link" onPress={() => router.push(href('design-system'))} />
        )}
      </View>
    </Screen>
  );
}
