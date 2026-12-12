/**
 * Contrato do comando de push (servidor -> cliente).
 * O push carrega apenas o comando; o pacote do módulo é baixado
 * em uma requisição HTTP separada e verificado pelo checksum.
 */
export const PUSH_CONTRACT_VERSION = 1 as const;

export type PushCommandType = 'baixar_pacote';

export interface BaixarPacoteCommand {
  versao_contrato: typeof PUSH_CONTRACT_VERSION;
  comando: 'baixar_pacote';
  id_comando: string;
  modulo: {
    id: string;
    versao: number;
  };
  pacote: {
    url: string;
    tamanho_bytes: number;
    sha256: string;
  };
  emitido_em: string;
}

export type PushCommand = BaixarPacoteCommand;

/** Estados locais do comando no aparelho. */
export type CommandState =
  | 'recebido'
  | 'baixando'
  | 'verificando'
  | 'disponivel'
  | 'falhou';

const SHA256_HEX = /^[a-f0-9]{64}$/;

export function isBaixarPacoteCommand(value: unknown): value is BaixarPacoteCommand {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, any>;
  return (
    v.versao_contrato === PUSH_CONTRACT_VERSION &&
    v.comando === 'baixar_pacote' &&
    typeof v.id_comando === 'string' &&
    typeof v.modulo?.id === 'string' &&
    Number.isInteger(v.modulo?.versao) &&
    typeof v.pacote?.url === 'string' &&
    v.pacote.url.startsWith('https://') &&
    Number.isInteger(v.pacote?.tamanho_bytes) &&
    typeof v.pacote?.sha256 === 'string' &&
    SHA256_HEX.test(v.pacote.sha256) &&
    typeof v.emitido_em === 'string'
  );
}
