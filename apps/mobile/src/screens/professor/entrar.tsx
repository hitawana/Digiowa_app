import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { Notice, RoundButton, Screen, Text, TextField } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { useProfessor } from '@/data/professor';
import { ErroEnvio } from '@/data/servidor';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

/** P1 · Entrar como professor: e-mail e senha (precisa de internet, D1). */
export function EntrarProfessor() {
  const t = useTheme();
  const { rede } = useEstadoApp();
  const { entrarProf } = useProfessor();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);
  const offline = rede === 'offline';

  const enviar = async () => {
    if (enviando) return;
    if (offline) return setErro('Sem internet. Conecte para entrar.');
    if (!email.trim() || !senha) return setErro('Informe e-mail e senha.');
    setErro(undefined);
    setEnviando(true);
    try {
      await entrarProf(email.trim(), senha);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/professor/turma');
      AccessibilityInfo.announceForAccessibility('Entrou como professor.');
    } catch (e) {
      const status = (e as { status?: number }).status;
      const msg = !(e instanceof ErroEnvio) || e.tipo !== 'recusado'
        ? 'Sem resposta do servidor. Tente de novo.'
        : status === 401 ? 'E-mail ou senha incorretos.' : e.message;
      setErro(msg);
      AccessibilityInfo.announceForAccessibility(msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Screen chrome={<ChromeTela rota="prof-entrar" />} centered keyboardShouldPersistTaps="handled">
      <View style={{ gap: t.spacing[2] }}>
        <Text variant="mono" tone="inkSoft" style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
          Acesso do professor
        </Text>
        <Text variant="title" accessibilityRole="header">
          Entrar
        </Text>
      </View>
      <TextField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        placeholder="professor@escola.br"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />
      <TextField label="Senha" error={erro} value={senha} onChangeText={setSenha} secureTextEntry autoComplete="current-password" returnKeyType="go" onSubmitEditing={enviar} />
      {offline && <Notice title="Sem conexão">Entrar precisa de internet.</Notice>}
      <RoundButton title="Entrar" onPress={enviar} disabled={enviando} />
    </Screen>
  );
}
