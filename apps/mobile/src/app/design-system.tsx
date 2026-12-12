import { Redirect } from 'expo-router';

import { DsShowcase } from '@/screens/ds-showcase';

/** Rota de desenvolvimento: vitrine do Design System (some do build de produção). */
export default function DesignSystem() {
  if (!__DEV__) return <Redirect href="/apresentacao" />;
  return <DsShowcase />;
}
