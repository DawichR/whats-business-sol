import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase } from '@wbs/db';
import { createReminderJob, dueStage } from '../src/reminders.ts';
import { fakeChannel, msg, setup } from './helpers.ts';

const AGENT = '18090000000';
// 2027-01-08 14:00 in Santo Domingo (UTC-4)
const NOON = Date.parse('2027-01-08T18:00:00Z');

async function world(now = NOON) {
  const db = await openDatabase({ url: ':memory:' });
  const channel = fakeChannel();
  const job = createReminderJob({
    repos: db.repos,
    channel,
    days: [30, 7, 1],
    timeZone: 'America/Santo_Domingo',
    businessName: 'Joan Seguros',
    agentPhone: AGENT,
    now: () => now,
  });
  return { db, channel, job };
}

test('dueStage picks the smallest stage that still covers the days left', () => {
  assert.equal(dueStage(30, [30, 7, 1]), 30);
  assert.equal(dueStage(20, [30, 7, 1]), 30);
  assert.equal(dueStage(7, [30, 7, 1]), 7);
  assert.equal(dueStage(5, [30, 7, 1]), 7);
  assert.equal(dueStage(0, [30, 7, 1]), 1);
  assert.equal(dueStage(31, [30, 7, 1]), undefined);
  assert.equal(dueStage(-1, [30, 7, 1]), undefined);
});

test('sends each due reminder once, stores it, and tells the agent', async () => {
  const { db, channel, job } = await world();
  await db.repos.policies.upsert({ policyNumber: 'A7', holderName: 'Ana Pérez', phone: '18291112222', expiresOn: '2027-01-15' });
  await db.repos.policies.upsert({ policyNumber: 'B1', holderName: 'Luis', phone: '18493334444', expiresOn: '2027-01-09' });
  await db.repos.policies.upsert({ policyNumber: 'FAR', holderName: 'Eva', phone: '18095556666', expiresOn: '2027-06-01' });
  await db.repos.policies.upsert({ policyNumber: 'OLD', holderName: 'Sol', phone: '18095557777', expiresOn: '2027-01-01' });

  assert.deepEqual(await job.runOnce(), { sent: 2, failed: 0 });
  const toAna = channel.sent.find((s) => s.to === '18291112222');
  assert.match(toAna?.body ?? '', /Hola, Ana!.*Joan Seguros/s);
  assert.match(toAna?.body ?? '', /A7\* vence en \*7 días\* \(15\/01\/2027\)/);
  assert.match(channel.sent.find((s) => s.to === '18493334444')?.body ?? '', /vence mañana/);
  assert.match(channel.sent.at(-1)?.body ?? '', /Recordatorios de vencimiento enviados \(2\)/);
  assert.equal(channel.sent.at(-1)?.to, AGENT);
  assert.equal((await db.repos.messages.listByPhone('18291112222')).length, 1);

  const before = channel.sent.length;
  assert.deepEqual(await job.runOnce(), { sent: 0, failed: 0 });
  assert.equal(channel.sent.length, before);
});

test('outside sending hours nothing is checked', async () => {
  const { db, channel, job } = await world(Date.parse('2027-01-08T03:00:00Z')); // 23:00 local
  await db.repos.policies.upsert({ policyNumber: 'A7', holderName: 'Ana', phone: '1829', expiresOn: '2027-01-15' });
  assert.deepEqual(await job.runOnce(), { sent: 0, failed: 0, skipped: 'hours' });
  assert.equal(channel.sent.length, 0);
});

test('a failed send is released and retried on the next run', async () => {
  const { db, channel, job } = await world();
  await db.repos.policies.upsert({ policyNumber: 'A7', holderName: 'Ana', phone: '1829', expiresOn: '2027-01-15' });
  const realSend = channel.sendText;
  channel.sendText = async () => {
    throw new Error('offline');
  };
  assert.deepEqual(await job.runOnce(), { sent: 0, failed: 1 });
  channel.sendText = realSend;
  assert.deepEqual(await job.runOnce(), { sent: 1, failed: 0 });
});

test('agent commands: /poliza registers, /polizas lists, /borrar removes', async () => {
  const { bot, db, channel } = await setup({ now: () => NOON, reminderDays: [30, 7, 1] });
  await bot.handle(msg(AGENT, '/poliza 18291112222 AUTO-9 15/01/2027 Ana Pérez'));
  assert.match(channel.sent.at(-1)?.body ?? '', /Póliza AUTO-9 de Ana Pérez \(\+18291112222\) vence el 15\/01\/2027\. Recordatorios: 30, 7, 1/);
  assert.equal((await db.repos.policies.get('AUTO-9'))?.expiresOn, '2027-01-15');

  await bot.handle(msg(AGENT, '/poliza 18291112222 AUTO-9 mañana'));
  assert.match(channel.sent.at(-1)?.body ?? '', /Fecha no válida/);

  await bot.handle(msg(AGENT, '/polizas'));
  assert.match(channel.sent.at(-1)?.body ?? '', /15\/01\/2027 — AUTO-9 \(Ana Pérez\)/);

  await bot.handle(msg(AGENT, '/borrar AUTO-9'));
  assert.match(channel.sent.at(-1)?.body ?? '', /eliminada/);
  await bot.handle(msg(AGENT, '/polizas'));
  assert.match(channel.sent.at(-1)?.body ?? '', /No hay pólizas/);
});
