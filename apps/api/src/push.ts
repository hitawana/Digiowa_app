/**
 * Envio de push. O push só carrega o comando (o pacote é baixado depois por HTTP).
 * Expo Push API em produção; nos testes, um enviador falso.
 */
export interface MensagemPush {
  to: string;
  data: Record<string, unknown>;
  title?: string;
  body?: string;
  /** Canal Android criado pelo app ("modulos"). */
  channelId?: string;
}
export type ResultadoPush = { ok: true } | { ok: false; erro: string };
export interface EnviadorPush {
  enviar(msgs: MensagemPush[]): Promise<ResultadoPush[]>;
}

export const expoPush = (accessToken?: string): EnviadorPush => ({
  async enviar(msgs) {
    if (!msgs.length) return [];
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify(msgs.map((m) => ({ ...m, priority: 'high', _contentAvailable: true }))),
      });
      const body = (await res.json()) as { data?: { status: string; message?: string; details?: { error?: string } }[] };
      if (!res.ok || !Array.isArray(body.data)) return msgs.map(() => ({ ok: false, erro: `Expo Push respondeu ${res.status}` }));
      // O código do erro (ex.: DeviceNotRegistered) vem em details.error; a mensagem é só texto.
      return body.data.map((t) => (t.status === 'ok' ? { ok: true } : { ok: false, erro: t.details?.error ?? t.message ?? 'erro' }));
    } catch (e) {
      return msgs.map(() => ({ ok: false, erro: e instanceof Error ? e.message : String(e) }));
    }
  },
});

/** Sem credencial de push (antes da Fase 6): registra como não enviado; o aparelho busca o comando. */
export const semPush: EnviadorPush = { enviar: async (msgs) => msgs.map(() => ({ ok: false, erro: 'push não configurado' })) };
