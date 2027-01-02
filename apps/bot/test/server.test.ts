import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { createCloudApiWebhook, createTwilioWebhook, twilioSignature, type WebhookAdapter } from '@wbs/channels';
import { loadConfig } from '../src/config.ts';
import { createBotServer } from '../src/server.ts';
import { createRoutingChannel } from '../src/simulator.ts';
import { fakeChannel, msg, setup } from './helpers.ts';

async function start(appSecret?: string, webhook: WebhookAdapter = createCloudApiWebhook(appSecret)) {
  const ctx = await setup();
  const server = createBotServer({
    bot: ctx.bot,
    repos: ctx.db.repos,
    webhook,
    verifyToken: webhook.name === 'cloud-api' ? 'verify-me' : undefined,
    info: { db: 'sqlite' },
  });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { ...ctx, server, base, stop: () => new Promise((r) => server.close(r)) };
}

const webhookBody = JSON.stringify({
  object: 'whatsapp_business_account',
  entry: [
    {
      changes: [
        {
          field: 'messages',
          value: {
            contacts: [{ wa_id: '18291112222', profile: { name: 'Ana' } }],
            messages: [{ id: 'wamid.S1', from: '18291112222', type: 'text', text: { body: 'hola' } }],
          },
        },
      ],
    },
  ],
});

test('GET /health and unknown routes', async () => {
  const s = await start();
  try {
    assert.deepEqual(await (await fetch(`${s.base}/health`)).json(), { ok: true, db: 'sqlite' });
    assert.equal((await fetch(`${s.base}/nope`)).status, 404);
  } finally {
    await s.stop();
  }
});

test('GET /webhook verification echoes the challenge only with the right token', async () => {
  const s = await start();
  try {
    const ok = await fetch(`${s.base}/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=123`);
    assert.equal(ok.status, 200);
    assert.equal(await ok.text(), '123');
    const bad = await fetch(`${s.base}/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123`);
    assert.equal(bad.status, 403);
  } finally {
    await s.stop();
  }
});

test('POST /webhook answers 200, replies with the menu and writes a webhook log', async () => {
  const s = await start();
  try {
    const res = await fetch(`${s.base}/webhook`, { method: 'POST', body: webhookBody });
    assert.equal(res.status, 200);
    await s.server.idle();
    assert.match(s.channel.sent[0]?.body ?? '', /atendemos 24\/7/);
    const logs = await s.db.repos.webhookLogs.listRecent();
    assert.equal(logs[0]?.statusCode, 200);
    assert.equal(logs[0]?.summary, '1 message(s)');
  } finally {
    await s.stop();
  }
});

test('POST /webhook with an app secret rejects bad signatures and accepts good ones', async () => {
  const s = await start('app-secret');
  try {
    const bad = await fetch(`${s.base}/webhook`, {
      method: 'POST',
      body: webhookBody,
      headers: { 'X-Hub-Signature-256': 'sha256=00' },
    });
    assert.equal(bad.status, 401);
    const sig = `sha256=${createHmac('sha256', 'app-secret').update(webhookBody).digest('hex')}`;
    const good = await fetch(`${s.base}/webhook`, {
      method: 'POST',
      body: webhookBody,
      headers: { 'X-Hub-Signature-256': sig },
    });
    assert.equal(good.status, 200);
    await s.server.idle();
    assert.equal(s.channel.sent.length, 1);
    const logs = await s.db.repos.webhookLogs.listRecent();
    assert.deepEqual(
      logs.map((l) => l.statusCode),
      [200, 401],
    );
  } finally {
    await s.stop();
  }
});

test('invalid JSON is logged as an error and does not crash the server', async () => {
  const s = await start();
  try {
    assert.equal((await fetch(`${s.base}/webhook`, { method: 'POST', body: '{nope' })).status, 200);
    await s.server.idle();
    assert.match((await s.db.repos.webhookLogs.listRecent())[0]?.error ?? '', /invalid payload/);
    assert.equal((await fetch(`${s.base}/health`)).status, 200);
  } finally {
    await s.stop();
  }
});

test('config: reports every missing variable and requires a token for Turso', () => {
  assert.throws(
    () => loadConfig({}),
    /WHATSAPP_TOKEN is required[\s\S]*WHATSAPP_PHONE_NUMBER_ID[\s\S]*WHATSAPP_VERIFY_TOKEN/,
  );
  const base = { WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '1', WHATSAPP_VERIFY_TOKEN: 'v' };
  assert.throws(() => loadConfig({ ...base, DATABASE_URL: 'libsql://x.turso.io' }), /DATABASE_AUTH_TOKEN/);
  assert.throws(() => loadConfig({ ...base, NODE_ENV: 'production' }), /WHATSAPP_APP_SECRET/);
  const c = loadConfig({ ...base, AGENT_PHONE: '+1 (809) 555-1234' });
  assert.equal(c.agentPhone, '18095551234');
  assert.equal(c.database.url, 'file:./data/dev.db');
  assert.equal(c.whatsapp.graphVersion, 'v24.0');
});

test('Twilio: signed form webhook gets TwiML, replies go out, unsigned is rejected', async () => {
  const s = await start(undefined, createTwilioWebhook('twilio-token'));
  try {
    const form = new URLSearchParams({
      MessageSid: 'SM1',
      From: 'whatsapp:+18291112222',
      WaId: '18291112222',
      ProfileName: 'Ana',
      Body: 'hola',
      NumMedia: '0',
    });
    const url = `${s.base}/webhook`;
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    const unsigned = await fetch(url, { method: 'POST', body: form.toString(), headers });
    assert.equal(unsigned.status, 401);

    const res = await fetch(url, {
      method: 'POST',
      body: form.toString(),
      headers: { ...headers, 'X-Twilio-Signature': twilioSignature('twilio-token', url, form) },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'text/xml');
    assert.match(await res.text(), /<Response><\/Response>/);
    await s.server.idle();
    assert.equal(s.channel.sent[0]?.to, '18291112222');
    assert.equal((await s.db.repos.webhookLogs.listRecent())[0]?.channel, 'twilio');
    // Meta's GET handshake is not offered for Twilio
    assert.equal((await fetch(`${url}?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1`)).status, 403);
  } finally {
    await s.stop();
  }
});

test('Twilio: signature uses PUBLIC_URL / X-Forwarded-Proto when behind a tunnel', async () => {
  const ctx = await setup();
  const server = createBotServer({
    bot: ctx.bot,
    repos: ctx.db.repos,
    webhook: createTwilioWebhook('t'),
    publicUrl: 'https://abc.trycloudflare.com',
  });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const form = new URLSearchParams({ MessageSid: 'SM9', From: 'whatsapp:+1809', Body: 'hola' });
    const sig = twilioSignature('t', 'https://abc.trycloudflare.com/webhook', form);
    const res = await fetch(`${base}/webhook`, { method: 'POST', body: form.toString(), headers: { 'X-Twilio-Signature': sig } });
    assert.equal(res.status, 200);
    await server.idle();
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('config: twilio provider needs only Twilio credentials and defaults to the sandbox sender', () => {
  assert.throws(() => loadConfig({ WHATSAPP_PROVIDER: 'twilio' }), /TWILIO_ACCOUNT_SID is required[\s\S]*TWILIO_AUTH_TOKEN/);
  assert.throws(() => loadConfig({ WHATSAPP_PROVIDER: 'telegram' }), /must be one of cloud-api, twilio, baileys/);
  const c = loadConfig({ WHATSAPP_PROVIDER: 'twilio', TWILIO_ACCOUNT_SID: 'AC1', TWILIO_AUTH_TOKEN: 't' });
  assert.equal(c.provider, 'twilio');
  assert.equal(c.twilio.from, 'whatsapp:+14155238886');
  assert.equal(c.twilio.validateSignature, true);
});

test('config: baileys needs no credentials; pairing phone is digits only', () => {
  const c = loadConfig({ WHATSAPP_PROVIDER: 'baileys', BAILEYS_PAIRING_PHONE: '+1 (829) 970-3724' });
  assert.equal(c.provider, 'baileys');
  assert.equal(c.baileys.authDir, 'data/baileys-auth');
  assert.equal(c.baileys.pairingPhone, '18299703724');
});

test('config: reminder defaults and validation', () => {
  const base = { WHATSAPP_PROVIDER: 'baileys' };
  const c = loadConfig(base);
  assert.deepEqual(c.reminders, {
    enabled: true,
    days: [30, 7, 1],
    timeZone: 'America/Santo_Domingo',
    hours: { from: 9, until: 19 },
  });
  const custom = loadConfig({ ...base, REMINDER_DAYS: '15,3', REMINDER_HOURS: '8-20', REMINDERS_ENABLED: 'false' });
  assert.deepEqual(custom.reminders.days, [15, 3]);
  assert.deepEqual(custom.reminders.hours, { from: 8, until: 20 });
  assert.equal(custom.reminders.enabled, false);
  assert.throws(() => loadConfig({ ...base, REMINDER_HOURS: '20-8' }), /REMINDER_HOURS/);
  assert.throws(() => loadConfig({ ...base, REMINDER_TIMEZONE: 'Mars/Base' }), /REMINDER_TIMEZONE/);
});

test('back-office API: off without token, needs the bearer, sends and reports status', async () => {
  const off = await start();
  assert.equal((await fetch(`${off.base}/api/status`)).status, 404);
  await off.stop();

  const ctx = await setup();
  let relinked = false;
  const server = createBotServer({
    bot: ctx.bot,
    repos: ctx.db.repos,
    webhook: createCloudApiWebhook(),
    apiToken: 'secret-token',
    status: () => ({ connected: true, number: '18299703724' }),
    relink: async () => {
      relinked = true;
    },
  });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const auth = { Authorization: 'Bearer secret-token', 'Content-Type': 'application/json' };

  assert.equal((await fetch(`${base}/api/status`, { headers: { Authorization: 'Bearer nope' } })).status, 401);
  const status = (await (await fetch(`${base}/api/status`, { headers: auth })).json()) as {
    whatsapp: { connected: boolean };
  };
  assert.equal(status.whatsapp.connected, true);

  const bad = await fetch(`${base}/api/send`, { method: 'POST', headers: auth, body: '{"to":"1"}' });
  assert.equal(bad.status, 400);
  const sent = await fetch(`${base}/api/send`, {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ to: '+1 829 111 2222', text: 'Hola Ana, su cotización está lista.' }),
  });
  assert.equal(sent.status, 200);
  assert.deepEqual(ctx.channel.sent.at(-1), { to: '18291112222', body: 'Hola Ana, su cotización está lista.' });
  assert.equal((await ctx.db.repos.messages.listByPhone('18291112222')).at(-1)?.direction, 'out');

  assert.equal((await fetch(`${base}/api/relink`, { method: 'POST', headers: auth })).status, 200);
  assert.equal(relinked, true);
  await new Promise((r) => server.close(r));
});

test('config: API token, keep-alive from Render, session store', () => {
  const c = loadConfig({
    WHATSAPP_PROVIDER: 'baileys',
    BOT_API_TOKEN: 't',
    RENDER_EXTERNAL_URL: 'https://wbs-bot.onrender.com',
  });
  assert.equal(c.apiToken, 't');
  assert.equal(c.keepAliveUrl, 'https://wbs-bot.onrender.com');
  assert.equal(c.publicUrl, 'https://wbs-bot.onrender.com');
  assert.equal(c.baileys.authStore, 'db');
  const local = loadConfig({ WHATSAPP_PROVIDER: 'baileys', BAILEYS_AUTH_STORE: 'files', KEEPALIVE: 'false' });
  assert.equal(local.baileys.authStore, 'files');
  assert.equal(local.keepAliveUrl, undefined);
});

test('simulator: runs the same flow, stores the chat and files, never sends to WhatsApp', async () => {
  const real = fakeChannel();
  const routed = createRoutingChannel(real);
  const ctx = await setup({ channel: routed.channel, agentPhone: '18090000000' });
  const server = createBotServer({
    bot: ctx.bot,
    repos: ctx.db.repos,
    webhook: createCloudApiWebhook(),
    apiToken: 't',
    simulator: routed,
  });
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = (body: unknown) =>
    fetch(`${base}/api/simulate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  const sim = '99912345678';

  assert.equal((await post({ from: '18291112222', text: 'hola' })).status, 400);
  assert.equal((await post({ from: sim, name: 'Demo', text: 'hola' })).status, 200);
  await post({ from: sim, text: '1' });
  await post({ from: sim, text: '1' });
  const photo = await post({
    from: sim,
    text: 'matrícula',
    media: { base64: Buffer.from([1, 2, 3]).toString('base64'), mimeType: 'image/jpeg', fileName: 'placa.jpg' },
  });
  const { id } = (await photo.json()) as { id: string };

  const history = await ctx.db.repos.messages.listByPhone(sim);
  assert.match(history.find((m) => m.direction === 'out')?.body ?? '', /Bienvenido|Gracias por escribirnos/);
  assert.equal((await ctx.db.repos.media.get(id))?.fileName, 'placa.jpg');
  // Nothing went to the simulated number; the agent got a note instead of the (fake) file.
  assert.equal(real.sent.some((s) => s.to === sim), false);
  assert.match(real.sent.filter((s) => s.to === '18090000000').map((s) => s.body).join('\n'), /Nuevo caso/);
  await new Promise((r) => server.close(r));
});

test('allow-list: other numbers are ignored and not stored', async () => {
  const { bot, db, channel } = await setup({ allowedNumbers: new Set(['18291112222']) });
  assert.equal((await bot.handle(msg('18095550000', 'hola'))).processed, false);
  assert.equal((await db.repos.messages.listByPhone('18095550000')).length, 0);
  assert.equal((await bot.handle(msg('18291112222', 'hola'))).processed, true);
  assert.equal(channel.sent.length, 1);
});

test('config: allow-list parsing and simulator switch', () => {
  const c = loadConfig({ WHATSAPP_PROVIDER: 'baileys', ALLOWED_NUMBERS: '+1 (829) 111-2222, 18095550000' });
  assert.deepEqual([...(c.allowedNumbers ?? [])], ['18291112222', '18095550000']);
  assert.equal(c.simulatorEnabled, true);
  assert.equal(loadConfig({ WHATSAPP_PROVIDER: 'baileys' }).allowedNumbers, undefined);
  assert.equal(loadConfig({ WHATSAPP_PROVIDER: 'baileys', SIMULATOR_ENABLED: 'false' }).simulatorEnabled, false);
});
