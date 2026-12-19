import { router, type Href } from 'expo-router';
import { AccessibilityInfo, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, IconButton, Text } from '@/components';
import { useProfessor } from '@/data/professor';
import { useTheme } from '@/theme';

/** Menu do professor (protótipo): nome + turma · Painel da turma · Módulos · Trocar de turma · Ajustes · Sair. */
export function MenuProfessor({ aberto, onFechar, turma }: { aberto: boolean; onFechar: () => void; turma: string | null }) {
  const t = useTheme();
  const c = t.colors;
  const { sessaoProf, sairProf } = useProfessor();
  if (!sessaoProf) return null;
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
