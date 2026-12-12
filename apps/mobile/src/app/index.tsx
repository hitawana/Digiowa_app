import { Redirect } from 'expo-router';

import { useEstadoApp } from '@/data/estado-app';

/** Rota inicial (rotaInicial do protótipo): apresentação 1x por aparelho, depois acesso, depois início. */
export default function Index() {
  const { apresentacaoVista, sessao } = useEstadoApp();
  if (!apresentacaoVista) return <Redirect href="/apresentacao" />;
  if (!sessao) return <Redirect href="/acesso" />;
  return <Redirect href="/inicio" />;
}
