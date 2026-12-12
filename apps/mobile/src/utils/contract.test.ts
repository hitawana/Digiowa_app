import { isBaixarPacoteCommand, PUSH_CONTRACT_VERSION } from '@digiowa/contract';

test('app resolve o contrato compartilhado', () => {
  expect(PUSH_CONTRACT_VERSION).toBe(1);
  expect(isBaixarPacoteCommand({})).toBe(false);
});
