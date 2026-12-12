import { useState } from 'react';
import { View } from 'react-native';

import { Bar, Button, Dialog, Meta, Notice, Screen, StateBlock, Text } from '@/components';
import { useEstadoApp } from '@/data/estado-app';
import { useTheme } from '@/theme';

import { ChromeTela } from '../chrome';

const salvas = (n: number) => `${n} salva${n > 1 ? 's' : ''} no aparelho`;

/** Pendências: lista do que está salvo no aparelho e envio com bloqueio (D2, D4). */
export function Pendencias() {
  const t = useTheme();
  const { dados, rede, setRede, redeSimulada, sessao, envio: envioApp, enviarPendencias, limparEnvio } = useEstadoApp();
  // O diálogo só aparece para o envio pedido nesta tela (o envio automático segue em segundo plano).
  const [mostrar, setMostrar] = useState(false);
  const envio = mostrar ? envioApp : null;
  const n = dados.pendencias.length;

  const enviar = () => {
    setMostrar(true);
    void enviarPendencias(true);
  };
  const fechar = () => {
    setMostrar(false);
    limparEnvio();
  };
  const deNovo = () => {
    if (redeSimulada === 'instavel') setRede('online');
    setTimeout(() => void enviarPendencias(true), 0);
  };

  let aviso: React.ReactNode;
  if (!n) aviso = <StateBlock variant="success" head="Tudo enviado" text={`Nada pendente para ${sessao?.mat ?? 'você'}.`} />;
  else if (rede === 'offline') aviso = <Notice title="Sem conexão">{`${salvas(n)}.`}</Notice>;
  else aviso = <Notice title={rede === 'instavel' ? 'Conexão instável' : 'Online'}>Pronto para enviar.</Notice>;

  const pct = envio && envio.fase !== 'ok' ? Math.round((envio.enviados / envio.total) * 100) : 100;
  const textoDialogo =
    envio?.fase === 'enviando'
      ? `Enviando ${Math.min(envio.enviados + 1, envio.total)} de ${envio.total}… Não feche a tela.`
      : envio?.fase === 'falha'
        ? `Conexão caiu. ${envio.enviados} enviada(s), ${salvas(envio.total - envio.enviados)}.`
        : envio
          ? `${envio.enviados} enviada(s).`
          : '';

  return (
    <Screen chrome={<ChromeTela rota="pendencias" />}>
      <Text variant="title" accessibilityRole="header">
        Pendências
      </Text>
      {aviso}
      {n > 0 && (
        <View style={{ borderTopWidth: t.border.strong, borderTopColor: t.colors.ink }}>
          {dados.pendencias.map((p) => (
            <View key={p.id} style={{ paddingVertical: t.spacing[3], paddingHorizontal: t.spacing[1], borderBottomWidth: t.border.hairline, borderBottomColor: t.colors.ink }}>
              <Text variant="bodyStrong">{p.titulo}</Text>
              <Meta items={[p.tipo, p.resumo, p.hora]} />
            </View>
          ))}
        </View>
      )}
      {n > 0 && (
        <Button
          title={rede === 'offline' ? `Aguardando conexão (${n})` : `Enviar ${n}`}
          variant="primary"
          full
          disabled={rede === 'offline' || envioApp?.fase === 'enviando'}
          onPress={enviar}
        />
      )}

      <Dialog
        visible={!!envio}
        title={envio?.fase === 'falha' ? 'Não concluiu' : envio?.fase === 'ok' ? 'Enviado' : 'Enviando'}
        text={textoDialogo}
        onRequestClose={() => envio?.fase !== 'enviando' && fechar()}
      >
        <View style={{ width: '100%' }}>
          <Bar kind="envio" value={pct} label="Progresso do envio" />
        </View>
        {envio?.fase === 'enviando' && <Button title="Enviando…" variant="primary" loading disabled />}
        {envio?.fase === 'falha' && (
          <>
            <Button title="Voltar" onPress={fechar} />
            <Button title="Tentar de novo" variant="primary" onPress={deNovo} />
          </>
        )}
        {envio?.fase === 'ok' && <Button title="Concluir" variant="primary" onPress={fechar} />}
      </Dialog>
    </Screen>
  );
}
