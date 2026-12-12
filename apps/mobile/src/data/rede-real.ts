import { useNetworkState } from 'expo-network';

import type { Rede } from '@/components';

/** Estado de rede real do aparelho (D1): sem conexão, conectado sem internet, ou online. */
export function useRedeReal(): Rede {
  const s = useNetworkState();
  if (s.isConnected === false) return 'offline';
  if (s.isConnected && s.isInternetReachable === false) return 'instavel';
  return 'online';
}
