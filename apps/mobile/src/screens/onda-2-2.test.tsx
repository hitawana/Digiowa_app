import { act, fireEvent, screen } from '@testing-library/react-native';
import { useEffect } from 'react';

import { memoria, params, rotas } from '../../test/mocks';
import { renderTela } from '../../test/render';

jest.mock('expo-router', () => {
  const m = require('../../test/mocks');
  return { router: m.rotas, useLocalSearchParams: () => m.params };
});
jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);

import type { Rede } from '@/components';
import { dadosDeExemplo } from '@/data/aluno';
import { useEstadoApp } from '@/data/estado-app';
import { Disciplina } from '@/screens/disciplina';
import { Disciplinas } from '@/screens/disciplinas';
import { Inicio } from '@/screens/inicio';
import { Pastas } from '@/screens/pastas';
import { Pendencias } from '@/screens/pendencias';

function ComRede({ rede, children }: { rede: Rede; children: React.ReactNode }) {
  const { setRede } = useEstadoApp();
  useEffect(() => setRede(rede), [rede, setRede]);
  return <>{children}</>;
}

beforeEach(() => {
  memoria.clear();
  jest.clearAllMocks();
  for (const k of Object.keys(params)) delete params[k];
  // Aluno 12 logado, com o histórico de exemplo (2 pendências).
  memoria.set('sessao', { turma: 'JDI 2026', mat: 'JDI-12' });
  memoria.set('token.JDI 2026|JDI-12', 't'); // sessão na API (desde a 7.5 o app não entra sozinho)
  memoria.set('turma', { codigo: 'JDI 2026', prefixo: 'JDI', recebidaEm: '08:00' });
  memoria.set('dados.JDI 2026|JDI-12', dadosDeExemplo());
});

describe('Início', () => {
  it('destaca o módulo em andamento e filtra por estado', async () => {
    await renderTela(<Inicio />);
    expect(screen.getByText('Continuar')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Concluído, 1' }));
    expect(screen.getByText('2.2 · Laços de repetição e conversão de código')).toBeTruthy();
    expect(screen.getByText('Limpar filtro')).toBeTruthy();
  });

  it('abre o menu com o número de pendências', async () => {
    await renderTela(<Inicio />);
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir menu' }));
    expect(screen.getByRole('button', { name: 'Pendências: 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Como funciona' })).toBeTruthy();
  });
});

describe('Disciplinas e disciplina', () => {
  it('lista as 2 disciplinas e abre a escolhida', async () => {
    await renderTela(<Disciplinas />);
    await fireEvent.press(screen.getByRole('button', { name: /^Lógica de Programação e POO\. 2 módulos, 1 concluídos, 1 pendente$/ }));
    expect(rotas.push).toHaveBeenCalledWith({ pathname: '/disciplina', params: { id: 'lpoo' } });
  });

  it('mostra só os módulos da disciplina', async () => {
    params.id = 'lpoo';
    await renderTela(<Disciplina />);
    expect(screen.getByRole('header', { name: 'Lógica de Programação e POO' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^2\.\d · / })).toHaveLength(2);
  });
});

describe('Pastas', () => {
  it('mostra as 3 partes com resumo e abre a escolhida', async () => {
    params.id = 'acso-1-1';
    await renderTela(<Pastas />, { reduzir: true });
    expect(screen.getByRole('button', { name: 'Questão. 1 de 4 respondidas' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Aula\. Unidade 2 de 4$/ }));
    expect(rotas.push).toHaveBeenCalledWith({ pathname: '/modulo', params: { id: 'acso-1-1', aba: 'aula' } });
  });
});

describe('Pendências', () => {
  it('bloqueia o envio offline', async () => {
    await renderTela(<Pendencias />);
    expect(screen.getByText('Sem conexão')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aguardando conexão (2)' })).toBeDisabled();
  });

  it('envia a fila sozinho quando a rede volta', async () => {
    await renderTela(
      <ComRede rede="online">
        <Pendencias />
      </ComRede>,
    );
    await act(async () => {});
    expect((memoria.get('dados.JDI 2026|JDI-12') as { pendencias: unknown[] }).pendencias).toHaveLength(0);
    expect(screen.getByText('Tudo enviado')).toBeTruthy();
  });
});
