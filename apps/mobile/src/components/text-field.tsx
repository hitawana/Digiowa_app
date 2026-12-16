import { useId, useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'editable'> {
  label: string;
  help?: string;
  error?: string;
  disabled?: boolean;
  /** Prefixo fixo em faixa invertida (.prefixo, ex.: "JDI-"). */
  prefix?: string;
  /** Código/matrícula (.campo-mat): mono 24, centralizado, caixa alta, 64 de altura. */
  code?: boolean;
}

export function TextField({ label, help, error, disabled, prefix, code, onFocus, onBlur, ...input }: TextFieldProps) {
  const t = useTheme();
  const c = t.colors;
  const [focused, setFocused] = useState(false);
  const id = useId();
  const minHeight = code ? 64 : 56;

  return (
    <View style={{ gap: t.layout.ritmoItem }}>
      <Text variant="label" nativeID={`${id}-label`}>
        {label}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        {prefix ? (
          <View
            style={{
              minHeight,
              justifyContent: 'center',
              paddingHorizontal: t.spacing[4],
              borderWidth: t.border.strong,
              borderRightWidth: 0,
              borderColor: c.ink,
              backgroundColor: c.inverse,
            }}
          >
            <Text variant="bodyStrong" tone="onInverse" style={{ fontFamily: t.fonts.monoBold }}>
              {prefix}
            </Text>
          </View>
        ) : null}
        <TextInput
          accessibilityLabel={prefix ? `${label}, ${prefix}` : label}
          accessibilityHint={error ?? help}
          accessibilityState={{ disabled }}
          editable={!disabled}
          placeholderTextColor={c.inkSoft}
          selectionColor={c.accent}
          autoCapitalize={code ? 'characters' : input.autoCapitalize}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            code
              ? { ...t.type.data, fontFamily: t.fonts.monoBold, fontSize: Math.round(24 * t.fontScale), lineHeight: Math.round(30 * t.fontScale), letterSpacing: 3.4, textAlign: 'center', textTransform: 'uppercase' }
              : t.type.body,
            {
              flex: 1,
              minHeight,
              paddingHorizontal: t.spacing[4],
              borderWidth: t.border.strong,
              borderColor: disabled ? c.lineStrong : error ? c.danger : c.ink,
              backgroundColor: disabled ? c.surfaceSunken : c.surface,
              color: disabled ? c.inkSoft : c.ink,
              ...(input.multiline ? { paddingVertical: t.spacing[3], textAlignVertical: 'top' as const } : null),
              // Foco: sombra dura + anel de foco (marrom), como no protótipo.
              boxShadow: focused ? `${t.shadows.hard}, ${t.shadows.focus}` : undefined,
            },
          ]}
          {...input}
        />
      </View>
      {error ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {`! ${error}`}
        </Text>
      ) : help ? (
        <Text variant="small" tone="inkSoft">
          {help}
        </Text>
      ) : null}
    </View>
  );
}
