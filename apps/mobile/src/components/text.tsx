import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme, type Palette, type TypeVariant } from '@/theme';

type Tone = keyof Pick<
  Palette,
  'ink' | 'inkSoft' | 'accent' | 'noticeInk' | 'onInverse' | 'onAccent' | 'success' | 'danger' | 'paper' | 'marrom'
>;

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  tone?: Tone;
};

export function Text({ variant = 'body', tone = 'ink', style, ...rest }: TextProps) {
  const t = useTheme();
  return <RNText style={[t.type[variant], { color: t.colors[tone] }, style]} {...rest} />;
}
