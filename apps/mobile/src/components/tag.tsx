import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/** Tag do DS (h-tag): área (faixa invertida) ou contorno fino. */
export function Tag({ children, variant = 'stack' }: { children: string; variant?: 'area' | 'stack' }) {
  const t = useTheme();
  const c = t.colors;
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 26, paddingHorizontal: t.spacing[2] },
        variant === 'area' ? { backgroundColor: c.inverse } : { borderWidth: t.border.hairline, borderColor: c.ink },
      ]}
    >
      {variant === 'area' ? (
        <Text variant="stamp" tone="onInverse">
          {children}
        </Text>
      ) : (
        <Text variant="data">{children}</Text>
      )}
    </View>
  );
}
