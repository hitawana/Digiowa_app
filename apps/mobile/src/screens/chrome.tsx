import { router } from 'expo-router';

import { AppBar, ConnectionBar, IconButton } from '@/components';
import { REDE_TXT, useEstadoApp } from '@/data/estado-app';
import { useProfessor } from '@/data/professor';
import { ROTAS, type Rota } from '@/navigation/rotas';

/** Volta uma tela; sem histórico (rota aberta direto), cai na tela-base da sessão. */
export function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * Barra de conexão + barra do app de cada tela (atualizarCG e atualizarBarra do protótipo).
 * "Aa" só aparece com sessão aberta.
 */
export function ChromeTela({ rota, titulo, onMenu }: { rota: Rota; titulo?: string; onMenu?: () => void }) {
  const cfg = ROTAS[rota];
  const { rede, sessao, dados, enviando } = useEstadoApp();
  const { sessaoProf } = useProfessor();
  const doProfessor = rota.startsWith('prof-');
  const comSessao = doProfessor ? !!sessaoProf : !!sessao;
  // O indicador de pendências é do aluno: só com sessão, fora do acesso e quando há pendências (> 0).
  const pendentes = !doProfessor && sessao && rota !== 'acesso' ? dados.pendencias.length : 0;

  const esquerda =
    cfg.esquerda === 'voltar' ? (
      <IconButton icon="voltar" accessibilityLabel="Voltar" onPress={voltar} />
    ) : cfg.esquerda === 'menu' ? (
      <IconButton icon="menu" accessibilityLabel="Abrir menu" onPress={onMenu} />
    ) : undefined;

  return (
    <>
      <ConnectionBar
        rede={rede}
        texto={enviando ? 'Enviando…' : REDE_TXT[rede]}
        pendentes={pendentes}
        onPressPendentes={rota === 'pendencias' ? undefined : () => router.push('/pendencias')}
      />
      <AppBar
        title={titulo ?? cfg.titulo}
        left={esquerda}
        right={
          cfg.aa && comSessao && rota !== 'ajustes' ? (
            <IconButton label="Aa" accessibilityLabel="Ajustes de leitura e tema" onPress={() => router.push('/ajustes')} />
          ) : undefined
        }
      />
    </>
  );
}
