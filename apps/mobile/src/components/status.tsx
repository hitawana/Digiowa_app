import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type StatusKind = 'baixado' | 'verificado' | 'concluido' | 'enviado' | 'errada';

/** Estado do módulo (.estado, D3): texto + quadrado; cor só com "mais cor". "Baixado" usa quadrado vazado. */
export function Status({ kind, children }: { kind: StatusKind; children: string }) {
  const t = useTheme();
  const color = t.status[kind];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
      <View
        style={
          kind === 'baixado'
            ? { width: 9, height: 9, borderWidth: 2, borderColor: color }
            : { width: 9, height: 9, backgroundColor: color }
        }
      />
      <Text variant="status" style={{ color }}>
        {children}
      </Text>
    </View>
  );
}
