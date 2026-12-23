import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createTwilioChannel,
  createTwilioWebhook,
  parseTwilioWebhook,
  toDigits,
  twilioSignature,
} from '../src/index.ts';

const URL_ = 'https://bot.example.com/webhook';

test('parse: text message with profile name, phone normalised', () => {
  const msgs = parseTwilioWebhook(
    new URLSearchParams({
      MessageSid: 'SM1',
      From: 'whatsapp:+18291112222',
      WaId: '18291112222',
      ProfileName: 'Ana',
      Body: 'hola',
      NumMedia: '0',
    }),
    () => 42,
  );
  assert.deepEqual(msgs, [
    {
      id: 'SM1',
      from: '18291112222',
      name: 'Ana',
      type: 'text',
      text: 'hola',
      hasMedia: false,
      mediaId: null,
      timestamp: 42,
    },
  ]);
});

test('parse: media uses the URL as media id and the MIME type as kind', () => {
  const [img] = parseTwilioWebhook(
    new URLSearchParams({
      MessageSid: 'SM2',
      From: 'whatsapp:+18291112222',
      NumMedia: '1',
      MediaUrl0: 'https://api.twilio.com/media/ME1',
      MediaContentType0: 'image/jpeg',
      Body: '',
    }),
  );
  assert.equal(img?.type, 'image');
  assert.equal(img?.mediaId, 'https://api.twilio.com/media/ME1');
  const [pdf] = parseTwilioWebhook(
    new URLSearchParams({ MessageSid: 'SM3', From: 'whatsapp:+1', NumMedia: '1', MediaUrl0: 'u', MediaContentType0: 'application/pdf' }),
  );
  assert.equal(pdf?.type, 'document');
  assert.deepEqual(parseTwilioWebhook(new URLSearchParams({ Body: 'x' })), []);
});

test('signature: valid passes; tampered body, other URL or token fail', () => {
  const params = new URLSearchParams({ MessageSid: 'SM1', From: 'whatsapp:+1809', Body: 'hola' });
  const raw = Buffer.from(params.toString());
  const sig = twilioSignature('tok', URL_, params);
  const hook = createTwilioWebhook('tok');
  assert.equal(hook.verify({ rawBody: raw, headers: { 'x-twilio-signature': sig }, url: URL_ }), true);
  assert.equal(hook.verify({ rawBody: Buffer.from(`${params}&x=1`), headers: { 'x-twilio-signature': sig }, url: URL_ }), false);
  assert.equal(hook.verify({ rawBody: raw, headers: { 'x-twilio-signature': sig }, url: `${URL_}?a=1` }), false);
  assert.equal(createTwilioWebhook('other').verify({ rawBody: raw, headers: { 'x-twilio-signature': sig }, url: URL_ }), false);
  assert.equal(hook.verify({ rawBody: raw, headers: {}, url: URL_ }), false);
  assert.equal(createTwilioWebhook('tok', { validate: false }).verify({ rawBody: raw, headers: {}, url: URL_ }), true);
});

test('signature: params are sorted by name before hashing', () => {
  const a = new URLSearchParams([['b', '2'], ['a', '1']]);
  const b = new URLSearchParams([['a', '1'], ['b', '2']]);
  assert.equal(twilioSignature('t', URL_, a), twilioSignature('t', URL_, b));
});

test('send: form-encoded POST with basic auth and whatsapp: addresses', async () => {
  const calls: Array<{ url: string; auth: string | null; body: URLSearchParams }> = [];
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      auth: new Headers(init?.headers).get('authorization'),
      body: new URLSearchParams(String(init?.body)),
    });
    return new Response(JSON.stringify({ sid: 'SMOUT' }), { status: 201 });
  }) as typeof fetch;
  const ch = createTwilioChannel({ accountSid: 'AC1', authToken: 'tok', from: 'whatsapp:+14155238886', fetch: fakeFetch });
  assert.deepEqual(await ch.sendText('18291112222', 'hola'), { id: 'SMOUT' });
  await ch.sendMedia('18090000000', 'image', 'https://api.twilio.com/media/ME1', 'De Ana');
  await ch.markRead('x');
  assert.equal(calls.length, 2);
  assert.equal(calls[0]?.url, 'https://api.twilio.com/2010-04-01/Accounts/AC1/Messages.json');
  assert.equal(calls[0]?.auth, `Basic ${Buffer.from('AC1:tok').toString('base64')}`);
  assert.equal(calls[0]?.body.get('To'), 'whatsapp:+18291112222');
  assert.equal(calls[0]?.body.get('From'), 'whatsapp:+14155238886');
  assert.equal(calls[1]?.body.get('MediaUrl'), 'https://api.twilio.com/media/ME1');
});

test('send: errors carry Twilio message', async () => {
  const fakeFetch = (async () =>
    new Response(JSON.stringify({ code: 63015, message: 'Channel Sandbox can only send messages to phone numbers that have joined the Sandbox' }), {
      status: 400,
    })) as unknown as typeof fetch;
  const ch = createTwilioChannel({ accountSid: 'AC1', authToken: 't', from: 'whatsapp:+1', fetch: fakeFetch });
  await assert.rejects(ch.sendText('1', 'x'), /Twilio 400: Channel Sandbox can only send/);
  assert.equal(toDigits('whatsapp:+1 (809) 555-1234'), '18095551234');
});

test("signature: matches Twilio's published example", () => {
  const params = new URLSearchParams({
    CallSid: 'CA1234567890ABCDE',
    Caller: '+12349013030',
    Digits: '1234',
    From: '+12349013030',
    To: '+18005551212',
  });
  assert.equal(
    twilioSignature('12345', 'https://mycompany.com/myapp.php?foo=1&bar=2', params),
    '0/KCTR6DLpKmkAf8muzZqo1nDgQ=',
  );
});
