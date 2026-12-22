import type { ModuloNoAparelho as Modulo } from '@digiowa/contract';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Button, Notice, Segmented, Text } from '@/components';
import { progresso, salvarProgresso } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { ETAPAS_LAB } from '@/data/fixtures/labs';
import { useTheme } from '@/theme';

/**
 * Laboratório 2D leve (D12): roteiro em etapas com ação e resultado. Lab 3D abre
 * em 2D com "Abrir Lab sempre em 2D"; a cena 3D fica para depois.
 */
export function Laboratorio({ m }: { m: Modulo }) {
  const t = useTheme();
  const c = t.colors;
  const { prefsLab, atualizarDados } = useEstadoApp();
  const lab = m.laboratorio;
  const etapas = ETAPAS_LAB[m.id] ?? [];
  const [modo, setModo] = useState<'2d' | '3d'>(lab?.tipo === '3d' && !prefsLab.lab2d ? '3d' : '2d');
  const [feitas, setFeitas] = useState(0);
  const [aviso, setAviso] = useState('');

  if (!lab) {
    return <Notice title="Sem Laboratório">Este módulo não tem prática.</Notice>;
  }

  const fazer = (k: number) => {
    setFeitas(k + 1);
    AccessibilityInfo.announceForAccessibility(etapas[k].resultado);
  };
  const registrar = () => {
    let hora = '';
    atualizarDados((d) => {
      const out = salvarProgresso(d, m, progresso(d, m.id), { tipo: 'Lab', resumo: feitas >= etapas.length ? 'Prática concluída' : `${feitas} de ${etapas.length} etapas` });
      hora = out.pendencias[0]?.hora ?? '';
      return out;
    });
    setAviso(`Prática salva no aparelho${hora ? ` às ${hora}` : ''}.`);
  };

  return (
    <View style={{ gap: t.layout.ritmoBloco }}>
      <View style={{ minHeight: t.touchMin, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: t.layout.cardPad, backgroundColor: c.inverse }}>
        <Text variant="barTitle" tone="onInverse">
          {lab.nome}
        </Text>
        <Text variant="barTitle" tone="onInverse" style={{ flexShrink: 1, textAlign: 'right' }}>
          {lab.titulo}
        </Text>
      </View>
      <View style={{ gap: t.layout.ritmoItem, padding: t.layout.cardPad, borderLeftWidth: t.layout.trilho, borderLeftColor: t.markColor, backgroundColor: c.surface }}>
        <Text variant="monoStrong" tone="inkSoft">
          Objetivo
        </Text>
        <Text variant="body">{lab.tarefa}</Text>
      </View>
      {lab.tipo === '3d' && (
        <Segmented<'2d' | '3d'>
          accessibilityLabel="Modo de visualização"
          value={modo}
          onChange={setModo}
          options={[
            { value: '2d', label: '2D leve' },
            { value: '3d', label: '3D opcional' },
          ]}
        />
      )}
      {modo === '3d' ? (
        <Notice title="3D ainda não disponível">A cena 3D entra numa próxima fase. Use o 2D leve: as etapas são as mesmas.</Notice>
      ) : (
        <View style={{ gap: t.spacing[3] }}>
          {etapas.map((e, k) => {
            const liberada = k <= feitas;
            const feita = k < feitas;
            return (
              <View key={e.titulo} style={{ gap: t.spacing[2], padding: t.spacing[4], borderWidth: t.border.strong, borderColor: c.ink, backgroundColor: c.surface, opacity: liberada ? 1 : 0.5 }}>
                <Text variant="monoStrong" tone="inkSoft">{`Etapa ${k + 1}/${etapas.length}`}</Text>
                <Text variant="bodyStrong">{e.titulo}</Text>
                {feita ? (
                  <Text variant="small" accessibilityLiveRegion="polite">{`✓ ${e.resultado}`}</Text>
                ) : (
                  <Button title={e.acao} disabled={!liberada} onPress={() => fazer(k)} />
                )}
              </View>
            );
          })}
        </View>
      )}
      <Button title="Registrar prática no aparelho" variant="primary" full disabled={feitas === 0} onPress={registrar} />
      {aviso ? (
        <Text variant="monoStrong" accessibilityLiveRegion="polite" style={{ color: c.success }}>
          {`■ ${aviso}`}
        </Text>
      ) : null}
    </View>
  );
}
