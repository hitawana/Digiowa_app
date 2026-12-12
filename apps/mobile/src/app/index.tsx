import { Redirect } from 'expo-router';

/** Entrada do app: abre a apresentação, primeira tela do protótipo. */
export default function Index() {
  return <Redirect href="/apresentacao" />;
}
