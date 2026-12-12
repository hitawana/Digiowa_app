import { Button, Passos, Screen, Text } from '@/components';

import { ChromeTela, voltar } from '../chrome';

/** Como funciona (D11): os mesmos 3 passos da apresentação. */
export function Ajuda() {
  return (
    <Screen chrome={<ChromeTela rota="ajuda" />}>
      <Text variant="title" accessibilityRole="header">
        Como funciona
      </Text>
      <Passos />
      <Button title="Voltar" variant="primary" full onPress={voltar} />
    </Screen>
  );
}
