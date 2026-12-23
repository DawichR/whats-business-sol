import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTursoDriver } from '../src/index.ts';

interface Captured {
  url: string;
  auth: string | null;
  body: { requests: Array<{ type: string; stmt?: { sql: string; args: unknown[] } }> };
}

function fakeFetch(results: unknown[], captured: Captured[], status = 200): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    captured.push({ url: String(url), auth: headers.get('authorization'), body: JSON.parse(String(init?.body)) });
    return new Response(JSON.stringify({ results }), { status });
  }) as typeof fetch;
}

const ok = (cols: string[], rows: unknown[][], affected = 0, lastId: string | null = null) => ({
  type: 'ok',
  response: {
    type: 'execute',
    result: { cols: cols.map((name) => ({ name })), rows, affected_row_count: affected, last_insert_rowid: lastId },
  },
});
const closeOk = { type: 'ok', response: { type: 'close' } };

test('execute: encodes args, sends auth, decodes typed values', async () => {
  const captured: Captured[] = [];
  const driver = createTursoDriver({
    url: 'libsql://demo-org.turso.io',
    authToken: 'tok',
    fetch: fakeFetch(
      [
        ok(
          ['id', 'name', 'score', 'note'],
          [
            [
              { type: 'integer', value: '7' },
              { type: 'text', value: 'Ana' },
              { type: 'float', value: 1.5 },
              { type: 'null' },
            ],
          ],
        ),
        closeOk,
      ],
      captured,
    ),
  });
  const r = await driver.execute('SELECT * FROM t WHERE a = ? AND b = ? AND c = ? AND d = ?', [1, 'x', 2.5, null]);
  assert.deepEqual(r.rows, [{ id: 7, name: 'Ana', score: 1.5, note: null }]);
  const req = captured[0];
  assert.equal(req?.url, 'https://demo-org.turso.io/v2/pipeline');
  assert.equal(req?.auth, 'Bearer tok');
  assert.deepEqual(req?.body.requests[0]?.stmt?.args, [
    { type: 'integer', value: '1' },
    { type: 'text', value: 'x' },
    { type: 'float', value: 2.5 },
    { type: 'null' },
  ]);
  assert.equal(req?.body.requests.at(-1)?.type, 'close');
});

test('batch wraps statements in BEGIN/COMMIT and returns only their results', async () => {
  const captured: Captured[] = [];
  const driver = createTursoDriver({
    url: 'https://demo.turso.io/',
    authToken: 't',
    fetch: fakeFetch([ok([], []), ok([], [], 1, '42'), ok([], [], 1, '43'), ok([], []), closeOk], captured),
  });
  const results = await driver.batch([{ sql: 'INSERT A' }, { sql: 'INSERT B' }]);
  assert.deepEqual(
    captured[0]?.body.requests.map((r) => r.stmt?.sql ?? r.type),
    ['BEGIN', 'INSERT A', 'INSERT B', 'COMMIT', 'close'],
  );
  assert.deepEqual(
    results.map((r) => r.lastInsertRowid),
    [42, 43],
  );
});

test('errors: statement error and HTTP error are thrown', async () => {
  const stmtErr = createTursoDriver({
    url: 'libsql://x',
    authToken: 't',
    fetch: fakeFetch([{ type: 'error', error: { message: 'no such table: t' } }, closeOk], []),
  });
  await assert.rejects(stmtErr.execute('SELECT * FROM t'), /no such table/);
  const httpErr = createTursoDriver({ url: 'libsql://x', authToken: 'bad', fetch: fakeFetch([], [], 401) });
  await assert.rejects(httpErr.execute('SELECT 1'), /HTTP 401/);
});
