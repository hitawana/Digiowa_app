import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Segmented, Text, type Rede } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme, useThemePrefs, type ButtonFill } from '@/theme';

/**
 * Simulador de rede só de desenvolvimento (faz o papel da bancada do protótipo):
 * troca Offline, Online e Instável para testar D1, D2 e D4, e a cor do botão,
 * que segue em aberto. Não entra no build de produção.
 */
export function SimuladorRede() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { rede, setRede, redeSimulada, sessao, turmaLocal, semearExemplo, receberCorrompido } = useEstadoApp();
  const { prefs, setPrefs } = useThemePrefs();
  const [aberto, setAberto] = useState(false);
  if (!__DEV__) return null;

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 8, right: 8, bottom: insets.bottom + 8, alignItems: 'flex-start', gap: 8 }}>
      {aberto && (
        <View style={{ alignSelf: 'stretch', gap: 8, padding: 12, backgroundColor: t.colors.surface, borderWidth: t.border.strong, borderColor: t.colors.ink }}>
          <Text variant="label">Simulador · rede</Text>
          <Segmented<Rede | 'real'>
            accessibilityLabel="Simular rede"
            value={redeSimulada ?? 'real'}
            onChange={(v) => setRede(v === 'real' ? null : v)}
            options={[
              { value: 'real', label: 'Real' },
              { value: 'offline', label: 'Offline' },
              { value: 'online', label: 'Online' },
              { value: 'instavel', label: 'Instável' },
            ]}
          />
          <Text variant="label">Cor do botão (em aberto)</Text>
          <Segmented<ButtonFill>
            accessibilityLabel="Cor do botão"
            value={prefs.botao}
            onChange={(botao) => setPrefs({ botao, marca: botao })}
            options={[
              { value: 'granulado', label: 'Granulado' },
              { value: 'marrom', label: 'Marrom' },
              { value: 'gradiente', label: 'Gradiente' },
            ]}
          />
          {sessao && <Button title="Pôr histórico de exemplo (2 pendências)" variant="link" onPress={semearExemplo} />}
          {turmaLocal && <Button title="Baixar 2.3 de novo, corrompido" variant="link" onPress={() => receberCorrompido('lpoo-2-3')} />}
          <Button title="Vitrine do Design System" variant="link" onPress={() => router.push('/design-system')} />
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={aberto ? 'Fechar simulador de rede' : 'Abrir simulador de rede'}
        onPress={() => setAberto((a) => !a)}
        style={{ minHeight: 32, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: t.colors.inverse, opacity: 0.85 }}
      >
        <Text variant="mono" tone="onInverse">{`DEV · ${redeSimulada ? rede : `real: ${rede}`}`}</Text>
      </Pressable>
    </View>
  );
}
