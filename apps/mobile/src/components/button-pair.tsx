import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Button, type ButtonProps } from './button';

type PairItem = Omit<ButtonProps, 'full' | 'size' | 'style'>;

/**
 * Par de botões (.par-acoes): mesma largura (1fr 1fr), mesma altura (56),
 * mesma sombra; a área reserva o deslocamento da sombra à direita e embaixo.
 */
export function ButtonPair({ first, second }: { first: PairItem; second: PairItem }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: t.spacing[3],
        paddingRight: t.layout.sombraOff,
        paddingBottom: t.layout.sombraOff,
      }}
    >
      {[first, second].map((b) => (
        <View key={b.title} style={{ flex: 1 }}>
          <Button {...b} size="acao" style={{ alignSelf: 'stretch' }} />
        </View>
      ))}
    </View>
  );
}
