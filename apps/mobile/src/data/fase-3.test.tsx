import { act, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { memoria, redeReal, servidorMock } from '../../test/mocks';
import { renderTela } from '../../test/render';

jest.mock('expo-router', () => ({ router: require('../../test/mocks').rotas }));
jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);

import { dadosDeExemplo } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';

const CHAVE = 'dados.JDI 2026|JDI-12';
let app: ReturnType<typeof useEstadoApp>;
function Espiao() {
  app = useEstadoApp();
  return <Text>{`rede:${app.rede} pendentes:${app.dados.pendencias.length}`}</Text>;
}

beforeEach(() => {
  memoria.clear();
  jest.clearAllMocks();
  redeReal.valor = 'online';
  memoria.set('sessao', { turma: 'JDI 2026', mat: 'JDI-12' });
  memoria.set('token.JDI 2026|JDI-12', 't'); // sessão na API (desde a 7.5 o app não entra sozinho)
  memoria.set(CHAVE, dadosDeExemplo());
});
afterAll(() => {
  redeReal.valor = 'offline';
});

it('envio automático e botão ao mesmo tempo não duplicam (uma trava só)', async () => {
  await renderTela(<Espiao />);
  await act(async () => {
    await Promise.all([app.enviarPendencias(), app.enviarPendencias(true), app.enviarPendencias(true)]);
  });
  expect(servidorMock.enviarResposta).toHaveBeenCalledTimes(2);
  expect((memoria.get(CHAVE) as { pendencias: unknown[] }).pendencias).toHaveLength(0);
});

it('tempo esgotado durante o envio marca instável e mantém a fila inteira', async () => {
  servidorMock.enviarResposta.mockRejectedValueOnce(Object.assign(new Error('Tempo esgotado no envio.'), { tipo: 'tempo' }));
  await renderTela(<Espiao />);
  await act(async () => {}); // termina a busca de comandos na API ao abrir
  await act(async () => {
    await app.enviarPendencias(true);
  });
  expect(screen.getByText('rede:instavel pendentes:2')).toBeTruthy();
  expect(app.envio).toMatchObject({ fase: 'falha', enviados: 0, total: 2 });
});
