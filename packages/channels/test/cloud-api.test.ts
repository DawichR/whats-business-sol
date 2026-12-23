import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { createCloudApiChannel, parseCloudWebhook, verifyCloudSignature } from '../src/index.ts';

const payload = (messages: unknown[], contacts: unknown[] = []) => ({
  object: 'whatsapp_business_account',
  entry: [{ changes: [{ field: 'messages', value: { contacts, messages } }] }],
});

test('parse: text, button, image with caption, and ignores statuses', () => {
  const msgs = parseCloudWebhook(
    payload(
      [
        { id: 'w1', from: '1809', timestamp: '1700000000', type: 'text', text: { body: 'hola' } },
        { id: 'w2', from: '1809', type: 'interactive', interactive: { button_reply: { id: 'b', title: 'Renovar' } } },
        { id: 'w3', from: '1809', type: 'image', image: { id: 'MEDIA1', caption: 'matrícula' } },
        { id: 'w4', from: '1809', type: 'document', document: { id: 'MEDIA2' } },
      ],
      [{ wa_id: '1809', profile: { name: 'Ana' } }],
    ),
  );
  assert.equal(msgs.length, 4);
  assert.deepEqual(msgs[0], {
    id: 'w1',
    from: '1809',
    name: 'Ana',
    type: 'text',
    text: 'hola',
    hasMedia: false,
    mediaId: null,
    timestamp: 1_700_000_000_000,
  });
  assert.equal(msgs[1]?.text, 'Renovar');
  assert.equal(msgs[2]?.text, 'matrícula');
  assert.equal(msgs[2]?.mediaId, 'MEDIA1');
  assert.equal(msgs[3]?.hasMedia, true);
  assert.equal(msgs[3]?.text, '');
  assert.deepEqual(parseCloudWebhook({ entry: [{ changes: [{ value: { statuses: [{ id: 'x' }] } }] }] }), []);
  assert.deepEqual(parseCloudWebhook({}), []);
});

test('signature: accepts the right HMAC and rejects anything else', () => {
  const body = '{"a":1}';
  const sig = `sha256=${createHmac('sha256', 'secret').update(body).digest('hex')}`;
  assert.equal(verifyCloudSignature(body, sig, 'secret'), true);
  assert.equal(verifyCloudSignature(body, sig, 'other'), false);
  assert.equal(verifyCloudSignature('{"a":2}', sig, 'secret'), false);
  assert.equal(verifyCloudSignature(body, undefined, 'secret'), false);
  assert.equal(verifyCloudSignature(body, 'sha256=abc', 'secret'), false);
});

test('send: posts to the Graph API with token and returns the message id', async () => {
  const calls: Array<{ url: string; auth: string | null; body: Record<string, unknown> }> = [];
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      auth: new Headers(init?.headers).get('authorization'),
      body: JSON.parse(String(init?.body)),
    });
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.OUT' }] }), { status: 200 });
  }) as typeof fetch;
  const ch = createCloudApiChannel({ token: 'tok', phoneNumberId: '123', graphVersion: 'v24.0', fetch: fakeFetch });
  assert.deepEqual(await ch.sendText('1809', 'hola'), { id: 'wamid.OUT' });
  await ch.sendMedia('1809', 'image', 'MEDIA1', 'de Ana');
  await ch.markRead('wamid.IN');
  assert.equal(calls[0]?.url, 'https://graph.facebook.com/v24.0/123/messages');
  assert.equal(calls[0]?.auth, 'Bearer tok');
  assert.deepEqual(calls[0]?.body, {
    messaging_product: 'whatsapp',
    to: '1809',
    type: 'text',
    text: { body: 'hola', preview_url: true },
  });
  assert.deepEqual(calls[1]?.body.image, { id: 'MEDIA1', caption: 'de Ana' });
  assert.deepEqual(calls[2]?.body, { messaging_product: 'whatsapp', status: 'read', message_id: 'wamid.IN' });
});

test('send: API errors are thrown with the Graph message; markRead never throws', async () => {
  const fakeFetch = (async () =>
    new Response(JSON.stringify({ error: { message: 'Invalid OAuth access token', code: 190 } }), {
      status: 401,
    })) as unknown as typeof fetch;
  const ch = createCloudApiChannel({ token: 'bad', phoneNumberId: '1', fetch: fakeFetch });
  await assert.rejects(ch.sendText('1', 'x'), /WhatsApp API 401: Invalid OAuth access token/);
  await ch.markRead('x');
});
