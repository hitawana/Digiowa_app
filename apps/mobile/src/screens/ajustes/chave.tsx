import { Switch, View } from 'react-native';

import { Text } from '@/components';
import { useTheme } from '@/theme';

/** Linha de liga/desliga (.chave): rótulo à esquerda, chave à direita, fio fino embaixo, alvo de 48. */
export function Chave({ rotulo, ajuda, valor, onChange }: { rotulo: string; ajuda?: string; valor: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: t.spacing[3],
        minHeight: t.touchMin,
        borderBottomWidth: t.border.hairline,
        borderBottomColor: c.ink,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{rotulo}</Text>
        {ajuda ? (
          <Text variant="small" tone="inkSoft">
            {ajuda}
          </Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={ajuda ? `${rotulo}, ${ajuda}` : rotulo}
        value={valor}
        onValueChange={onChange}
        trackColor={{ true: c.accent, false: c.lineStrong }}
        thumbColor={c.surface}
      />
    </View>
  );
}
