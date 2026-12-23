import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cacheKeys, createCache, createMemoryCache, createUpstashCache } from '../src/index.ts';

test('memory: set/get returns a copy, delete removes', async () => {
  const c = createMemoryCache();
  const value = { state: 'MENU', list: [1] };
  await c.set('k', value);
  const read = await c.get<typeof value>('k');
  assert.deepEqual(read, value);
  assert.notEqual(read, value);
  await c.delete('k');
  assert.equal(await c.get('k'), undefined);
});

test('memory: TTL expires entries', async () => {
  let t = 0;
  const c = createMemoryCache({ now: () => t });
  await c.set('k', 'v', 10);
  t = 9_999;
  assert.equal(await c.get('k'), 'v');
  t = 10_000;
  assert.equal(await c.get('k'), undefined);
});

test('memory: setIfAbsent stores once until expiry', async () => {
  let t = 0;
  const c = createMemoryCache({ now: () => t });
  assert.equal(await c.setIfAbsent('msg:1', 1, 5), true);
  assert.equal(await c.setIfAbsent('msg:1', 1, 5), false);
  t = 5_000;
  assert.equal(await c.setIfAbsent('msg:1', 1, 5), true);
});

test('memory: evicts least recently used beyond maxEntries', async () => {
  const c = createMemoryCache({ maxEntries: 2 });
  await c.set('a', 1);
  await c.set('b', 2);
  await c.get('a'); // a is now most recent
  await c.set('c', 3); // evicts b
  assert.equal(await c.get('b'), undefined);
  assert.equal(await c.get('a'), 1);
  assert.equal(c.size(), 2);
});

test('memory: prefix isolates namespaces', async () => {
  const c = createMemoryCache({ prefix: 'x:' });
  await c.set(cacheKeys.session('1809'), { s: 1 });
  assert.deepEqual(await c.get(cacheKeys.session('1809')), { s: 1 });
});

test('upstash: sends REST commands with prefix, JSON and TTL', async () => {
  const sent: Array<{ url: string; auth: string | null; body: unknown[] }> = [];
  const store = new Map<string, string>();
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as string[];
    sent.push({ url: String(url), auth: new Headers(init?.headers).get('authorization'), body });
    const [cmd, key = '', val = ''] = body;
    let result: unknown = null;
    if (cmd === 'GET') result = store.get(key) ?? null;
    if (cmd === 'SET') {
      if (body.includes('NX') && store.has(key)) result = null;
      else {
        store.set(key, val);
        result = 'OK';
      }
    }
    if (cmd === 'DEL') result = store.delete(key) ? 1 : 0;
    return new Response(JSON.stringify({ result }), { status: 200 });
  }) as typeof fetch;

  const c = createUpstashCache({ url: 'https://demo.upstash.io/', token: 'tok', prefix: 'wbs:', fetch: fakeFetch });
  await c.set('k', { a: 1 }, 60);
  assert.deepEqual(sent[0], {
    url: 'https://demo.upstash.io',
    auth: 'Bearer tok',
    body: ['SET', 'wbs:k', '{"a":1}', 'EX', 60],
  });
  assert.deepEqual(await c.get('k'), { a: 1 });
  assert.equal(await c.get('missing'), undefined);
  assert.equal(await c.setIfAbsent('k', 2), false);
  assert.equal(await c.setIfAbsent('n', 2, 30), true);
  await c.delete('k');
  assert.equal(await c.get('k'), undefined);
});

test('upstash: errors are thrown', async () => {
  const fakeFetch = (async () =>
    new Response(JSON.stringify({ error: 'WRONGPASS' }), { status: 401 })) as unknown as typeof fetch;
  const c = createUpstashCache({ url: 'https://x', token: 'bad', fetch: fakeFetch });
  await assert.rejects(c.get('k'), /Upstash 401: WRONGPASS/);
});

test('createCache picks Upstash only with URL and token', () => {
  assert.equal(createCache().kind, 'memory');
  assert.equal(createCache({ upstashUrl: 'https://x' }).kind, 'memory');
  assert.equal(createCache({ upstashUrl: 'https://x', upstashToken: 't' }).kind, 'upstash');
});
