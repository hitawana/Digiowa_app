import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/** Chapéu em caixa alta precedido de quadrado na cor de destaque (h-label). */
export function Label({
  children,
  plain,
  soft,
  style,
}: {
  children: string;
  plain?: boolean;
  soft?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[2] }, style]}>
      {!plain && <View style={{ width: 9, height: 9, backgroundColor: t.colors.accent }} />}
      <Text variant="label" tone={soft ? 'inkSoft' : 'ink'} style={soft ? { fontFamily: t.fonts.mono } : undefined}>
        {children}
      </Text>
    </View>
  );
}
