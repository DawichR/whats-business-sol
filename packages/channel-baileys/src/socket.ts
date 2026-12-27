import type { Channel, DownloadedMedia, InboundMessage, MediaKind, SendResult } from '@wbs/channels';
import { type AuthStore, useStoreAuthState } from './auth-store.ts';
import { jidToDigits, parseBaileysMessage, type WaKey, type WaMessage } from './parse.ts';
import { qrSvg } from './qr.ts';

/**
 * Minimal view of the Baileys API used here. Baileys is loaded with a dynamic import so the
 * rest of the repo type-checks and tests without it, and its types never leak into the bot.
 */
interface Socket {
  ev: { on(event: string, listener: (arg: never) => void): void };
  user?: { id?: string } | null;
  sendMessage(jid: string, content: Record<string, unknown>): Promise<{ key?: WaKey } | undefined>;
  updateMediaMessage?: (msg: unknown) => Promise<unknown>;
  readMessages(keys: WaKey[]): Promise<void>;
  requestPairingCode(phone: string): Promise<string>;
  end(error?: Error): void;
}
interface AuthState {
  state: { creds: { registered?: boolean }; keys?: unknown };
  saveCreds(): Promise<void>;
}
export interface BaileysModule {
  default?: unknown;
  makeWASocket?: unknown;
  useMultiFileAuthState(dir: string): Promise<AuthState>;
  fetchLatestBaileysVersion?: () => Promise<{ version: number[] }>;
  DisconnectReason?: { loggedOut?: number };
  BufferJSON: { replacer(k: string, v: unknown): unknown; reviver(k: string, v: unknown): unknown };
  initAuthCreds(): { registered?: boolean };
  proto: { Message: { AppStateSyncKeyData: { fromObject(v: unknown): unknown } } };
  makeCacheableSignalKeyStore?: (store: unknown, logger?: unknown) => unknown;
  downloadMediaMessage?: (
    msg: unknown,
    type: 'buffer',
    options: Record<string, unknown>,
    ctx?: Record<string, unknown>,
  ) => Promise<Uint8Array>;
}
interface ConnectionUpdate {
  connection?: 'open' | 'close' | 'connecting';
  qr?: string;
  lastDisconnect?: { error?: { message?: string; output?: { statusCode?: number } } };
}

export interface BaileysOptions {
  /** Folder that keeps the linked-device session (keep it private; it is a login). Used without authStore. */
  authDir: string;
  /** Keeps the session in a database instead of files (survives restarts on hosts without a disk). */
  authStore?: AuthStore | undefined;
  /** Digits only. When set, a pairing code is printed instead of a QR. */
  pairingPhone?: string | undefined;
  onMessage(message: InboundMessage): Promise<void> | void;
  log?: (event: string, data?: Record<string, unknown>) => void;
  /** Where the QR or pairing code is shown. Defaults to the terminal. */
  showLogin?: (login: { qr?: string; pairingCode?: string }) => void;
}

export interface BaileysStatus {
  connected: boolean;
  /** Linked number (digits) once connected. */
  number: string | null;
  /** Current QR as SVG markup while waiting to be linked. */
  qrSvg: string | null;
  pairingCode: string | null;
  /** WhatsApp unlinked this device: link again from the back-office. */
  loggedOut: boolean;
}

export interface BaileysConnection {
  channel: Channel;
  status(): BaileysStatus;
  /** Forgets the session and starts again with a new QR. */
  relink(): Promise<void>;
  close(): void;
}

/** Media keys and message objects kept so media can be forwarded to the agent and messages marked read. */
const KEEP = 500;

const noop = () => undefined;
/** pino-compatible logger that drops everything (Baileys is very chatty). */
const silentLogger: Record<string, unknown> = {
  level: 'silent',
  child: () => silentLogger,
  trace: noop,
  debug: noop,
  info: noop,
  warn: noop,
  error: noop,
  fatal: noop,
};

async function printQr(qr: string) {
  try {
    const mod = (await import('qrcode-terminal' as string)) as {
      default?: { generate(t: string, o: { small: boolean }): void };
    };
    mod.default?.generate(qr, { small: true });
  } catch {
    console.log(qr);
  }
  console.log('WhatsApp → Ajustes → Dispositivos vinculados → Vincular un dispositivo, y escanea este QR.');
}

/** Opens (and keeps open) a WhatsApp Web session, and returns a Channel that sends through it. */
export async function connectBaileys(opts: BaileysOptions): Promise<BaileysConnection> {
  const log = opts.log ?? (() => undefined);
  const baileys = (await import('@whiskeysockets/baileys' as string)) as BaileysModule;
  const nested = (baileys.default as { default?: unknown } | undefined)?.default;
  const makeSocket = [baileys.default, nested, baileys.makeWASocket].find((f) => typeof f === 'function') as
    | ((config: Record<string, unknown>) => Socket)
    | undefined;
  if (!makeSocket) throw new Error('Could not load makeWASocket from @whiskeysockets/baileys');
  const loggedOut = baileys.DisconnectReason?.loggedOut ?? 401;

  const loadAuth = () =>
    opts.authStore ? useStoreAuthState(baileys, opts.authStore) : baileys.useMultiFileAuthState(opts.authDir);
  let auth = await loadAuth();
  const current: BaileysStatus = { connected: false, number: null, qrSvg: null, pairingCode: null, loggedOut: false };
  const recent = new Map<string, WaMessage>();
  const jids = new Map<string, string>();
  const remember = (m: WaMessage) => {
    if (!m.key.id) return;
    recent.set(m.key.id, m);
    if (recent.size > KEEP) recent.delete(recent.keys().next().value as string);
  };
  const jidFor = (phone: string) => jids.get(phone) ?? `${phone.replace(/\D/g, '')}@s.whatsapp.net`;

  let sock: Socket;
  let closed = false;
  let generation = 0;
  let pairingRequested = false;
  let ready: () => void = () => undefined;
  let firstOpen = new Promise<void>((r) => {
    ready = r;
  });

  async function start(): Promise<void> {
    const mine = ++generation;
    let version: number[] | undefined;
    try {
      version = (await baileys.fetchLatestBaileysVersion?.())?.version;
    } catch {
      version = undefined;
    }
    const keys = baileys.makeCacheableSignalKeyStore
      ? baileys.makeCacheableSignalKeyStore(auth.state.keys, silentLogger)
      : auth.state.keys;
    sock = makeSocket?.({
      auth: { ...auth.state, keys },
      logger: silentLogger,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      // A bot doesn't need old chats: skipping history keeps memory and the session store small.
      shouldSyncHistoryMessage: () => false,
      ...(version ? { version } : {}),
      getMessage: async (key: WaKey) => (key.id ? recent.get(key.id)?.message : undefined),
    }) as Socket;
    const stale = () => closed || mine !== generation;

    sock.ev.on('creds.update', (() => void auth.saveCreds()) as (arg: never) => void);

    sock.ev.on('connection.update', (async (u: ConnectionUpdate) => {
      if (stale()) return;
      if (u.qr && !auth.state.creds.registered) {
        if (opts.pairingPhone && !pairingRequested) {
          pairingRequested = true;
          try {
            const code = await sock.requestPairingCode(opts.pairingPhone);
            current.pairingCode = code;
            if (opts.showLogin) opts.showLogin({ pairingCode: code });
            else
              console.log(
                `Código de vinculación: ${code}\nWhatsApp → Dispositivos vinculados → Vincular con número de teléfono, y escríbelo.`,
              );
          } catch (err) {
            log('baileys_pairing_failed', { error: (err as Error).message });
          }
        } else if (!opts.pairingPhone) {
          current.qrSvg = qrSvg(u.qr);
          if (opts.showLogin) opts.showLogin({ qr: u.qr });
          else await printQr(u.qr);
        }
      }
      if (u.connection === 'open') {
        current.connected = true;
        current.loggedOut = false;
        current.qrSvg = null;
        current.pairingCode = null;
        current.number = sock.user?.id ? jidToDigits(sock.user.id) : null;
        log('baileys_connected', { as: current.number });
        ready();
      }
      if (u.connection === 'close') {
        current.connected = false;
        const code = u.lastDisconnect?.error?.output?.statusCode;
        if (code === loggedOut) {
          current.loggedOut = true;
          log('baileys_logged_out', { hint: 'Link again from the back-office (WhatsApp page) or delete the session.' });
          return;
        }
        const reason = u.lastDisconnect?.error?.message ?? null;
        log('baileys_reconnecting', { code: code ?? null, reason });
        setTimeout(() => void start(), code === 515 ? 0 : 2000);
      }
    }) as (arg: never) => void);

    sock.ev.on('messages.upsert', (async (u: { type?: string; messages?: WaMessage[] }) => {
      if (stale() || u.type !== 'notify') return;
      for (const m of u.messages ?? []) {
        const parsed = parseBaileysMessage(m);
        if (!parsed) continue;
        remember(m);
        jids.set(parsed.message.from, parsed.jid);
        try {
          await opts.onMessage(parsed.message);
        } catch (err) {
          log('handle_failed', { id: parsed.message.id, error: (err as Error).message });
        }
      }
    }) as (arg: never) => void);
  }

  await start();

  const result = (r: { key?: WaKey } | undefined): SendResult => ({ id: r?.key?.id ?? null });
  const channel: Channel = {
    name: 'baileys',
    async sendText(to, body) {
      await firstOpen;
      return result(await sock.sendMessage(jidFor(to), { text: body }));
    },
    async sendMedia(to, _kind: MediaKind, mediaId, caption) {
      await firstOpen;
      const original = recent.get(mediaId);
      if (!original) {
        return result(await sock.sendMessage(jidFor(to), { text: caption ?? '(archivo no disponible)' }));
      }
      const r = await sock.sendMessage(jidFor(to), { forward: original });
      if (caption) await sock.sendMessage(jidFor(to), { text: caption });
      return result(r);
    },
    async markRead(messageId) {
      const m = recent.get(messageId);
      if (m) await sock.readMessages([m.key]).catch(() => undefined);
    },
    async downloadMedia(mediaId): Promise<DownloadedMedia | null> {
      const m = recent.get(mediaId);
      if (!m || !baileys.downloadMediaMessage) return null;
      const data = await baileys.downloadMediaMessage(
        m,
        'buffer',
        {},
        { logger: silentLogger, reuploadRequest: sock.updateMediaMessage },
      );
      const info = mediaInfo(m);
      return { data, mimeType: info.mimeType, fileName: info.fileName };
    },
  };

  return {
    channel,
    status: () => ({ ...current }),
    async relink() {
      // Drop the old socket, forget the session, and start fresh (a new QR appears).
      generation++;
      try {
        sock.end();
      } catch {
        // already closed
      }
      if (opts.authStore) await opts.authStore.clear();
      auth = await loadAuth();
      pairingRequested = false;
      Object.assign(current, { connected: false, number: null, qrSvg: null, pairingCode: null, loggedOut: false });
      firstOpen = new Promise<void>((r) => {
        ready = r;
      });
      await start();
    },
    close() {
      closed = true;
      sock.end();
    },
  };
}

/** Mime type and file name of the media inside a WhatsApp message. */
function mediaInfo(m: WaMessage): { mimeType: string; fileName?: string } {
  let c = m.message as Record<string, unknown> | null | undefined;
  for (const wrap of ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'documentWithCaptionMessage']) {
    const inner = (c?.[wrap] as { message?: Record<string, unknown> } | undefined)?.message;
    if (inner) c = inner;
  }
  for (const k of ['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage']) {
    const media = c?.[k] as { mimetype?: string; fileName?: string } | undefined;
    if (media) {
      return {
        mimeType: media.mimetype?.split(';')[0] ?? 'application/octet-stream',
        ...(media.fileName ? { fileName: media.fileName } : {}),
      };
    }
  }
  return { mimeType: 'application/octet-stream' };
}
