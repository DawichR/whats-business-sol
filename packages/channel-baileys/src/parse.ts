import type { InboundMessage } from '@wbs/channels';

/** The parts of a Baileys WAMessage this adapter reads. Kept structural so tests need no socket. */
export interface WaKey {
  id?: string | null;
  remoteJid?: string | null;
  /** Phone-number JID when remoteJid is a LID (Baileys 7). */
  remoteJidAlt?: string | null;
  senderPn?: string | null;
  fromMe?: boolean | null;
}

export interface WaMessage {
  key: WaKey;
  message?: Record<string, unknown> | null;
  pushName?: string | null;
  messageTimestamp?: number | { toString(): string } | null;
}

export interface ParsedMessage {
  message: InboundMessage;
  /** JID to answer to (keeps LID addressing working). */
  jid: string;
}

const MEDIA: Record<string, string> = {
  imageMessage: 'image',
  videoMessage: 'video',
  audioMessage: 'audio',
  documentMessage: 'document',
  stickerMessage: 'sticker',
};

const WRAPPERS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
  'editedMessage',
];

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | undefined => (v && typeof v === 'object' ? (v as Obj) : undefined);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Removes ephemeral / view-once / caption wrappers. */
export function unwrap(content: Obj | null | undefined): Obj | undefined {
  let c = content ?? undefined;
  for (let i = 0; i < 4 && c; i++) {
    const w = WRAPPERS.map((k) => obj(obj(c?.[k])?.message)).find(Boolean);
    if (!w) break;
    c = w;
  }
  return c;
}

const isPhoneJid = (j: string | null | undefined) => Boolean(j?.endsWith('@s.whatsapp.net'));

/** Digits before "@" and before any ":device" suffix. */
export const jidToDigits = (jid: string) => jid.split('@')[0]?.split(':')[0]?.replace(/\D/g, '') ?? '';

/** Turns one Baileys message into the bot's InboundMessage. Returns null for anything the bot must ignore. */
export function parseBaileysMessage(m: WaMessage): ParsedMessage | null {
  const key = m.key;
  const remote = key.remoteJid ?? '';
  if (!key.id || key.fromMe || !remote) return null;
  if (!isPhoneJid(remote) && !remote.endsWith('@lid')) return null; // groups, status, channels
  const c = unwrap(m.message);
  const onlyKeys = c?.senderKeyDistributionMessage && Object.keys(c).length === 1;
  if (!c || c.protocolMessage || c.reactionMessage || onlyKeys) return null;

  const phoneJid = [key.remoteJidAlt, key.senderPn, remote].find(isPhoneJid) ?? remote;
  let type = 'unknown';
  let text = '';
  let hasMedia = false;

  if (typeof c.conversation === 'string') {
    type = 'text';
    text = c.conversation;
  } else if (obj(c.extendedTextMessage)) {
    type = 'text';
    text = str(obj(c.extendedTextMessage)?.text);
  } else {
    const mediaKey = Object.keys(MEDIA).find((k) => obj(c[k]));
    if (mediaKey) {
      const media = obj(c[mediaKey]);
      type = MEDIA[mediaKey] ?? 'unknown';
      text = str(media?.caption) || (type === 'document' ? str(media?.fileName) : '');
      hasMedia = type !== 'sticker';
    } else if (obj(c.locationMessage)) {
      type = 'location';
    } else if (obj(c.contactMessage) || obj(c.contactsArrayMessage)) {
      type = 'contacts';
    } else if (obj(c.buttonsResponseMessage)) {
      type = 'interactive';
      text = str(obj(c.buttonsResponseMessage)?.selectedDisplayText);
    } else if (obj(c.listResponseMessage)) {
      type = 'interactive';
      text = str(obj(c.listResponseMessage)?.title);
    } else if (obj(c.templateButtonReplyMessage)) {
      type = 'interactive';
      text = str(obj(c.templateButtonReplyMessage)?.selectedDisplayText);
    }
  }

  const ts = Number(m.messageTimestamp?.toString() ?? 0);
  return {
    jid: remote,
    message: {
      id: key.id,
      from: jidToDigits(phoneJid),
      name: m.pushName?.trim() || null,
      type,
      text,
      hasMedia,
      mediaId: hasMedia ? key.id : null,
      timestamp: ts > 0 ? ts * 1000 : Date.now(),
    },
  };
}
