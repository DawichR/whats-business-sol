/** Calls the bot's back-office API (/api/*). The WhatsApp session lives in the bot process. */

export const botConfigured = () => Boolean(process.env.BOT_URL && process.env.BOT_API_TOKEN);

export async function botApi<T>(path: string, init: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<T> {
  const base = process.env.BOT_URL?.replace(/\/$/, '');
  const token = process.env.BOT_API_TOKEN;
  if (!base || !token) throw new Error('Configure BOT_URL y BOT_API_TOKEN para conectar el panel con el bot.');
  const res = await fetch(`${base}${path}`, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    cache: 'no-store',
    // A sleeping free instance can take ~1 min to wake up.
    signal: AbortSignal.timeout(70_000),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `El bot respondió ${res.status}`);
  return data;
}

export interface WhatsAppStatus {
  connected?: boolean;
  number?: string | null;
  qrSvg?: string | null;
  pairingCode?: string | null;
  loggedOut?: boolean;
}

export interface BotStatus {
  channel?: string;
  db?: string;
  whatsapp: WhatsAppStatus | null;
}
