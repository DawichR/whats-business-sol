import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCache } from '@wbs/cache';
import {
  type Channel,
  createCloudApiChannel,
  createCloudApiWebhook,
  createTwilioChannel,
  createTwilioWebhook,
  type WebhookAdapter,
} from '@wbs/channels';
import { openDatabase } from '@wbs/db';
import { createBot } from './bot.ts';
import { ConfigError, loadConfig } from './config.ts';
import { createBotServer } from './server.ts';

// Load the repo-root .env when present (local development). In the cloud, variables come from the host.
const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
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
if (config.provider === 'twilio') {
  channel = createTwilioChannel({
    accountSid: config.twilio.accountSid,
    authToken: config.twilio.authToken,
    from: config.twilio.from,
  });
  webhook = createTwilioWebhook(config.twilio.authToken, { validate: config.twilio.validateSignature });
} else {
  channel = createCloudApiChannel({
    token: config.whatsapp.token,
    phoneNumberId: config.whatsapp.phoneNumberId,
    graphVersion: config.whatsapp.graphVersion,
  });
  webhook = createCloudApiWebhook(config.whatsapp.appSecret);
}

const bot = createBot({
  channel,
  repos: db.repos,
  cache,
  agentPhone: config.agentPhone,
  instagramUrl: config.instagramUrl,
  facebookUrl: config.facebookUrl,
  sessionResetHours: config.sessionResetHours,
  log,
});

const server = createBotServer({
  bot,
  repos: db.repos,
  webhook,
  verifyToken: config.provider === 'cloud-api' ? config.whatsapp.verifyToken : undefined,
  publicUrl: config.publicUrl,
  info: { db: db.driver.kind, cache: cache.kind, channel: channel.name },
  log,
});

server.listen(config.port, () => {
  log('listening', {
    url: `http://localhost:${config.port}/webhook`,
    db: db.driver.kind,
    cache: cache.kind,
    provider: config.provider,
    signatureCheck:
      config.provider === 'twilio' ? config.twilio.validateSignature : Boolean(config.whatsapp.appSecret),
    agent: config.agentPhone ? 'set' : 'not set',
  });
});

async function shutdown(signal: string) {
  log('shutdown', { signal });
  server.close();
  await server.idle();
  await db.close();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
