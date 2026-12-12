import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

/**
 * Etiqueta vertical (.etiqueta): 20 px de largura dentro da margem direita, presa
 * ao topo do conteúdo, fonte fixa de 12 px lida de cima para baixo (vertical-rl),
 * cantos em degrau de 4 px do lado da página e dois pixels no topo.
 * Decorativa: o leitor de tela ouve o título da tela.
 *
 * RN não tem writing-mode: o texto é medido sem limite de largura (onTextLayout)
 * e girado 90° dentro de uma caixa com a altura medida, para não quebrar nem cortar.
 */
export function TabLabel({ text }: { text: string }) {
  const t = useTheme();
  const [len, setLen] = useState(0);
  const colorida = t.maisCor && !t.highContrast;
  const bg = colorida ? t.status.disc : t.colors.inverse;
  const fg = colorida ? t.colors.paper : t.colors.onInverse;
  const col = t.layout.etiquetaLargura;
  const lh = t.type.tab.lineHeight ?? 14;
  const degrau = t.pixel;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: 'absolute', top: t.layout.ritmoSecao, right: 0, width: col, flexDirection: 'row' }}
    >
      {/* medição invisível, fora do fluxo e sem limite de largura */}
      <View style={{ position: 'absolute', left: 0, top: 0, width: 400, opacity: 0 }}>
        <Text
          variant="tab"
          style={{ alignSelf: 'flex-start' }}
          onTextLayout={(e) => {
            const w = Math.ceil(e.nativeEvent.lines[0]?.width ?? 0);
            if (w && w !== len) setLen(w);
          }}
        >
          {text}
        </Text>
      </View>

      {/* coluna do degrau: começa e termina 4 px para dentro */}
      {/* +1 de sobreposição: evita a costura de subpixel entre as duas colunas */}
      <View style={{ width: degrau + 1, marginVertical: degrau, marginRight: -1, backgroundColor: bg }} />
      <View style={{ flex: 1, backgroundColor: bg, alignItems: 'center', paddingVertical: t.spacing[3] }}>
        <View style={{ width: degrau, height: degrau, backgroundColor: fg }} />
        <View style={{ width: degrau, height: degrau, backgroundColor: fg, marginTop: 2, marginBottom: 6 }} />
        {len > 0 && (
          <View style={{ width: lh, height: len }}>
            <Text
              variant="tab"
              numberOfLines={1}
              style={{
                position: 'absolute',
                width: len,
                height: lh,
                color: fg,
                textAlign: 'center',
                left: (lh - len) / 2,
                top: (len - lh) / 2,
                transform: [{ rotate: '90deg' }],
              }}
            >
              {text}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
