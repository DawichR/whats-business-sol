import { existsSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCache } from '@wbs/cache';
import {
  type Channel,
  createCloudApiChannel,
  createCloudApiWebhook,
  createTwilioChannel,
  createTwilioWebhook,
  type InboundMessage,
  type WebhookAdapter,
} from '@wbs/channels';
import { openDatabase } from '@wbs/db';
import { createBot } from './bot.ts';
import { ConfigError, loadConfig } from './config.ts';
import { createReminderJob } from './reminders.ts';
import { createRoutingChannel } from './simulator.ts';
import { createBotServer } from './server.ts';

// Load the repo-root .env when present (local development). In the cloud, variables come from the host.
const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const envFile = resolve(repoRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const log = (event: string, data: Record<string, unknown> = {}) =>
  console.log(JSON.stringify({ t: new Date().toISOString(), event, ...data }));

let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig();
} catch (err) {
  if (err instanceof ConfigError) {
    console.error(`${err.message}\n\nCopy .env.example to .env and fill it in. See docs/lang/en/bot.md.`);
    process.exit(1);
  }
  throw err;
}

let db: Awaited<ReturnType<typeof openDatabase>>;
try {
  db = await openDatabase({ url: config.database.url, authToken: config.database.authToken });
} catch (err) {
  const e = err as Error & { cause?: { code?: string } };
  const code = e.cause?.code ?? '';
  const hint = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code)
    ? 'A proxy, VPN or antivirus is inspecting HTTPS. Run with --use-system-ca (already in pnpm dev:bot / start:bot) so Node trusts the macOS/Windows certificate store.'
    : 'Check DATABASE_URL and DATABASE_AUTH_TOKEN, or use DATABASE_URL=file:./data/dev.db to work offline.';
  console.error(`Could not open the database (${config.database.url.split('?')[0]}): ${e.message}${code ? ` [${code}]` : ''}\n${hint}`);
  process.exit(1);
}
const cache = createCache({ upstashUrl: config.cache.upstashUrl, upstashToken: config.cache.upstashToken });
let channel: Channel;
let webhook: WebhookAdapter;
// Baileys has no webhook: messages arrive over its socket and are handed to the bot below.
let baileysInbox: (m: InboundMessage) => Promise<void> = async () => undefined;
let botReady: () => void = () => undefined;
const botStarted = new Promise<void>((r) => {
  botReady = r;
});
let closeBaileys: (() => void) | undefined;
let whatsappStatus: (() => Record<string, unknown>) | undefined;
let relinkWhatsapp: (() => Promise<void>) | undefined;
if (config.provider === 'twilio') {
  channel = createTwilioChannel({
    accountSid: config.twilio.accountSid,
    authToken: config.twilio.authToken,
    from: config.twilio.from,
  });
  webhook = createTwilioWebhook(config.twilio.authToken, { validate: config.twilio.validateSignature });
} else if (config.provider === 'baileys') {
  const { connectBaileys } = await import('@wbs/channel-baileys');
  const dir = config.baileys.authDir;
  const authDir = isAbsolute(dir) ? dir : resolve(repoRoot, dir);
  const conn = await connectBaileys({
    authDir,
    authStore: config.baileys.authStore === 'db' ? db.repos.waAuth : undefined,
    pairingPhone: config.baileys.pairingPhone,
    onMessage: async (m) => {
      await botStarted;
      await baileysInbox(m);
    },
    log,
  });
  channel = conn.channel;
  closeBaileys = conn.close;
  whatsappStatus = () => ({ ...conn.status() });
  relinkWhatsapp = conn.relink;
  webhook = noWebhook('baileys');
} else {
  channel = createCloudApiChannel({
    token: config.whatsapp.token,
    phoneNumberId: config.whatsapp.phoneNumberId,
    graphVersion: config.whatsapp.graphVersion,
  });
  webhook = createCloudApiWebhook(config.whatsapp.appSecret);
}

/** Webhook adapter for socket-based channels: every POST /webhook is rejected. */
function noWebhook(name: string): WebhookAdapter {
  return { name, verify: () => false, parse: () => [], ack: { contentType: 'text/plain', body: '' } };
}

// Simulated customers (web simulator, phones starting with 999) never reach WhatsApp.
const routed = createRoutingChannel(channel);

const bot = createBot({
  channel: routed.channel,
  allowedNumbers: config.allowedNumbers,
  repos: db.repos,
  cache,
  agentPhone: config.agentPhone,
  businessName: config.businessName,
  tagline: config.tagline,
  instagramUrl: config.instagramUrl,
  facebookUrl: config.facebookUrl,
  sessionResetHours: config.sessionResetHours,
  timeZone: config.reminders.timeZone,
  reminderDays: config.reminders.days,
  log,
});

const reminders = createReminderJob({
  repos: db.repos,
  channel: routed.channel,
  days: config.reminders.days,
  timeZone: config.reminders.timeZone,
  hours: config.reminders.hours,
  businessName: config.businessName,
  agentPhone: config.agentPhone,
  log,
});
if (config.reminders.enabled) reminders.start();

baileysInbox = async (m) => {
  const started = Date.now();
  let error: string | null = null;
  try {
    await bot.handle(m);
  } catch (err) {
    error = (err as Error).message;
    log('handle_failed', { id: m.id, error });
  }
  await db.repos.webhookLogs
    .add({
      channel: 'baileys',
      statusCode: error ? 500 : 200,
      durationMs: Date.now() - started,
      summary: '1 message(s)',
      error,
    })
    .catch(() => undefined);
};
botReady();

const server = createBotServer({
  bot,
  repos: db.repos,
  webhook,
  verifyToken: config.provider === 'cloud-api' ? config.whatsapp.verifyToken : undefined,
  publicUrl: config.publicUrl,
  info: { db: db.driver.kind, cache: cache.kind, channel: channel.name },
  apiToken: config.apiToken,
  status: whatsappStatus,
  relink: relinkWhatsapp,
  simulator: config.simulatorEnabled ? routed : undefined,
  log,
});

// Free hosts (Render) put a web service to sleep after ~15 min without incoming requests, which
// would also drop the WhatsApp socket. A light self-ping every 10 minutes keeps it awake.
let keepAlive: ReturnType<typeof setInterval> | undefined;
if (config.keepAliveUrl) {
  const target = `${config.keepAliveUrl.replace(/\/$/, '')}/health`;
  keepAlive = setInterval(() => {
    fetch(target, { signal: AbortSignal.timeout(15_000) }).catch((err: Error) =>
      log('keepalive_failed', { error: err.message }),
    );
  }, 10 * 60_000);
  keepAlive.unref();
}

server.listen(config.port, () => {
  log('listening', {
    url: `http://localhost:${config.port}/webhook`,
    db: db.driver.kind,
    cache: cache.kind,
    provider: config.provider,
    signatureCheck:
      config.provider === 'twilio'
        ? config.twilio.validateSignature
        : config.provider === 'cloud-api'
          ? Boolean(config.whatsapp.appSecret)
          : 'n/a',
    agent: config.agentPhone ? 'set' : 'not set',
    api: config.apiToken ? 'on' : 'off',
    simulator: config.simulatorEnabled && config.apiToken ? 'on' : 'off',
    allowList: config.allowedNumbers ? `${config.allowedNumbers.size} number(s)` : 'off',
    keepAlive: config.keepAliveUrl ? 'on' : 'off',
    reminders: config.reminders.enabled
      ? `${config.reminders.days.join(',')} days, ${config.reminders.hours.from}-${config.reminders.hours.until} ${config.reminders.timeZone}`
      : 'off',
  });
});

async function shutdown(signal: string) {
  log('shutdown', { signal });
  reminders.stop();
  if (keepAlive) clearInterval(keepAlive);
  closeBaileys?.();
  server.close();
  await server.idle();
  await db.close();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
