import { fireEvent, screen } from '@testing-library/react-native';
import { useEffect } from 'react';

import { memoria, rotas, servidorMock } from '../../test/mocks';
import { renderTela } from '../../test/render';

jest.mock('expo-router', () => {
  const m = require('../../test/mocks');
  return { router: { ...m.rotas, dismissAll: jest.fn(), dismissTo: jest.fn() }, useLocalSearchParams: () => m.params };
});
jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);

import { useEstadoApp } from '@/data/estado-app';
import { EntrarProfessor } from '@/screens/professor/entrar';
import { PainelTurma } from '@/screens/professor/painel';

// Respostas da API do professor por caminho (apps/api, 5.3).
const API: Record<string, unknown> = {
  '/professor/login': { token: 'tk', nome: 'Prof. Ana' },
  '/turmas': [{ id: 1, codigo: 'JDI 2026', prefixo: 'JDI', vagas: 40, alunos: 2 }],
  '/turmas/1/liberacoes': [
    { id: 7, modulo_id: 'm1', versao: 1, titulo: 'Camadas do sistema', criado_em: '2026-12-14T10:00:00Z', contagens: { recebido: 1, baixado: 0, enviado: 0, deslogado: 0, nunca_acessou: 1 } },
  ],
  '/liberacoes/7/alunos': [
    { matricula: 'JDI-12', nome: 'Ana', acesso: 'ativo', estado: 'recebido', nota: { acertos: 2, total: 3, pendentes: 1, itens: {} } },
    { matricula: 'JDI-13', nome: 'Bruno', acesso: 'nunca_acessou', estado: 'nunca_acessou', nota: null },
  ],
};
// Cliente da API simulado (o mock global de '@/data/servidor' vem de test/setup-nativos.ts).
beforeEach(() => {
  servidorMock.chamar.mockImplementation(async (_m: string, caminho: string, corpo?: { senha?: string }) => {
    if (caminho === '/professor/login' && corpo?.senha !== 'certa') throw Object.assign(new servidorMock.ErroEnvio('E-mail ou senha incorretos.', 'recusado'), { status: 401 });
    return API[caminho];
  });
});

/** O professor é a ponta online: os testes rodam com a rede simulada em "online". */
function Online({ children }: { children: React.ReactNode }) {
  const { setRede } = useEstadoApp();
  useEffect(() => setRede('online'), [setRede]);
  return <>{children}</>;
}

beforeEach(() => {
  memoria.clear();
  jest.clearAllMocks();
});

describe('Professor', () => {
  it('P1: pede e-mail e senha e só entra com a senha certa', async () => {
    await renderTela(<Online><EntrarProfessor /></Online>);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText(/Informe e-mail e senha/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'prof@escola.br');
    await fireEvent.changeText(screen.getByLabelText(/^Senha/), 'errada');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText(/E-mail ou senha incorretos/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(/^Senha/), 'certa');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByRole('button', { name: 'Entrar' });
    expect(memoria.get('prof.sessao')).toMatchObject({ token: 'tk', nome: 'Prof. Ana' });
    expect(rotas.replace).toHaveBeenCalledWith('/professor/turma');
  });

  it('P2: contagens por estado, aluno que nunca acessou e reenvio desligado sem ninguém faltando', async () => {
    memoria.set('prof.sessao', { token: 'tk', nome: 'Prof. Ana', email: 'a@b' });
    await renderTela(<Online><PainelTurma /></Online>);
    expect(await screen.findByLabelText('JDI-13, Bruno, Nunca acessou')).toBeTruthy();
    expect(screen.getByLabelText('JDI-12, Ana, Recebido, nota 2 de 3')).toBeTruthy();
    expect(screen.getByLabelText('Recebido: 1')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Ninguém faltando/ })).toBeDisabled();
  });
});
