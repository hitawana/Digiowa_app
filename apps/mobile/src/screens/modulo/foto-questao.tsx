import { Image } from 'expo-image';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Text } from '@/components';
import { tirarFotoDaResposta } from '@/data/foto';
import { useTheme } from '@/theme';

/** Rótulo do aluno enquanto a foto espera a avaliação do professor (L3). */
export const FOTO_AGUARDANDO = 'Aguardando o professor';

/**
 * Questão de foto (5.4): o aluno tira a foto com a câmera do aparelho; ela fica salva
 * nas respostas, offline, e segue na fila de envio como as outras respostas (D2).
 */
export function FotoDaQuestao({ n, valor, onFoto }: { n: number; valor: number | string | undefined; onFoto: (dados: string) => void }) {
  const t = useTheme();
  const [erro, setErro] = useState<string | null>(null);
  const [abrindo, setAbrindo] = useState(false);
  const foto = typeof valor === 'string' && valor.startsWith('data:image/') ? valor : null;

  const tirar = async () => {
    if (abrindo) return;
    setAbrindo(true);
    setErro(null);
    try {
      const f = await tirarFotoDaResposta();
      if (!f) return;
      if (!f.ok) return setErro(f.erro);
      onFoto(f.dados);
      AccessibilityInfo.announceForAccessibility(`Foto da questão ${n} salva no aparelho.`);
    } finally {
      setAbrindo(false);
    }
  };

  return (
    <View style={{ gap: t.spacing[3] }}>
      {foto ? (
        <>
          <View style={{ borderWidth: t.border.strong, borderColor: t.colors.ink, backgroundColor: t.colors.surface }}>
            <Image
              source={{ uri: foto }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Sua foto da questão ${n}`}
              contentFit="contain"
              style={{ width: '100%', aspectRatio: 4 / 3 }}
            />
          </View>
          <Text variant="small">{`Foto salva no aparelho. ${FOTO_AGUARDANDO} avaliar depois do envio.`}</Text>
        </>
      ) : (
        <Text variant="small">Use a câmera do aparelho. A foto não vai para a sua galeria.</Text>
      )}
      {erro ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {erro}
        </Text>
      ) : null}
      <Button
        title={foto ? 'Tirar outra foto' : 'Tirar foto'}
        accessibilityLabel={foto ? `Tirar outra foto para a questão ${n}` : `Tirar foto para a questão ${n}`}
        loading={abrindo}
        onPress={tirar}
      />
    </View>
  );
}
