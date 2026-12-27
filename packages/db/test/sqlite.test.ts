import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createRepositories, createSqliteDriver, migrate, openDatabase } from '../src/index.ts';

test('migrations apply once and are idempotent', async () => {
  const driver = createSqliteDriver(':memory:');
  assert.deepEqual(await migrate(driver), [1, 2, 3]);
  assert.deepEqual(await migrate(driver), []);
  const { rows } = await driver.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
  const tables = rows.map((r) => r.name);
  for (const t of ['cases', 'contacts', 'media', 'messages', 'policies', 'policy_reminders', 'schema_migrations', 'wa_auth', 'webhook_logs']) {
    assert.ok(tables.includes(t), `missing table ${t}`);
  }
  await driver.close();
});

test('file: URL creates the folder and persists data', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wbs-db-'));
  try {
    const url = `file:${join(dir, 'nested', 'dev.db')}`;
    const a = await openDatabase({ url });
    await a.repos.contacts.touch('18095551234', 'Ana');
    await a.close();
    const b = await openDatabase({ url });
    assert.equal((await b.repos.contacts.get('18095551234'))?.name, 'Ana');
    await b.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('contacts.touch creates, then keeps name and updates last seen', async () => {
  let t = 1000;
  const driver = createSqliteDriver(':memory:');
  await migrate(driver);
  const repos = createRepositories(driver, () => t);
  const c1 = await repos.contacts.touch('1809', 'Ana');
  t = 2000;
  const c2 = await repos.contacts.touch('1809');
  assert.equal(c1.createdAt, 1000);
  assert.equal(c2.name, 'Ana');
  assert.equal(c2.lastSeenAt, 2000);
  assert.equal(c2.createdAt, 1000);
});

test('messages are stored and listed oldest first', async () => {
  let t = 0;
  const { driver } = await openDatabase({ url: ':memory:' });
  const r = createRepositories(driver, () => ++t);
  await r.contacts.touch('1809');
  await r.messages.add({ phone: '1809', direction: 'in', body: 'hola' });
  await r.messages.add({ phone: '1809', direction: 'out', body: 'menú' });
  await r.messages.add({ phone: '1809', direction: 'in', body: null, kind: 'image', waMessageId: 'wamid.1' });
  const list = await r.messages.listByPhone('1809', 2);
  assert.deepEqual(
    list.map((m) => m.body),
    ['menú', null],
  );
  assert.equal(list[1]?.kind, 'image');
  assert.equal(await r.messages.countSince(3), 2);
});

test('messages require an existing contact', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  await assert.rejects(repos.messages.add({ phone: 'nobody', direction: 'in', body: 'x' }));
});

test('cases: open, change status, count open by reason', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  await repos.contacts.touch('1809');
  const a = await repos.cases.open('1809', 'Renovación');
  const b = await repos.cases.open('1809', 'Reclamo');
  await repos.cases.open('1809', 'Reclamo');
  assert.equal(a.status, 'open');
  assert.equal(await repos.cases.setStatus(b.id, 'closed'), true);
  assert.equal(await repos.cases.setStatus(999, 'closed'), false);
  assert.deepEqual(await repos.cases.countOpenByReason(), { Reclamo: 1, Renovación: 1 });
  assert.equal((await repos.cases.list({ status: 'closed' })).length, 1);
  await assert.rejects(repos.cases.setStatus(a.id, 'bogus' as never));
});

test('webhook logs: list recent and count errors', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  await repos.webhookLogs.add({
    receivedAt: 10,
    channel: 'cloud-api',
    statusCode: 200,
    durationMs: 5,
    summary: 'ok',
    error: null,
  });
  await repos.webhookLogs.add({
    receivedAt: 20,
    channel: 'cloud-api',
    statusCode: 500,
    durationMs: 9,
    summary: null,
    error: 'boom',
  });
  const recent = await repos.webhookLogs.listRecent();
  assert.equal(recent[0]?.error, 'boom');
  assert.equal(await repos.webhookLogs.countErrorsSince(0), 1);
  assert.equal(await repos.webhookLogs.countErrorsSince(21), 0);
});

test('policies: upsert and find by expiry dates', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  await repos.policies.upsert({ policyNumber: 'P1', holderName: 'Ana', phone: '1809', expiresOn: '2027-01-07' });
  await repos.policies.upsert({ policyNumber: 'P2', holderName: 'Luis', phone: '1829', expiresOn: '2027-02-01' });
  await repos.policies.upsert({ policyNumber: 'P1', holderName: 'Ana M.', phone: '1809', expiresOn: '2027-01-07' });
  const due = await repos.policies.expiringOn(['2027-01-07', '2026-12-31']);
  assert.deepEqual(
    due.map((p) => p.holderName),
    ['Ana M.'],
  );
  assert.deepEqual(await repos.policies.expiringOn([]), []);
});

test('contacts: conversations with the latest message, newest first', async () => {
  let t = 1000;
  const db = await openDatabase({ url: ':memory:' });
  const repos = createRepositories(db.driver, () => t++);
  await repos.contacts.touch('1809', 'Ana');
  await repos.messages.add({ phone: '1809', direction: 'in', body: 'hola' });
  await repos.contacts.touch('1829', 'Luis');
  await repos.messages.add({ phone: '1829', direction: 'in', body: '1' });
  await repos.messages.add({ phone: '1809', direction: 'out', body: 'menú' });
  await repos.contacts.touch('1849', null);
  const list = await repos.contacts.listConversations();
  assert.deepEqual(
    list.map((c) => [c.phone, c.lastBody, c.lastDirection]),
    [
      ['1849', null, null],
      ['1809', 'menú', 'out'],
      ['1829', '1', 'in'],
    ],
  );
  assert.equal(await repos.contacts.count(), 3);
});

test('policies: get, upcoming and remove', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  await repos.policies.upsert({ policyNumber: 'P1', holderName: 'Ana', phone: '1809', expiresOn: '2026-12-01' });
  await repos.policies.upsert({ policyNumber: 'P2', holderName: 'Luis', phone: '1829', expiresOn: '2027-02-01' });
  await repos.policies.upsert({ policyNumber: 'P3', holderName: 'Eva', phone: '1849', expiresOn: '2027-01-15' });
  assert.equal((await repos.policies.get('P2'))?.holderName, 'Luis');
  assert.equal(await repos.policies.get('NOPE'), undefined);
  assert.deepEqual(
    (await repos.policies.upcoming('2026-12-27')).map((p) => p.policyNumber),
    ['P3', 'P2'],
  );
  assert.deepEqual(
    (await repos.policies.expiringBetween('2026-12-01', '2027-01-15')).map((p) => p.policyNumber),
    ['P1', 'P3'],
  );
  assert.equal(await repos.policies.remove('P2'), true);
  assert.equal(await repos.policies.remove('P2'), false);
});

test('reminders: claim once, release to retry', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  assert.equal(await repos.reminders.claim('P1', '2027-01-15', 7), true);
  assert.equal(await repos.reminders.claim('P1', '2027-01-15', 7), false);
  assert.equal(await repos.reminders.claim('P1', '2027-01-15', 1), true);
  await repos.reminders.release('P1', '2027-01-15', 7);
  assert.equal(await repos.reminders.claim('P1', '2027-01-15', 7), true);
  assert.equal(await repos.reminders.countSince(0), 2);
});

test('media: save once, read back bytes', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  const data = new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x10]);
  await repos.media.save({ messageId: 'M1', phone: '1809', mimeType: 'image/jpeg', data });
  await repos.media.save({ messageId: 'M1', phone: '1809', mimeType: 'image/png', data: new Uint8Array([1]) });
  const m = await repos.media.get('M1');
  assert.equal(m?.mimeType, 'image/jpeg');
  assert.equal(m?.size, 5);
  assert.deepEqual([...(m?.data ?? [])], [...data]);
  assert.deepEqual(await repos.media.idsForPhone('1809'), ['M1']);
  assert.equal(await repos.media.get('nope'), undefined);
});

test('waAuth: write, overwrite, delete, clear', async () => {
  const { repos } = await openDatabase({ url: ':memory:' });
  await repos.waAuth.write('creds', '{"a":1}');
  await repos.waAuth.write('creds', '{"a":2}');
  await repos.waAuth.write('pre-key-1', 'x');
  assert.equal(await repos.waAuth.read('creds'), '{"a":2}');
  await repos.waAuth.write('pre-key-1', null);
  assert.equal(await repos.waAuth.read('pre-key-1'), undefined);
  await repos.waAuth.clear();
  assert.equal(await repos.waAuth.read('creds'), undefined);
});

test('batch rolls back on error', async () => {
  const driver = createSqliteDriver(':memory:');
  await driver.execute('CREATE TABLE t (a INTEGER NOT NULL)');
  await assert.rejects(driver.batch([{ sql: 'INSERT INTO t VALUES (1)' }, { sql: 'INSERT INTO t VALUES (NULL)' }]));
  const { rows } = await driver.execute('SELECT COUNT(*) AS n FROM t');
  assert.equal(rows[0]?.n, 0);
});

test('unsupported URL and Turso without token are rejected', async () => {
  await assert.rejects(openDatabase({ url: 'postgres://x' }), /Unsupported database URL/);
  await assert.rejects(openDatabase({ url: 'libsql://x.turso.io' }), /authToken/);
});
