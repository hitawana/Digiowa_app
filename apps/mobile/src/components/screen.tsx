import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { TabLabel } from './tab-label';

/**
 * Tela (.conteudo): margem de 24 nos dois lados, 24 no topo e entre seções, 32 no fim.
 * `chrome` = barra de conexão + barra do app, fora da rolagem.
 * `tab` = etiqueta vertical na margem direita. `centered` = bloco central de até 360.
 */
export function Screen({
  children,
  chrome,
  tab,
  centered,
  contentContainerStyle,
  ...rest
}: ScrollViewProps & { chrome?: React.ReactNode; tab?: string; centered?: boolean }) {
  const t = useTheme();
  const L = t.layout;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.paper }} edges={['top', 'left', 'right']}>
      {chrome}
      <ScrollView
        contentContainerStyle={[
          {
            flexGrow: 1,
            paddingTop: L.ritmoSecao,
            paddingHorizontal: L.telaMargem,
            paddingBottom: L.telaFim,
            gap: L.ritmoSecao,
          },
          centered && { justifyContent: 'center' },
          contentContainerStyle,
        ]}
        {...rest}
      >
        {centered ? <View style={{ width: '100%', maxWidth: 360, alignSelf: 'center', gap: t.spacing[6] }}>{children}</View> : children}
        {tab ? <TabLabel text={tab} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
