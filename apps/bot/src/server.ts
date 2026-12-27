import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { WebhookAdapter, WebhookRequest } from '@wbs/channels';
import type { Repositories } from '@wbs/db';
import type { Bot } from './bot.ts';

export interface ServerDeps {
  bot: Bot;
  repos: Repositories;
  /** How to read and authenticate the provider's webhook. */
  webhook: WebhookAdapter;
  /** Meta's GET verification token (Cloud API only). */
  verifyToken?: string | undefined;
  /** Public base URL (e.g. https://abc.trycloudflare.com) when a proxy hides it; used for Twilio signatures. */
  publicUrl?: string | undefined;
  /** Shown on /health. */
  info?: Record<string, string>;
  /** Bearer token for the back-office API (/api/*). Without it the API is off. */
  apiToken?: string | undefined;
  /** WhatsApp connection state for the back-office (Baileys: connected, QR…). */
  status?: (() => Record<string, unknown>) | undefined;
  /** Forgets the WhatsApp session and starts a new link (Baileys). */
  relink?: (() => Promise<void>) | undefined;
  log?: (event: string, data?: Record<string, unknown>) => void;
}

const MAX_BODY = 1_000_000;

const sha = (v: string) => createHash('sha256').update(v).digest();
const safeEqual = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('body too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * HTTP endpoints:
 * - GET  /health   → status JSON
 * - GET  /webhook  → Meta verification handshake (Cloud API)
 * - POST /webhook  → incoming messages (answered 200 at once, processed right after)
 * - GET  /api/status, POST /api/send, POST /api/relink → back-office API (Bearer token)
 */
export function createBotServer(deps: ServerDeps): Server & { idle(): Promise<void> } {
  const log = deps.log ?? (() => undefined);
  const pending = new Set<Promise<void>>();

  const channelName = deps.webhook.name;

  async function processWebhook(req: WebhookRequest, started: number): Promise<void> {
    let summary = '';
    let error: string | null = null;
    try {
      const messages = deps.webhook.parse(req);
      summary = `${messages.length} message(s)`;
      for (const m of messages) {
        try {
          const r = await deps.bot.handle(m);
          summary += r.processed ? '' : ' (duplicate)';
        } catch (err) {
          error = (err as Error).message;
          log('handle_failed', { id: m.id, error });
        }
      }
    } catch (err) {
      error = `invalid payload: ${(err as Error).message}`;
    }
    await deps.repos.webhookLogs
      .add({
        channel: channelName,
        statusCode: error ? 500 : 200,
        durationMs: Date.now() - started,
        summary: summary || null,
        error,
      })
      .catch((err: Error) => log('webhook_log_failed', { error: err.message }));
  }

  async function handleApi(
    req: IncomingMessage,
    path: string,
    json: (status: number, body: unknown) => void,
  ): Promise<void> {
    const token = deps.apiToken;
    const given = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '');
    if (!token) return json(404, { error: 'api disabled' });
    if (!safeEqual(given, token)) return json(401, { error: 'unauthorized' });

    if (req.method === 'GET' && path === '/api/status') {
      return json(200, { ok: true, ...deps.info, whatsapp: deps.status?.() ?? null });
    }
    if (req.method === 'POST' && path === '/api/send') {
      let body: { to?: unknown; text?: unknown };
      try {
        body = JSON.parse((await readBody(req)).toString('utf8')) as typeof body;
      } catch {
        return json(400, { error: 'invalid JSON' });
      }
      const to = String(body.to ?? '').replace(/\D/g, '');
      const text = String(body.text ?? '').trim();
      if (to.length < 8 || !text) return json(400, { error: 'to and text are required' });
      if (text.length > 4000) return json(400, { error: 'text too long' });
      try {
        const id = await deps.bot.reply(to, text);
        log('api_sent', { to });
        return json(200, { ok: true, id });
      } catch (err) {
        log('api_send_failed', { to, error: (err as Error).message });
        return json(502, { error: (err as Error).message });
      }
    }
    if (req.method === 'POST' && path === '/api/relink') {
      if (!deps.relink) return json(400, { error: 'this channel has no link to reset' });
      await deps.relink();
      log('api_relink');
      return json(200, { ok: true });
    }
    return json(404, { error: 'not found' });
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };

    if (req.method === 'GET' && url.pathname === '/health') {
      return json(200, { ok: true, ...deps.info });
    }

    if (url.pathname.startsWith('/api/')) return handleApi(req, url.pathname, json);
    if (url.pathname !== '/webhook') return json(404, { error: 'not found' });

    if (req.method === 'GET') {
      const ok =
        Boolean(deps.verifyToken) &&
        url.searchParams.get('hub.mode') === 'subscribe' &&
        url.searchParams.get('hub.verify_token') === deps.verifyToken;
      log(ok ? 'webhook_verified' : 'webhook_verify_rejected');
      res.writeHead(ok ? 200 : 403, { 'Content-Type': 'text/plain' });
      return res.end(ok ? (url.searchParams.get('hub.challenge') ?? '') : 'forbidden');
    }

    if (req.method === 'POST') {
      const started = Date.now();
      let raw: Buffer;
      try {
        raw = await readBody(req);
      } catch {
        return json(413, { error: 'body too large' });
      }
      const proto = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0];
      const base = deps.publicUrl?.replace(/\/$/, '') ?? `${proto}://${req.headers.host ?? 'localhost'}`;
      const hook: WebhookRequest = { rawBody: raw, headers: req.headers, url: `${base}${req.url ?? '/webhook'}` };
      if (!deps.webhook.verify(hook)) {
        log('bad_signature', { channel: channelName });
        await deps.repos.webhookLogs
          .add({ channel: channelName, statusCode: 401, durationMs: 0, summary: null, error: 'bad signature' })
          .catch(() => undefined);
        return json(401, { error: 'bad signature' });
      }
      // Answer at once: providers retry when the answer is slow.
      res.writeHead(200, { 'Content-Type': deps.webhook.ack.contentType });
      res.end(deps.webhook.ack.body);
      const job = processWebhook(hook, started).finally(() => pending.delete(job));
      pending.add(job);
      return;
    }

    json(405, { error: 'method not allowed' });
  });

  return Object.assign(server, {
    /** Resolves when all accepted webhooks have been processed (tests, graceful shutdown). */
    async idle() {
      while (pending.size) await Promise.all([...pending]);
    },
  });
}
