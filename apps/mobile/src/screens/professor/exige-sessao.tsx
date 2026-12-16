import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useProfessor } from '@/data/professor';

/** Tela do professor aberta sem sessão (link direto ou token vencido) vai para Entrar. */
export function ExigeSessaoProf({ children }: { children: ReactNode }) {
  const { sessaoProf } = useProfessor();
  if (!sessaoProf) return <Redirect href="/professor/entrar" />;
  return <>{children}</>;
}
