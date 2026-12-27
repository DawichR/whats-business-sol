import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Channel, DownloadedMedia, InboundMessage, MediaKind, SendResult, WebhookAdapter } from './types.ts';

/** Twilio's shared WhatsApp sandbox number. Your console shows the one for your account. */
export const TWILIO_SANDBOX_FROM = 'whatsapp:+14155238886';

export interface TwilioOptions {
  accountSid: string;
  authToken: string;
  /** Sender, e.g. whatsapp:+14155238886 (sandbox) or your approved number. */
  from: string;
  /** Injectable for tests. Defaults to global fetch. */
  fetch?: typeof fetch;
}

/** "whatsapp:+1 809-555" → "1809555" */
export const toDigits = (address: string): string => address.replace(/^whatsapp:/, '').replace(/\D/g, '');
const toAddress = (phone: string): string => `whatsapp:+${toDigits(phone)}`;

/** WhatsApp through Twilio's Messages API (works with the free sandbox). */
export function createTwilioChannel(opts: TwilioOptions): Channel {
  const doFetch = opts.fetch ?? fetch;
  const url = `https://api.twilio.com/2010-04-01/Accounts/${opts.accountSid}/Messages.json`;
  const auth = `Basic ${Buffer.from(`${opts.accountSid}:${opts.authToken}`).toString('base64')}`;

  async function post(params: Record<string, string>): Promise<SendResult> {
    const res = await doFetch(url, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ From: opts.from, ...params }).toString(),
    });
    const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
    if (!res.ok) throw new Error(`Twilio ${res.status}: ${data.message ?? 'request failed'}`);
    return { id: data.sid ?? null };
  }

  return {
    name: 'twilio',
    sendText: (to, body) => post({ To: toAddress(to), Body: body }),
    // For Twilio the "media id" is the media URL received in the webhook.
    sendMedia: (to, _kind: MediaKind, mediaUrl, caption) =>
      post({ To: toAddress(to), MediaUrl: mediaUrl, ...(caption ? { Body: caption } : {}) }),
    async markRead() {
      // Not available through Twilio.
    },
    async downloadMedia(mediaUrl): Promise<DownloadedMedia | null> {
      // Twilio media URLs need the account credentials and redirect to the file.
      const res = await doFetch(mediaUrl, { headers: { Authorization: auth }, redirect: 'follow' });
      if (!res.ok) return null;
      return {
        data: new Uint8Array(await res.arrayBuffer()),
        mimeType: res.headers.get('content-type') ?? 'application/octet-stream',
      };
    },
  };
}

/**
 * X-Twilio-Signature: base64(HMAC-SHA1(authToken, url + each POST param name+value sorted by name)).
 * `url` must be exactly the URL configured in Twilio (scheme, host, path and query).
 */
export function twilioSignature(authToken: string, url: string, params: URLSearchParams): string {
  const keys = [...new Set(params.keys())].sort();
  let data = url;
  for (const k of keys) for (const v of params.getAll(k)) data += k + v;
  return createHmac('sha1', authToken).update(data, 'utf8').digest('base64');
}

export function verifyTwilioSignature(
  authToken: string,
  url: string,
  params: URLSearchParams,
  header: string | undefined,
): boolean {
  if (!header) return false;
  const expected = Buffer.from(twilioSignature(authToken, url, params));
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const KIND_BY_MIME: Array<[RegExp, string]> = [
  [/^image\//, 'image'],
  [/^audio\//, 'audio'],
  [/^video\//, 'video'],
];

/** Converts a Twilio WhatsApp webhook (form fields) into a customer message. */
export function parseTwilioWebhook(params: URLSearchParams, now: () => number = Date.now): InboundMessage[] {
  const id = params.get('MessageSid');
  const from = params.get('From');
  if (!id || !from) return [];
  const numMedia = Number(params.get('NumMedia') ?? 0);
  const mediaUrl = numMedia > 0 ? params.get('MediaUrl0') : null;
  const mime = params.get('MediaContentType0') ?? '';
  const type = mediaUrl ? (KIND_BY_MIME.find(([re]) => re.test(mime))?.[1] ?? 'document') : 'text';
  return [
    {
      id,
      from: toDigits(params.get('WaId') ?? from),
      name: params.get('ProfileName') || null,
      type,
      text: params.get('Body') || params.get('ButtonText') || '',
      hasMedia: Boolean(mediaUrl),
      mediaId: mediaUrl,
      timestamp: now(),
    },
  ];
}

/** Webhook adapter for Twilio. Pass validate:false only if a proxy changes the URL Twilio called. */
export function createTwilioWebhook(authToken: string, opts: { validate?: boolean } = {}): WebhookAdapter {
  const form = (raw: Buffer) => new URLSearchParams(raw.toString('utf8'));
  return {
    name: 'twilio',
    verify(req) {
      if (opts.validate === false) return true;
      const sig = req.headers['x-twilio-signature'];
      return verifyTwilioSignature(authToken, req.url, form(req.rawBody), Array.isArray(sig) ? sig[0] : sig);
    },
    parse: (req) => parseTwilioWebhook(form(req.rawBody)),
    ack: { contentType: 'text/xml', body: '<?xml version="1.0" encoding="UTF-8"?><Response></Response>' },
  };
}
