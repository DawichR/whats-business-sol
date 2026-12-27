import assert from 'node:assert/strict';
import { test } from 'node:test';
import { msg, setup } from './helpers.ts';

const CUSTOMER = '18291112222';
const AGENT = '18090000000';

test('first message: menu reply, contact and both messages stored, marked read', async () => {
  const { bot, db, channel } = await setup();
  const m = msg(CUSTOMER, 'hola');
  const r = await bot.handle(m);
  assert.equal(r.processed, true);
  assert.match(channel.sent[0]?.body ?? '', /atendemos 24\/7/);
  assert.equal(channel.sent[0]?.to, CUSTOMER);
  assert.deepEqual(channel.read, [m.id]);
  assert.equal((await db.repos.contacts.get(CUSTOMER))?.name, 'Ana');
  const history = await db.repos.messages.listByPhone(CUSTOMER);
  assert.deepEqual(
    history.map((h) => h.direction),
    ['in', 'out'],
  );
  assert.equal(history[1]?.waMessageId, 'out.1');
});

test('duplicate message id (Meta retry) is skipped', async () => {
  const { bot, channel } = await setup();
  const m = msg(CUSTOMER, 'hola');
  await bot.handle(m);
  const again = await bot.handle(m);
  assert.equal(again.processed, false);
  assert.equal(channel.sent.length, 1);
});

test('full quote flow opens a case and notifies the agent with the forwarded photo', async () => {
  const { bot, db, channel } = await setup();
  await bot.handle(msg(CUSTOMER, 'hola'));
  await bot.handle(msg(CUSTOMER, '1'));
  await bot.handle(msg(CUSTOMER, '3'));
  const r = await bot.handle(msg(CUSTOMER, 'matrícula', { type: 'image', hasMedia: true, mediaId: 'MEDIA1' }));
  assert.ok(r.caseId);
  const cases = await db.repos.cases.list();
  assert.equal(cases[0]?.reason, 'Cotización Vehículo – Full');
  const toAgent = channel.sent.filter((s) => s.to === AGENT);
  assert.match(toAgent[0]?.body ?? '', /Nuevo caso #\d+: \*Cotización Vehículo – Full\*/);
  assert.match(toAgent[0]?.body ?? '', /\[image\] matrícula/);
  assert.deepEqual(toAgent[1]?.media, { kind: 'image', id: 'MEDIA1', caption: `De Ana (+${CUSTOMER})` });
  assert.match(channel.sent.filter((s) => s.to === CUSTOMER).at(-1)?.body ?? '', /Gracias por los datos/);
});

test('follow-up messages go to the agent without opening another case', async () => {
  const { bot, db, channel } = await setup();
  for (const t of ['hola', '4', 'tengo una duda', 'otra cosa']) await bot.handle(msg(CUSTOMER, t));
  assert.equal((await db.repos.cases.list()).length, 1);
  assert.match(channel.sent.at(-1)?.body ?? '', /Seguimiento: \*Consulta\*/);
});

test('agent commands: /r replies to the customer, /menu resets, unknown shows help', async () => {
  const { bot, db, cache, channel } = await setup();
  await bot.handle(msg(CUSTOMER, 'hola'));
  await bot.handle(msg(AGENT, `/r ${CUSTOMER} Su cotización es RD$ 25,000`));
  assert.deepEqual(channel.sent.at(-2), { to: CUSTOMER, body: 'Su cotización es RD$ 25,000' });
  assert.match(channel.sent.at(-1)?.body ?? '', /Enviado a \+18291112222/);
  assert.equal((await db.repos.messages.listByPhone(CUSTOMER)).at(-1)?.body, 'Su cotización es RD$ 25,000');

  await bot.handle(msg(AGENT, `/menu ${CUSTOMER}`));
  assert.equal(await cache.get(`session:${CUSTOMER}`), undefined);

  await bot.handle(msg(AGENT, '/ayuda'));
  assert.match(channel.sent.at(-1)?.body ?? '', /Comandos/);
});

test('social links appear under the menu when configured', async () => {
  const { bot, channel } = await setup({ instagramUrl: 'https://instagram.com/seguros' });
  await bot.handle(msg(CUSTOMER, 'hola'));
  assert.match(channel.sent[0]?.body ?? '', /Instagram: https:\/\/instagram.com\/seguros/);
});

test('without an agent phone, cases are still opened and nothing is sent to an agent', async () => {
  const { bot, db, channel } = await setup({ agentPhone: undefined });
  for (const t of ['hola', '2', 'POL-1']) await bot.handle(msg(CUSTOMER, t));
  assert.equal((await db.repos.cases.list())[0]?.reason, 'Renovación');
  assert.ok(channel.sent.every((s) => s.to === CUSTOMER));
});

test('media the customer sends is downloaded and stored for the back-office', async () => {
  const { bot, db, channel } = await setup();
  channel.downloadMedia = async (id) => ({ data: new Uint8Array([1, 2, 3]), mimeType: 'image/jpeg', fileName: `${id}.jpg` });
  await bot.handle(msg(CUSTOMER, 'hola'));
  await bot.handle(msg(CUSTOMER, '1'));
  await bot.handle(msg(CUSTOMER, '1'));
  const photo = msg(CUSTOMER, 'cédula', { type: 'image', hasMedia: true, mediaId: 'MEDIA9' });
  await bot.handle(photo);
  const saved = await db.repos.media.get(photo.id);
  assert.equal(saved?.mimeType, 'image/jpeg');
  assert.equal(saved?.size, 3);
  assert.equal(saved?.fileName, 'MEDIA9.jpg');
});
