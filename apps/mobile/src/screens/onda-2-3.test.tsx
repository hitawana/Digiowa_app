import { fireEvent, screen } from '@testing-library/react-native';

import { paraModuloDoAluno, type Modulo } from '@digiowa/contract';

import { memoria, params, repositorioMock, rotas, servidorMock } from '../../test/mocks';
import { renderTela } from '../../test/render';

jest.mock('expo-router', () => {
  const m = require('../../test/mocks');
  return { router: { ...m.rotas, dismissTo: jest.fn(), dismissAll: jest.fn(), canDismiss: () => true }, useLocalSearchParams: () => m.params };
});
jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);

import { ModuloTela } from '@/screens/modulo';
import { Perfil } from '@/screens/perfil';
import { Resultado } from '@/screens/resultado';

const CHAVE = 'dados.JDI 2026|JDI-12';

beforeEach(() => {
  memoria.clear();
  jest.clearAllMocks();
  for (const k of Object.keys(params)) delete params[k];
  memoria.set('sessao', { turma: 'JDI 2026', mat: 'JDI-12' });
  memoria.set('token.JDI 2026|JDI-12', 't'); // sessão na API (desde a 7.5 o app não entra sozinho)
  memoria.set('alunos', { 'JDI 2026|JDI-12': { nome: 'Ana' } });
});

it('aula avança de unidade e salva onde parou', async () => {
  Object.assign(params, { id: 'acso-1-1', aba: 'aula' });
  await renderTela(<ModuloTela />);
  expect(screen.getByRole('header', { name: 'A pilha de execução: do silício à tela' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Próxima' }));
  expect(screen.getByRole('header', { name: 'Firmware: o primeiro código a acordar' })).toBeTruthy();
  expect((memoria.get(CHAVE) as any).progresso['acso-1-1'].unidade).toBe(1);
});

it('questão salva a resposta e cria a pendência', async () => {
  Object.assign(params, { id: 'acso-1-1', aba: 'questao' });
  await renderTela(<ModuloTela />);
  await fireEvent.press(screen.getByRole('radio', { name: 'B) Firmware (BIOS/UEFI)' }));
  const d = memoria.get(CHAVE) as any;
  expect(d.progresso['acso-1-1'].respostas.q1).toBe(1);
  expect(d.pendencias[0]).toMatchObject({ tipo: 'Questão', resumo: '1 de 4 respondidas' });
});

it('resultado mostra a nota e o gabarito', async () => {
  params.id = 'lpoo-2-2';
  memoria.set(CHAVE, { progresso: { 'lpoo-2-2': { unidade: 0, respostas: { q1: 1, q2: 0, q3: 1, q4: ' 5 ' }, fim: true } }, pendencias: [] });
  await renderTela(<Resultado />);
  expect(screen.getByRole('header', { name: '3 de 4' })).toBeTruthy();
  expect(screen.getAllByText('Errada')).toHaveLength(1);
});

it('7.8: pacote do aluno (gabarito em hash) dá a mesma nota e não mostra o texto do gabarito da prática', async () => {
  const { createHash } = require('crypto') as { createHash: (alg: string) => { update: (t: string) => { digest: (e: 'hex') => string } } };
  const sha = (t: string) => createHash('sha256').update(t).digest('hex');
  servidorMock.sha256.mockImplementation(async (t: string) => sha(t));
  const original = repositorioMock.catalogo;
  const lista = original() as Modulo[];
  const doAluno = paraModuloDoAluno(lista.find((m) => m.id === 'lpoo-2-2')!, 'cd'.repeat(16), sha);
  repositorioMock.catalogo = () => lista.map((m) => (m.id === 'lpoo-2-2' ? doAluno : m)) as never;
  try {
    params.id = 'lpoo-2-2';
    memoria.set(CHAVE, { progresso: { 'lpoo-2-2': { unidade: 0, respostas: { q1: 1, q2: 0, q3: 1, q4: ' 5 ' }, fim: true } }, pendencias: [] });
    await renderTela(<Resultado />);
    expect(screen.getByRole('header', { name: '3 de 4' })).toBeTruthy();
    expect(screen.getAllByText('Errada')).toHaveLength(1);
  } finally {
    repositorioMock.catalogo = original;
  }
});

it('perfil mostra a ficha e sai da conta', async () => {
  await renderTela(<Perfil />);
  expect(screen.getByRole('header', { name: 'Ana' })).toBeTruthy();
  expect(screen.getByLabelText('Módulos concluídos: 0 de 4')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Sair desta conta' }));
  expect(memoria.has('sessao')).toBe(false);
  expect(rotas.replace).toHaveBeenCalledWith('/acesso');
});
