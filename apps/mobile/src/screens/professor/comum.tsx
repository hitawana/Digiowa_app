import type { EstadoNaLiberacao } from '@digiowa/contract';
import { Pressable, View } from 'react-native';

import { Notice, Status, Text, type StatusKind } from '@/components';
import { ROTULO_ESTADO, useDadosProf, useProfessor, type TurmaProf } from '@/data/professor';
import { useTheme } from '@/theme';

/** Estado na visão do professor → marca do DS (o texto sempre acompanha a cor). */
const KIND: Record<EstadoNaLiberacao, StatusKind> = {
  recebido: 'concluido',
  baixado: 'baixado',
  enviado: 'enviado',
  deslogado: 'verificado',
  nunca_acessou: 'errada',
};

export function EstadoProf({ estado }: { estado: EstadoNaLiberacao }) {
  return <Status kind={KIND[estado]}>{ROTULO_ESTADO[estado]}</Status>;
}

/** Turmas vinculadas e a turma atual (a escolhida, ou a primeira). */
export function useTurmaAtual() {
  const { turmaId } = useProfessor();
  const r = useDadosProf<TurmaProf[]>('/turmas');
  const lista = r.dados ?? [];
  const turma = lista.find((t) => t.id === turmaId) ?? lista[0] ?? null;
  return { ...r, lista, turma };
}

/** D1: o professor é a ponta online. Sem rede, avisa e mostra a última atualização. */
export function AvisoRede({ acao, atualizadoEm, visivel }: { acao: string; atualizadoEm: string | null; visivel: boolean }) {
  if (!visivel) return null;
  return (
    <Notice title="Sem conexão com o servidor">
      {`${acao} precisa de internet.${atualizadoEm ? ` Dados da última atualização: ${atualizadoEm}.` : ''}`}
    </Notice>
  );
}

/** Linha tocável de lista (.historico): título, seta e linha de apoio. */
export function LinhaLista({
  titulo,
  sub,
  onPress,
  accessibilityLabel,
  atual,
}: {
  titulo: string;
  sub?: React.ReactNode;
  onPress: () => void;
  accessibilityLabel?: string;
  atual?: boolean;
}) {
  const t = useTheme();
  const c = t.colors;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={atual ? { selected: true } : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: t.touchMin,
        gap: t.spacing[1],
        paddingVertical: t.spacing[3],
        paddingHorizontal: t.spacing[2],
        borderBottomWidth: t.border.hairline,
        borderBottomColor: c.ink,
        backgroundColor: pressed ? c.surfaceSunken : 'transparent',
      })}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing[2] }}>
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {titulo}
        </Text>
        <Text variant="monoStrong">→</Text>
      </View>
      {sub}
    </Pressable>
  );
}
