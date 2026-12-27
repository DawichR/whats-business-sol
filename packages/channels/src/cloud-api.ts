import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Channel, DownloadedMedia, InboundMessage, MediaKind, SendResult, WebhookAdapter } from './types.ts';

export interface CloudApiOptions {
  /** Access token (temporary from API Setup, or a system-user token). */
  token: string;
  /** Phone number ID from WhatsApp → API Setup. */
  phoneNumberId: string;
  /** Graph API version, e.g. v24.0. */
  graphVersion?: string;
  /** Injectable for tests. Defaults to global fetch. */
  fetch?: typeof fetch;
}

const MEDIA_TYPES = new Set(['image', 'document', 'audio', 'video', 'sticker']);

/** Official WhatsApp Cloud API (Meta). */
export function createCloudApiChannel(opts: CloudApiOptions): Channel {
  const doFetch = opts.fetch ?? fetch;
  const url = `https://graph.facebook.com/${opts.graphVersion ?? 'v24.0'}/${opts.phoneNumberId}/messages`;

  async function post(body: Record<string, unknown>): Promise<SendResult> {
    const res = await doFetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${opts.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...body }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };
    if (!res.ok) {
      throw new Error(`WhatsApp API ${res.status}: ${data.error?.message ?? 'request failed'}`);
    }
    return { id: data.messages?.[0]?.id ?? null };
  }

  return {
    name: 'cloud-api',
    sendText: (to, text) => post({ to, type: 'text', text: { body: text, preview_url: true } }),
    sendMedia: (to, kind: MediaKind, mediaId, caption) =>
      post({ to, type: kind, [kind]: { id: mediaId, ...(caption && kind !== 'audio' ? { caption } : {}) } }),
    async markRead(messageId) {
      await post({ status: 'read', message_id: messageId }).catch(() => undefined);
    },
    async downloadMedia(mediaId): Promise<DownloadedMedia | null> {
      // 1) media id → temporary URL, 2) URL → bytes (both need the token).
      const auth = { Authorization: `Bearer ${opts.token}` };
      const meta = await doFetch(`https://graph.facebook.com/${opts.graphVersion ?? 'v24.0'}/${mediaId}`, {
        headers: auth,
      });
      if (!meta.ok) return null;
      const info = (await meta.json()) as { url?: string; mime_type?: string };
      if (!info.url) return null;
      const file = await doFetch(info.url, { headers: auth });
      if (!file.ok) return null;
      return {
        data: new Uint8Array(await file.arrayBuffer()),
        mimeType: info.mime_type ?? file.headers.get('content-type') ?? 'application/octet-stream',
      };
    },
  };
}

interface CloudMessage {
  id: string;
  from: string;
  timestamp?: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
  [media: string]: unknown;
}

interface CloudPayload {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: {
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: CloudMessage[];
      };
    }>;
  }>;
}

/** Extracts customer messages from a Cloud API webhook payload. Status updates are ignored. */
export function parseCloudWebhook(payload: unknown): InboundMessage[] {
  const out: InboundMessage[] = [];
  const p = payload as CloudPayload;
  for (const entry of p.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      for (const m of value?.messages ?? []) {
        if (!m?.id || !m.from) continue;
        const contact = value?.contacts?.find((c) => c.wa_id === m.from);
        const media = MEDIA_TYPES.has(m.type) ? (m[m.type] as { id?: string; caption?: string } | undefined) : undefined;
        const text =
          m.text?.body ??
          m.interactive?.button_reply?.title ??
          m.interactive?.list_reply?.title ??
          m.button?.text ??
          media?.caption ??
          '';
        out.push({
          id: m.id,
          from: m.from,
          name: contact?.profile?.name ?? null,
          type: m.type,
          text,
          hasMedia: Boolean(media),
          mediaId: media?.id ?? null,
          timestamp: m.timestamp ? Number(m.timestamp) * 1000 : Date.now(),
        });
      }
    }
  }
  return out;
}

/**
 * Checks Meta's X-Hub-Signature-256 header (HMAC-SHA256 of the raw body with the app secret).
 * Use the exact raw bytes received, before any JSON parsing.
 */
export function verifyCloudSignature(rawBody: string | Buffer, header: string | undefined, appSecret: string): boolean {
  if (!header?.startsWith('sha256=')) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  const given = Buffer.from(header.slice('sha256='.length), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Webhook adapter for the Cloud API. Without an app secret, signatures are not checked (local testing only). */
export function createCloudApiWebhook(appSecret?: string): WebhookAdapter {
  return {
    name: 'cloud-api',
    verify(req) {
      if (!appSecret) return true;
      const sig = req.headers['x-hub-signature-256'];
      return verifyCloudSignature(req.rawBody, Array.isArray(sig) ? sig[0] : sig, appSecret);
    },
    parse: (req) => parseCloudWebhook(JSON.parse(req.rawBody.toString('utf8'))),
    ack: { contentType: 'application/json', body: '{"received":true}' },
  };
}
