// Módulos nativos da Fase 3 (SQLite, download, rede) trocados por versões em memória nos testes.
jest.mock('@/data/repositorio', () => require('./mocks').repositorioMock);
jest.mock('@/data/servidor', () => require('./mocks').servidorMock);
jest.mock('@/data/push', () => ({ obterTokenPush: async () => null, useGatilhoPush: () => {} }));
jest.mock('@/data/rede-real', () => ({ useRedeReal: () => require('./mocks').redeReal.valor }));
