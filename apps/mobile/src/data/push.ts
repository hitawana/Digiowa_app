import { isBaixarPacoteCommand } from '@digiowa/contract';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * Push da Fase 6. O aviso só adianta a busca de comandos: o app nunca baixa
 * direto do conteúdo do aviso, sempre pergunta à API (GET /aparelhos/:instalacao/comandos).
 */

/** Canal Android dos avisos de módulo (a API manda channelId "modulos"). */
export const CANAL_MODULOS = 'modulos';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

let tokenEmCache: string | null = null;
let negado = false;

/**
 * Expo push token desta instalação. Pede a permissão uma vez (Android 13+).
 * null = sem permissão, sem projectId ou falha (o app segue com a busca a cada 60 s).
 */
export async function obterTokenPush(): Promise<string | null> {
  if (tokenEmCache) return tokenEmCache;
  if (negado || Platform.OS === 'web') return null;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CANAL_MODULOS, { name: 'Módulos', importance: Notifications.AndroidImportance.HIGH });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') {
      negado = true;
      return null;
    }
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return null;
    tokenEmCache = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    return tokenEmCache;
  } catch {
    // sem rede ou serviço do Google indisponível: tenta de novo na próxima busca
    return null;
  }
}

const ehAvisoDeModulo = (data: unknown) => isBaixarPacoteCommand(data);

/**
 * Chama `buscar` quando chega um aviso de módulo com o app aberto, quando o aluno
 * toca no aviso, e ao abrir o app por um toque (app estava fechado).
 */
export function useGatilhoPush(buscar: () => void) {
  const ref = useRef(buscar);
  ref.current = buscar;
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const recebido = Notifications.addNotificationReceivedListener((n) => {
      if (ehAvisoDeModulo(n.request.content.data)) ref.current();
    });
    const tocado = Notifications.addNotificationResponseReceivedListener((r) => {
      if (ehAvisoDeModulo(r.notification.request.content.data)) ref.current();
    });
    const ultimo = Notifications.getLastNotificationResponse();
    if (ultimo && ehAvisoDeModulo(ultimo.notification.request.content.data)) {
      ref.current();
      Notifications.clearLastNotificationResponse();
    }
    return () => {
      recebido.remove();
      tocado.remove();
    };
  }, []);
}
