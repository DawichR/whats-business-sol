import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type AuthStore, qrSvg, useStoreAuthState } from '../src/index.ts';
import type { BaileysModule } from '../src/socket.ts';

function memoryStore(): AuthStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    async read(k) {
      return data.get(k);
    },
    async write(k, v) {
      if (v === null) data.delete(k);
      else data.set(k, v);
    },
    async clear() {
      data.clear();
    },
  };
}

const fakeBaileys = {
  BufferJSON: { replacer: (_k: string, v: unknown) => v, reviver: (_k: string, v: unknown) => v },
  initAuthCreds: () => ({ registered: false, me: null }),
  proto: { Message: { AppStateSyncKeyData: { fromObject: (v: unknown) => ({ wrapped: v }) } } },
  useMultiFileAuthState: async () => {
    throw new Error('not used');
  },
} as unknown as BaileysModule;

test('creds: fresh on first start, persisted by saveCreds, restored on the next start', async () => {
  const store = memoryStore();
  const first = await useStoreAuthState(fakeBaileys, store);
  assert.equal(first.state.creds.registered, false);
  (first.state.creds as { registered: boolean }).registered = true;
  await first.saveCreds();
  const second = await useStoreAuthState(fakeBaileys, store);
  assert.equal(second.state.creds.registered, true);
});

test('keys: stored by type-id, deleted with null, app-state keys rebuilt', async () => {
  const store = memoryStore();
  const { state } = await useStoreAuthState(fakeBaileys, store);
  await state.keys.set({ 'pre-key': { '1': { a: 1 }, '2': { b: 2 } }, 'app-state-sync-key': { K: { k: 1 } } });
  assert.deepEqual(await state.keys.get('pre-key', ['1', '2', '3']), { '1': { a: 1 }, '2': { b: 2 } });
  assert.deepEqual(await state.keys.get('app-state-sync-key', ['K']), { K: { wrapped: { k: 1 } } });
  await state.keys.set({ 'pre-key': { '1': null } });
  assert.deepEqual(await state.keys.get('pre-key', ['1']), {});
});

test('message-secret keys stay in memory, not in the store', async () => {
  const store = memoryStore();
  const { state } = await useStoreAuthState(fakeBaileys, store);
  await state.keys.set({ 'message-secret': { M1: { s: 1 } } });
  assert.deepEqual(await state.keys.get('message-secret', ['M1']), { M1: { s: 1 } });
  assert.equal([...store.data.keys()].some((k) => k.startsWith('message-secret')), false);
});

test('qrSvg renders an SVG when the encoder is installed', () => {
  const svg = qrSvg('2@abc,def,ghi');
  if (svg === null) return; // qrcode-terminal not installed in this environment
  assert.match(svg, /^<svg /);
  assert.match(svg, /<path d="M/);
});
