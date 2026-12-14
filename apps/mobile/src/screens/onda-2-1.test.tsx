import { fireEvent, screen } from '@testing-library/react-native';

import { armazenamentoMock, memoria, rotas } from '../../test/mocks';
import { renderTela } from '../../test/render';

jest.mock('expo-router', () => ({ router: require('../../test/mocks').rotas }));
jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);

import { conferirMatricula, mascararMatricula } from '@/data/matricula';
import { Acesso } from '@/screens/acesso';
import { Ajuda } from '@/screens/ajuda';
import { Ajustes } from '@/screens/ajustes';
import { Apresentacao } from '@/screens/apresentacao';

void armazenamentoMock;

beforeEach(() => {
  memoria.clear();
  jest.clearAllMocks();
});

describe('Apresentação', () => {
  it('mostra os 3 passos e o botão Começar, e grava que foi vista', async () => {
    await renderTela(<Apresentacao />);
    expect(screen.getByRole('header', { name: 'Digiowa' })).toBeTruthy();
    expect(screen.getByLabelText('2. Tudo fica salvo no aparelho.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));
    expect(memoria.get('apresentacao')).toBe(true);
    expect(rotas.replace).toHaveBeenCalledWith('/acesso');
  });
});

describe('Acesso', () => {
  it('normaliza e confere a matrícula como o protótipo', async () => {
    expect(mascararMatricula('jdi12')).toBe('JDI-12');
    expect(conferirMatricula('JDI-12')).toMatchObject({ ok: true, matricula: 'JDI-12' });
    expect(conferirMatricula('JDI-99')).toEqual({ ok: false, erro: 'Nº 99 não está na lista da JDI.' });
    expect(conferirMatricula('ABC-1')).toEqual({ ok: false, erro: 'Turma ABC não encontrada. Confira com o professor.' });
  });

  it('mostra erro de formato e bloqueia o 1º acesso sem internet', async () => {
    await renderTela(<Acesso />);
    const campo = screen.getByPlaceholderText('JDI-33');
    await fireEvent.changeText(campo, 'x');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('! Use turma e número. Ex.: JDI-33.')).toBeTruthy();
    await fireEvent.changeText(campo, 'jdi12');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('O 1º acesso da turma precisa de internet.')).toBeTruthy();
  });

  it('entra offline quando a turma já está no aparelho', async () => {
    memoria.set('turma', { codigo: 'JDI 2026', prefixo: 'JDI', recebidaEm: '08:00' });
    await renderTela(<Acesso />);
    await fireEvent.changeText(screen.getByPlaceholderText('JDI-33'), 'JDI-12');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(memoria.get('sessao')).toEqual({ turma: 'JDI 2026', mat: 'JDI-12' });
    expect(rotas.replace).toHaveBeenCalledWith('/inicio');
  });
});

describe('Ajustes', () => {
  it('troca tema e letra e grava no aparelho', async () => {
    await renderTela(<Ajustes />);
    expect(screen.getAllByRole('radio')).toHaveLength(7);
    await fireEvent.press(screen.getByRole('radio', { name: 'Alto contraste' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Extra' }));
    await fireEvent(screen.getByLabelText('Reduzir animações'), 'valueChange', true);
    expect(memoria.get('prefs')).toMatchObject({ tema: 'alto-contraste', fonte: 'extra-grande', reduzir: true });
  });

  it('liga a fonte para dislexia e grava no aparelho', async () => {
    await renderTela(<Ajustes />);
    await fireEvent(screen.getByLabelText(/^Fonte para dislexia/), 'valueChange', true);
    expect(memoria.get('prefs')).toMatchObject({ dislexia: true });
  });
});

describe('Ajuda', () => {
  it('mostra os passos e volta', async () => {
    await renderTela(<Ajuda />);
    // Título na barra do app e na tela, como no protótipo.
    expect(screen.getAllByRole('header', { name: 'Como funciona' })).toHaveLength(2);
    const botoes = screen.getAllByRole('button', { name: 'Voltar' });
    await fireEvent.press(botoes[botoes.length - 1]);
    expect(rotas.replace).toHaveBeenCalledWith('/');
  });
});
