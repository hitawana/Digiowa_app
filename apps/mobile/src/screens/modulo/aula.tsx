import type { ModuloNoAparelho as Modulo } from '@digiowa/contract';
import { router } from 'expo-router';
import { View } from 'react-native';

import { ButtonPair, Progress, Text } from '@/components';
import { progresso, salvarProgresso } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

import { FotoDaAula } from './foto-aula';

/** Aula: unidade curta com título, texto, foto, esquema e destaque; Anterior / Próxima. */
export function Aula({ m }: { m: Modulo }) {
  const t = useTheme();
  const c = t.colors;
  const { dados, atualizarDados } = useEstadoApp();
  const unidades = m.aula!.unidades;
  const p = progresso(dados, m.id);
  const i = Math.min(p.unidade, unidades.length - 1);
  const u = unidades[i];
  const ultima = i === unidades.length - 1;
  const temQ = m.questoes.length > 0;

  const ir = (n: number) => atualizarDados((d) => salvarProgresso(d, m, { ...progresso(d, m.id), unidade: n }));
  const proxima = () => {
    if (!ultima) return ir(i + 1);
    if (temQ) router.replace({ pathname: '/modulo', params: { id: m.id, aba: 'questao' } });
    else router.back();
  };

  return (
    <View style={{ gap: t.layout.ritmoSecao }}>
      <Progress total={unidades.length} done={i + 1} label={`Unidade ${i + 1}/${unidades.length}`} />
      <View style={{ gap: t.layout.ritmoBloco }}>
        <Text variant="title" accessibilityRole="header">
          {u.titulo}
        </Text>
        {u.imagem?.posicao === 'antes_do_texto' && <FotoDaAula imagem={u.imagem} />}
        <Text variant="body">{u.texto}</Text>
        {u.imagem?.posicao === 'depois_do_texto' && <FotoDaAula imagem={u.imagem} />}
        {u.esquema && (
          <View
            accessible
            accessibilityLabel={`Esquema: ${u.esquema.join(', ')}`}
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing[2], padding: t.layout.cardPad, borderWidth: t.border.strong, borderColor: c.ink, backgroundColor: c.surface }}
          >
            {u.esquema.map((no, k) => (
              <View key={no} style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[2] }}>
                {k > 0 && (
                  <Text variant="monoStrong" style={{ color: t.status.disc }}>
                    →
                  </Text>
                )}
                <View style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: t.spacing[2], borderWidth: t.border.strong, borderColor: c.ink }}>
                  <Text variant="monoStrong">{no}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
        {u.imagem?.posicao === 'depois_do_esquema' && <FotoDaAula imagem={u.imagem} />}
        {u.destaque && (
          <View style={{ borderLeftWidth: t.border.rule, borderLeftColor: c.accent, paddingLeft: t.spacing[3] }}>
            <Text variant="bodyStrong">{u.destaque}</Text>
          </View>
        )}
      </View>
      <ButtonPair
        first={{ title: 'Anterior', disabled: i === 0, onPress: () => ir(i - 1) }}
        second={{ title: !ultima ? 'Próxima' : temQ ? 'Ir para a questão' : 'Concluir aula', variant: 'primary', onPress: proxima }}
      />
    </View>
  );
}
