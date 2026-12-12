import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Meta, Screen, Text } from '@/components';
import { disciplinasComModulos } from '@/data/aluno';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';
import { ListaModulos } from '../modulo-comum';

/** Disciplina: sigla, total e a lista dos seus módulos. */
export function Disciplina() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const x = disciplinasComModulos().find((d) => d.disc.id === id);

  return (
    <Screen chrome={<ChromeTela rota="disciplina" titulo={x?.disc.sigla} />}>
      {!x ? (
        <Text variant="body">Disciplina não encontrada.</Text>
      ) : (
        <>
          <View style={{ gap: t.spacing[2] }}>
            <Meta items={[x.disc.sigla, `${x.mods.length} módulos`]} />
            <Text variant="title" accessibilityRole="header">
              {x.disc.nome}
            </Text>
          </View>
          <ListaModulos mods={x.mods} />
        </>
      )}
    </Screen>
  );
}
