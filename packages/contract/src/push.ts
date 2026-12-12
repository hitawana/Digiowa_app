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

export const SHA256_HEX = /^[a-f0-9]{64}$/;

/**
 * Só https. A exceção é o servidor simulado da máquina de desenvolvimento
 * (emulador Android chega ao host por 10.0.2.2), sempre em http.
 */
export function urlDePacoteValida(url: string): boolean {
  if (url.startsWith('https://')) return true;
  return /^http:\/\/(10\.0\.2\.2|localhost|127\.0\.0\.1)(:\d+)?\//.test(url);
}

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
    urlDePacoteValida(v.pacote.url) &&
    Number.isInteger(v.pacote?.tamanho_bytes) &&
    typeof v.pacote?.sha256 === 'string' &&
    SHA256_HEX.test(v.pacote.sha256) &&
    typeof v.emitido_em === 'string'
  );
}
