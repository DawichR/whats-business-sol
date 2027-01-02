import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatPhone, preview, timeAgo } from '../lib/format.ts';
import { isValidSession, safeEqual, sessionToken } from '../lib/session.ts';

test('session token: valid only for the same password and secret', () => {
  const t = sessionToken('clave', 's1');
  assert.equal(isValidSession(t, 'clave', 's1'), true);
  assert.equal(isValidSession(t, 'otra', 's1'), false);
  assert.equal(isValidSession(t, 'clave', 's2'), false);
  assert.equal(isValidSession(undefined, 'clave', 's1'), false);
  assert.equal(isValidSession(t, undefined, 's1'), false);
  assert.equal(t.includes('clave'), false);
});

test('safeEqual compares strings of any length', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abcd'), false);
});

test('format helpers', () => {
  assert.equal(formatPhone('18095551234'), '+1 809 555 1234');
  assert.equal(formatPhone('34600111222'), '+34600111222');
  assert.equal(formatPhone('99912345678'), 'Simulador 1234-5678');
  assert.equal(preview('  hola\n\nmundo  '), 'hola mundo');
  assert.equal(preview('x'.repeat(100), 10), `${'x'.repeat(9)}…`);
  assert.equal(timeAgo(1_000_000, 1_000_000 + 30_000), 'ahora');
  assert.equal(timeAgo(0, 5 * 60_000), 'hace 5 min');
  assert.equal(timeAgo(0, 3 * 3_600_000), 'hace 3 h');
  assert.equal(timeAgo(0, 2 * 86_400_000), 'hace 2 d');
});
