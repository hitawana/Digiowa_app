import type { ImagemDaAula } from '@digiowa/contract';
import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme } from '@/theme';

/** Foto da unidade (posta pelo professor no editor); a descrição é o texto alternativo (D10). */
export function FotoDaAula({ imagem }: { imagem: ImagemDaAula }) {
  const t = useTheme();
  return (
    <View style={{ borderWidth: t.border.strong, borderColor: t.colors.ink, backgroundColor: t.colors.surface }}>
      <Image
        source={{ uri: imagem.dados }}
        accessible
        accessibilityRole="image"
        accessibilityLabel={imagem.descricao}
        contentFit="contain"
        style={{ width: '100%', aspectRatio: 4 / 3 }}
      />
    </View>
  );
}
