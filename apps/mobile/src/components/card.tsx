import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/**
 * Card (h-card): contorno 2, sombra dura de 4; encolhe 4 px à direita e reserva
 * 4 px embaixo para a borda visual fechar na margem. `trilho` = faixa lateral
 * de 6 px na cor da disciplina (.destaque).
 *
 * A faixa é uma camada própria de ponta a ponta (cobre as bordas de cima e de
 * baixo), em vez de borderLeft: no RN a junção de bordas de cores diferentes
 * sai em diagonal e deixa sobra/corte nos cantos. Sem borda esquerda, a faixa
 * ocupa a lateral inteira e cobre as pontas das bordas de cima e de baixo.
 */
export function Card({ children, style, trilho, ...rest }: ViewProps & { trilho?: boolean }) {
  const t = useTheme();
  const b = t.border.strong;
  return (
    <View
      style={[
        {
          alignSelf: 'stretch',
          marginRight: t.layout.sombraOff,
          marginBottom: t.layout.sombraOff,
          backgroundColor: t.colors.surface,
          borderWidth: b,
          borderColor: t.colors.ink,
          boxShadow: t.shadows.hard,
        },
        trilho && { borderLeftWidth: 0, paddingLeft: t.layout.trilho },
        style,
      ]}
      {...rest}
    >
      {children}
      {trilho && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: -b,
            bottom: -b,
            width: t.layout.trilho,
            backgroundColor: t.status.disc,
          }}
        />
      )}
    </View>
  );
}

/** Cabeçalho do card: metadados à esquerda, número à direita, sem quebra, na linha de base. */
export function CardHeader({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          flexWrap: 'nowrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: t.spacing[3],
          paddingVertical: t.spacing[3],
          paddingHorizontal: t.layout.cardPad,
          borderBottomWidth: t.border.strong,
          borderBottomColor: t.colors.ink,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Corpo do card: padding 16, 8 entre itens; ação ganha +8 acima (CardActions). */
export function CardBody({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[{ gap: t.layout.ritmoItem, padding: t.layout.cardPad }, style]}>{children}</View>;
}

export function CardActions({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <View style={{ marginTop: t.layout.ritmoItem, gap: t.spacing[3] }}>{children}</View>;
}

export function CardTitle({ children }: { children: string }) {
  return (
    <Text variant="title" accessibilityRole="header">
      {children}
    </Text>
  );
}

export function CardText({ children }: { children: React.ReactNode }) {
  return (
    <Text variant="small" tone="inkSoft">
      {children}
    </Text>
  );
}
