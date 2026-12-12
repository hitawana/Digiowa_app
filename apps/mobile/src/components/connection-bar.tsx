import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { Text } from './text';

export type Rede = 'offline' | 'online' | 'instavel';

/** Barra global de conexão e pendências (.cg, D1 e D2): presente em todas as telas. */
export function ConnectionBar({
  rede,
  texto,
  pendentes = 0,
  onPressPendentes,
}: {
  rede: Rede;
  texto: string;
  pendentes?: number;
  onPressPendentes?: () => void;
}) {
  const t = useTheme();
  const c = t.colors;
  const quadrado =
    rede === 'online'
      ? { backgroundColor: c.success, borderWidth: 2, borderColor: c.onInverse }
      : rede === 'instavel'
        ? { borderWidth: 2, borderColor: c.onInverse }
        : { backgroundColor: c.onInverse };
  const estilo = { ...t.type.monoStrong, letterSpacing: 0.52 };

  return (
    <View
      accessibilityRole="summary"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: t.spacing[2],
        minHeight: 40,
        paddingVertical: 4,
        paddingLeft: t.layout.telaMargem,
        paddingRight: t.layout.telaMargem - t.spacing[2],
        backgroundColor: c.inverse,
      }}
    >
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.spacing[2] }}>
        <View style={[{ width: 9, height: 9 }, quadrado]} />
        <Text style={[estilo, { color: c.onInverse, flexShrink: 1 }]}>{texto}</Text>
      </View>
      {pendentes > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={onPressPendentes}
          style={{ minHeight: t.touchMin, justifyContent: 'center', paddingHorizontal: t.spacing[2] }}
        >
          {/* Sublinhado desenhado como régua de 2 px: o textDecorationLine do Android some ao trocar de tema. */}
          <View style={{ alignSelf: 'flex-start', borderBottomWidth: t.border.strong, borderBottomColor: c.onInverse }}>
            <Text style={[estilo, { color: c.onInverse }]}>{`${pendentes} pendente${pendentes > 1 ? 's' : ''}`}</Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}
