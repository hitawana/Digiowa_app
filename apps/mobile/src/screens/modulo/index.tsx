import { useLocalSearchParams } from 'expo-router';

import { Screen, Text } from '@/components';
import { disciplinaDe, moduloPorId, partes, ROTULO_PARTE, type ParteId } from '@/data/aluno';

import { ChromeTela } from '../chrome';
import { Aula } from './aula';
import { Laboratorio } from './laboratorio';
import { Questoes } from './questoes';

/** Módulo: abre só a parte escolhida; etiqueta vertical com sigla e número na margem. */
export function ModuloTela() {
  const { id, aba } = useLocalSearchParams<{ id?: string; aba?: ParteId }>();
  const m = id ? moduloPorId(id) : undefined;
  if (!m) {
    return (
      <Screen chrome={<ChromeTela rota="modulo" />}>
        <Text variant="body">Módulo não encontrado.</Text>
      </Screen>
    );
  }
  const parte: ParteId = aba && partes(m).includes(aba) ? aba : partes(m)[0];
  const disc = disciplinaDe(m);

  return (
    <Screen chrome={<ChromeTela rota="modulo" titulo={m.titulo} />} tab={`${disc.sigla} ${m.numero}`} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>
        {`${m.titulo}: ${ROTULO_PARTE[parte]}. ${disc.nome}, módulo ${m.numero}`}
      </Text>
      {parte === 'aula' ? <Aula m={m} /> : parte === 'questao' ? <Questoes m={m} /> : <Laboratorio m={m} />}
    </Screen>
  );
}
