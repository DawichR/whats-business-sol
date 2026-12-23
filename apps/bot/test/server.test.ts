import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { loadConfig } from '../src/config.ts';
import { createBotServer } from '../src/server.ts';
import { setup } from './helpers.ts';

async function start(appSecret?: string) {
  const ctx = await setup();
  const server = createBotServer({
    bot: ctx.bot,
    repos: ctx.db.repos,
    verifyToken: 'verify-me',
    appSecret,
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
