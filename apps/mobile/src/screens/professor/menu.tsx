import { formatarTokenTurma, type TokenDaTurma } from '@digiowa/contract';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, IconButton, Text } from '@/components';
import { useProfessor } from '@/data/professor';
import { useTheme } from '@/theme';

/**
 * Menu do professor (protótipo): nome + turma · token da turma · Painel da turma · Módulos · Trocar de turma · Ajustes · Sair.
 * O token só é buscado quando o professor pede (não fica na tela nem guardado no aparelho).
 */
export function MenuProfessor({ aberto, onFechar, turma, turmaId }: { aberto: boolean; onFechar: () => void; turma: string | null; turmaId: number | null }) {
  const t = useTheme();
  const c = t.colors;
  const { sessaoProf, sairProf, api } = useProfessor();
  const [token, setToken] = useState<string | null>(null);
  const [erroToken, setErroToken] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);

  // Fechar o menu ou trocar de turma esconde o token de novo.
  useEffect(() => {
    if (!aberto) {
      setToken(null);
      setErroToken(null);
    }
  }, [aberto, turmaId]);

  if (!sessaoProf) return null;

  const verToken = async () => {
    if (turmaId === null || buscando) return;
    setBuscando(true);
    setErroToken(null);
    try {
      const r = await api<TokenDaTurma>('GET', `/turmas/${turmaId}/token`);
      setToken(r.token);
      AccessibilityInfo.announceForAccessibility(`Token da turma: ${[...r.token].join(' ')}`);
    } catch {
      setErroToken('Sem conexão. O token aparece quando houver internet.');
    } finally {
      setBuscando(false);
    }
  };
  const nome = sessaoProf.nome;

  const ir = (rota: Href) => {
    onFechar();
    router.push(rota);
  };
  const fazerSair = () => {
    onFechar();
    sairProf();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/acesso');
    AccessibilityInfo.announceForAccessibility('Você saiu.');
  };

  const item = (rotulo: string, rota: Href) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => (rota === '/professor/turma' ? onFechar() : ir(rota))}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: t.spacing[4],
        borderBottomWidth: t.border.hairline,
        borderBottomColor: c.ink,
        backgroundColor: pressed ? c.surfaceSunken : 'transparent',
      })}
    >
      <Text variant="barTitle" style={{ fontSize: Math.round(14 * t.fontScale) }}>
        {rotulo}
      </Text>
      <Text variant="monoStrong">→</Text>
    </Pressable>
  );

  return (
    <Modal transparent visible={aberto} animationType={t.reduceMotion ? 'none' : 'fade'} onRequestClose={onFechar} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <SafeAreaView
          accessibilityViewIsModal
          accessibilityLabel="Menu do professor"
          style={{ width: '86%', maxWidth: 320, backgroundColor: c.surface, borderRightWidth: t.border.strong, borderRightColor: c.ink }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'stretch', padding: t.spacing[4], borderBottomWidth: t.border.strong, borderBottomColor: c.ink }}>
            <View style={{ width: 64, minHeight: 64, alignItems: 'center', justifyContent: 'center', backgroundColor: c.keyword }} importantForAccessibility="no">
              <Text variant="title" style={{ color: c.onKeyword }}>
                {nome.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1, justifyContent: 'center', marginLeft: t.spacing[3], paddingLeft: t.spacing[3], borderLeftWidth: t.border.strong, borderLeftColor: c.ink }}>
              <Text variant="bodyStrong" numberOfLines={2}>
                {nome}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Trocar de turma. Atual: ${turma ?? 'nenhuma'}`} onPress={() => ir('/professor/turmas')} style={{ minHeight: 40, justifyContent: 'center' }}>
                <Text variant="bodyStrong">
                  {'Turma '}
                  <Text variant="mono" tone="inkSoft">
                    {turma ?? '—'}
                  </Text>
                </Text>
              </Pressable>
            </View>
            <View style={{ alignSelf: 'center' }}>
              <IconButton icon="fechar" accessibilityLabel="Fechar menu" onPress={onFechar} />
            </View>
          </View>
          {turmaId !== null ? (
            <View style={{ gap: t.spacing[2], padding: t.spacing[4], borderBottomWidth: t.border.strong, borderBottomColor: c.ink }}>
              <Text variant="mono" tone="inkSoft" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                Token da turma
              </Text>
              {token ? (
                <Text variant="title" selectable accessibilityLabel={`Token da turma: ${[...token].join(' ')}`} style={{ letterSpacing: 2 }}>
                  {formatarTokenTurma(token)}
                </Text>
              ) : (
                <Button title="Ver token" onPress={() => void verToken()} loading={buscando} accessibilityHint="Mostra o token que os alunos digitam no primeiro acesso" />
              )}
              <Text variant="mono" tone="inkSoft">
                {erroToken ?? 'Passe aos alunos para o 1º acesso. Token novo só pelo Administrativo.'}
              </Text>
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            {item('Painel da turma', '/professor/turma')}
            {item('Módulos', '/professor/modulos')}
            {item('Trocar de turma', '/professor/turmas')}
            {item('Ajustes', '/ajustes')}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', padding: t.spacing[4], borderTopWidth: t.border.strong, borderTopColor: c.ink }}>
            <Button title="Sair" onPress={fazerSair} />
          </View>
        </SafeAreaView>
        <Pressable accessibilityLabel="Fechar menu" onPress={onFechar} style={{ flex: 1, backgroundColor: c.ink, opacity: 0.55 }} />
      </View>
    </Modal>
  );
}
