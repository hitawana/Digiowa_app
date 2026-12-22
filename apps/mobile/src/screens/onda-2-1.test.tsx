import { fireEvent, screen } from '@testing-library/react-native';

import { useEffect } from 'react';

import { armazenamentoMock, memoria, redeReal, rotas, segredo, servidorMock } from '../../test/mocks';
import { renderTela } from '../../test/render';

jest.mock('expo-router', () => ({ router: require('../../test/mocks').rotas }));
jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);

import { useEstadoApp } from '@/data/estado-app';
import { conferirVerificador, criarVerificador } from '@/data/verificador';
import { Acesso, mascararToken } from '@/screens/acesso';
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

// SHA-256 de verdade (o do app vem do expo-crypto, nativo); os testes rodam no Node.
const { createHash } = require('crypto') as { createHash: (alg: string) => { update: (t: string) => { digest: (e: 'hex') => string } } };
const hashReal = async (t: string) => createHash('sha256').update(t).digest('hex');
const TOKEN = 'ABCD2345';

/** Rede simulada da tela (o acesso com internet precisa de "online"). */
function ComRede({ rede, children }: { rede: 'online' | 'offline'; children: React.ReactNode }) {
  const { setRede } = useEstadoApp();
  useEffect(() => setRede(rede), [setRede, rede]);
  return <>{children}</>;
}

async function ateOCodigo() {
  await fireEvent.changeText(screen.getByLabelText('Token da turma'), 'abcd 2345');
  await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Entendi' }));
}

describe('Acesso', () => {
  it('token em 2 blocos; formato errado e 1º acesso sem internet não seguem', async () => {
    expect(mascararToken('abcd2345x')).toBe('ABCD-2345');
    expect(mascararToken('ab-c')).toBe('ABC');
    await renderTela(<ComRede rede="offline"><Acesso /></ComRede>);
    await fireEvent.changeText(screen.getByLabelText('Token da turma'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/O token tem 8 letras e números/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Token da turma'), TOKEN);
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/O 1º acesso precisa de internet/)).toBeTruthy();
    expect(servidorMock.conferirTokenTurma).not.toHaveBeenCalled();
  });

  it('1º acesso: token → instruções com a sigla → código; guarda sessão, token da API e verificador', async () => {
    servidorMock.sha256.mockImplementation(hashReal);
    memoria.set('turma', { codigo: 'JDI 2026', prefixo: 'JDI', recebidaEm: '08:00' });
    await renderTela(<ComRede rede="online"><Acesso /></ComRede>);
    await fireEvent.changeText(screen.getByLabelText('Token da turma'), 'abcd 2345');
    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('1. A sigla da turma: JDI')).toBeTruthy();
    expect(servidorMock.conferirTokenTurma).toHaveBeenCalledWith(TOKEN);
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }));
    await fireEvent.changeText(screen.getByLabelText('Código pessoal'), 'jdi12');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText(/Use JDI \+ nº da chamada/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Código pessoal'), 'jdi 12 05/03/2012');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(servidorMock.entrarNaApi).toHaveBeenCalledWith(TOKEN, 'JDI1205032012');
    expect(memoria.get('sessao')).toEqual({ turma: 'JDI 2026', mat: 'JDI-12' });
    expect(segredo('token.JDI 2026|JDI-12')).toBe('t');
    expect(memoria.has('token.JDI 2026|JDI-12')).toBe(false); // nada no banco comum
    const [v] = memoria.get('verificadores') as any[];
    expect(JSON.stringify(v)).not.toMatch(/2012|ABCD/);
    expect(await conferirVerificador([v], TOKEN, 'JDI1205032012', hashReal)).toBeTruthy();
    expect(rotas.replace).toHaveBeenCalledWith('/inicio');
  });

  it('recusa da API aparece com a mensagem dela (código errado, bloqueio)', async () => {
    servidorMock.entrarNaApi.mockRejectedValueOnce(Object.assign(new servidorMock.ErroEnvio('Muitas tentativas. Tente de novo em 15 min.', 'recusado'), { status: 429 }));
    memoria.set('turma', { codigo: 'JDI 2026', prefixo: 'JDI', recebidaEm: '08:00' });
    await renderTela(<ComRede rede="online"><Acesso /></ComRede>);
    await ateOCodigo();
    await fireEvent.changeText(screen.getByLabelText('Código pessoal'), 'JDI1205032012');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText(/Muitas tentativas/)).toBeTruthy();
    expect(memoria.has('sessao')).toBe(false);
  });

  it('sem internet: entra de novo só com o token e o código já usados neste aparelho', async () => {
    servidorMock.sha256.mockImplementation(hashReal);
    memoria.set('turma', { codigo: 'JDI 2026', prefixo: 'JDI', recebidaEm: '08:00' });
    memoria.set('verificadores', [await criarVerificador({ turma: { codigo: 'JDI 2026', prefixo: 'JDI' }, matricula: 'JDI-12', nome: 'Ana' }, TOKEN, 'JDI1205032012', hashReal, 's1')]);
    await renderTela(<ComRede rede="offline"><Acesso /></ComRede>);
    await ateOCodigo();
    await fireEvent.changeText(screen.getByLabelText('Código pessoal'), 'JDI1206032012');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText(/só entra quem já entrou neste aparelho/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Código pessoal'), 'JDI1205032012');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(memoria.get('sessao')).toEqual({ turma: 'JDI 2026', mat: 'JDI-12' });
    expect(segredo('token.JDI 2026|JDI-12') ?? null).toBe(null);
    expect(servidorMock.entrarNaApi).not.toHaveBeenCalled();
  });

  it('sessão revogada pela API (401) volta para a tela do token e mantém os dados do aluno', async () => {
    memoria.set('sessao', { turma: 'JDI 2026', mat: 'JDI-12' });
    memoria.set('token.JDI 2026|JDI-12', 'velho');
    memoria.set('dados.JDI 2026|JDI-12', { progresso: { x: 1 }, pendencias: [] });
    servidorMock.buscarComandos.mockRejectedValueOnce(Object.assign(new servidorMock.ErroEnvio('Sessão encerrada: a turma tem um token novo. Entre de novo.', 'recusado'), { status: 401 }));
    redeReal.valor = 'online';
    try {
      await renderTela(<Acesso />);
      await screen.findByText('Sessão encerrada: a turma tem um token novo. Entre de novo.');
    } finally {
      redeReal.valor = 'offline';
    }
    expect(memoria.has('sessao')).toBe(false);
    expect(segredo('token.JDI 2026|JDI-12') ?? null).toBe(null);
    expect(memoria.get('dados.JDI 2026|JDI-12')).toEqual({ progresso: { x: 1 }, pendencias: [] });
    expect(rotas.replace).toHaveBeenCalledWith('/acesso');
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
