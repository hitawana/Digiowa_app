import { fireEvent, screen } from '@testing-library/react-native';
import { useEffect } from 'react';

import { memoria, params, rotas, segredo, servidorMock } from '../../test/mocks';
import { renderTela } from '../../test/render';

jest.mock('expo-router', () => {
  const m = require('../../test/mocks');
  return { router: { ...m.rotas, dismissAll: jest.fn(), canDismiss: () => true, dismissTo: jest.fn() }, useLocalSearchParams: () => m.params, useFocusEffect: jest.fn() };
});
jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);
// Galeria do sistema (react-native-image-picker) trocada por uma foto pequena já reduzida.
jest.mock('@/data/foto', () => ({ escolherFotoDaGaleria: jest.fn(async () => ({ ok: true, dados: 'data:image/jpeg;base64,AAAA', bytes: 3 })) }));

import { useEstadoApp } from '@/data/estado-app';
import { MODULOS } from '@/data/fixtures/modulos';
import { EditarModulo } from '@/screens/professor/editar';
import { EntrarProfessor } from '@/screens/professor/entrar';
import { MenuProfessor } from '@/screens/professor/menu';
import { PainelTurma } from '@/screens/professor/painel';

// Respostas da API do professor por caminho (apps/api, 5.3).
const API: Record<string, unknown> = {
  '/professor/login': { token: 'tk', nome: 'Prof. Ana' },
  '/turmas/1/token': { token: 'ABCD2345', versao: 1 },
  '/turmas': [{ id: 1, codigo: 'JDI 2026', prefixo: 'JDI', vagas: 40, alunos: 2 }],
  '/turmas/1/liberacoes': [
    { id: 7, modulo_id: 'm1', versao: 1, titulo: 'Camadas do sistema', criado_em: '2026-12-14T10:00:00Z', contagens: { recebido: 1, baixado: 0, enviado: 0, deslogado: 0, nunca_acessou: 1 } },
  ],
  '/liberacoes/7/alunos': [
    { matricula: 'JDI-12', nome: 'Ana', acesso: 'ativo', estado: 'recebido', nota: { acertos: 2, total: 3, pendentes: 1, itens: {} } },
    { matricula: 'JDI-13', nome: 'Bruno', acesso: 'nunca_acessou', estado: 'nunca_acessou', nota: null },
  ],
  [`/pacotes/${MODULOS[0].id}/1.json`]: { manifesto: { formato: 1, modulo_id: MODULOS[0].id, versao: 1 }, conteudo: MODULOS[0] },
  '/pacotes': { ok: true },
};
// Cliente da API simulado (o mock global de '@/data/servidor' vem de test/setup-nativos.ts).
beforeEach(() => {
  servidorMock.chamar.mockImplementation(async (_m: string, caminho: string, corpo?: { senha?: string }) => {
    if (caminho === '/professor/login' && corpo?.senha === 'bloq') throw Object.assign(new servidorMock.ErroEnvio('Muitas tentativas. Tente de novo em 15 min.', 'recusado'), { status: 429 });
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
    await fireEvent.changeText(screen.getByLabelText(/^Senha/), 'bloq');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText(/Muitas tentativas\. Tente de novo em 15 min\./)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(/^Senha/), 'certa');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByRole('button', { name: 'Entrar' });
    expect(segredo('prof.sessao')).toMatchObject({ token: 'tk', nome: 'Prof. Ana' });
    expect(memoria.has('prof.sessao')).toBe(false); // nada no banco comum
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

  it('Menu: token da turma só aparece quando o professor pede, em 2 blocos', async () => {
    memoria.set('prof.sessao', { token: 'tk', nome: 'Prof. Ana', email: 'a@b' });
    await renderTela(<Online><MenuProfessor aberto onFechar={jest.fn()} turma="JDI 2026" turmaId={1} /></Online>);
    expect(screen.queryByText('ABCD-2345')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver token' }));
    expect(await screen.findByText('ABCD-2345')).toBeTruthy();
    expect(servidorMock.chamar).toHaveBeenCalledWith('GET', '/turmas/1/token', undefined, 'tk');
  });

  it('P5: rascunho fica no aparelho e enviar publica a versão seguinte validada', async () => {
    memoria.set('prof.sessao', { token: 'tk', nome: 'Prof. Ana', email: 'a@b' });
    Object.assign(params, { modulo: MODULOS[0].id, versao: '1' });
    await renderTela(<Online><EditarModulo /></Online>);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Título corrigido');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar para editar depois' }));
    expect(memoria.get(`prof.rascunho.${MODULOS[0].id}`)).toMatchObject({ base: 1, modulo: { titulo: 'Título corrigido' } });

    await fireEvent.changeText(screen.getByLabelText('Questão 1, alternativa A'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar nova versão (v2)' }));
    expect(screen.getByText(/Preencha todas as alternativas da questão 1/)).toBeTruthy();
    expect(servidorMock.chamar).not.toHaveBeenCalledWith('POST', '/pacotes', expect.anything(), 'tk');

    await fireEvent.changeText(screen.getByLabelText('Questão 1, alternativa A'), 'Opção corrigida');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar nova versão (v2)' }));
    await screen.findByRole('button', { name: 'Enviar nova versão (v2)' });
    const envio = servidorMock.chamar.mock.calls.find((c) => c[1] === '/pacotes');
    expect(envio?.[2]).toMatchObject({ manifesto: { formato: 1, modulo_id: MODULOS[0].id, versao: 2 }, conteudo: { titulo: 'Título corrigido', versao: 2 } });
    expect(memoria.has(`prof.rascunho.${MODULOS[0].id}`)).toBe(false);
  });

  it('P5: apagar ao sair da conta limpa todos os rascunhos do aparelho', () => {
    const { apagarRascunhos, salvarRascunho, temRascunho } = require('@/data/rascunhos');
    salvarRascunho('x', { modulo: MODULOS[0], base: 1, salvoEm: '' });
    expect(temRascunho('x')).toBe(true);
    apagarRascunhos();
    expect(temRascunho('x')).toBe(false);
    expect(memoria.has('prof.rascunho.x')).toBe(false);
  });

  it('P5: foto na unidade com local pelos botões, descrição obrigatória e envio dentro do pacote', async () => {
    memoria.set('prof.sessao', { token: 'tk', nome: 'Prof. Ana', email: 'a@b' });
    Object.assign(params, { modulo: MODULOS[0].id, versao: '1' });
    await renderTela(<Online><EditarModulo /></Online>);
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar foto à unidade 1' }));
    expect(await screen.findByText('Local atual: Depois do texto.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Mover a foto da unidade 1 para cima' }));
    expect(screen.getByText('Local atual: Antes do texto.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mover a foto da unidade 1 para cima' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar nova versão (v2)' }));
    expect(screen.getByText(/Escreva a descrição de cada foto/)).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Descrição da foto da unidade 1'), 'Placa-mãe com processador e memória');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar nova versão (v2)' }));
    await screen.findByRole('button', { name: 'Enviar nova versão (v2)' });
    const envio = servidorMock.chamar.mock.calls.find((c) => c[1] === '/pacotes');
    expect(envio?.[2].conteudo.aula.unidades[0].imagem).toEqual({ dados: 'data:image/jpeg;base64,AAAA', descricao: 'Placa-mãe com processador e memória', posicao: 'antes_do_texto' });
  });
});
