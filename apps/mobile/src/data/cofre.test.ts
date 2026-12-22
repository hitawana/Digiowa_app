import { memoria, segredo } from '../../test/mocks';

jest.mock('@/data/armazenamento', () => require('../../test/mocks').armazenamentoMock);

import { apagarSegredo, chaveSegura, gravarSegredo, lerSegredo } from '@/data/cofre';

beforeEach(() => memoria.clear());

describe('cofre (7.7)', () => {
  it('chave só com caracteres aceitos pelo SecureStore e sem colisão', () => {
    expect(chaveSegura('token.JDI 2026|JDI-12')).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(chaveSegura('a_b')).not.toBe(chaveSegura('a b'));
  });

  it('grava no cofre e não deixa cópia no banco comum', () => {
    memoria.set('prof.sessao', { token: 'velho' });
    expect(gravarSegredo('prof.sessao', { token: 'novo' })).toBe(true);
    expect(segredo('prof.sessao')).toEqual({ token: 'novo' });
    expect(memoria.has('prof.sessao')).toBe(false);
  });

  it('sessão gravada antes da 7.7 migra do banco comum para o cofre na 1ª leitura', () => {
    memoria.set('token.JDI 2026|JDI-12', 'jwt-antigo');
    expect(lerSegredo('token.JDI 2026|JDI-12', null)).toBe('jwt-antigo');
    expect(memoria.has('token.JDI 2026|JDI-12')).toBe(false);
    expect(segredo('token.JDI 2026|JDI-12')).toBe('jwt-antigo');
  });

  it('apagar vale na hora para a leitura síncrona', async () => {
    gravarSegredo('prof.sessao', { token: 'x' });
    apagarSegredo('prof.sessao');
    expect(lerSegredo('prof.sessao', null)).toBe(null);
    await Promise.resolve();
    expect(segredo('prof.sessao')).toBeUndefined();
  });
});
