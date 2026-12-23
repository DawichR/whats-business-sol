import type { QueryResult, Row, SqlDriver, SqlValue, Statement } from '../types.ts';

type HranaValue =
  | { type: 'null' }
  | { type: 'integer'; value: string }
  | { type: 'float'; value: number }
  | { type: 'text'; value: string }
  | { type: 'blob'; base64: string };

interface HranaResult {
  cols: Array<{ name: string | null }>;
  rows: HranaValue[][];
  affected_row_count: number;
  last_insert_rowid: string | null;
}

type HranaResponse =
  | { type: 'ok'; response: { type: 'execute'; result: HranaResult } | { type: 'close' } }
  | { type: 'error'; error: { message: string; code?: string } };

export interface TursoOptions {
  /** libsql://<db>-<org>.turso.io or https://… */
  url: string;
  authToken: string;
  /** Injectable for tests. Defaults to global fetch. */
  fetch?: typeof fetch;
}

function encode(v: SqlValue): HranaValue {
  if (v === null) return { type: 'null' };
  if (typeof v === 'string') return { type: 'text', value: v };
  return Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v };
}

function decode(v: HranaValue): SqlValue {
  switch (v.type) {
    case 'null':
      return null;
    case 'integer':
      return Number(v.value);
    case 'float':
      return v.value;
    case 'text':
      return v.value;
    case 'blob':
      return v.base64;
  }
}

function toResult(r: HranaResult): QueryResult {
  const names = r.cols.map((c, i) => c.name ?? `col${i}`);
  const rows = r.rows.map((cells) => {
    const row: Row = {};
    for (const [i, cell] of cells.entries()) row[names[i] ?? `col${i}`] = decode(cell);
    return row;
  });
  return {
    rows,
    rowsAffected: r.affected_row_count,
    lastInsertRowid: r.last_insert_rowid === null ? null : Number(r.last_insert_rowid),
  };
}

/** Turso (hosted libSQL) through its HTTP pipeline API. No SDK needed. */
export function createTursoDriver(opts: TursoOptions): SqlDriver {
  const base = opts.url.replace(/^libsql:\/\//, 'https://').replace(/\/$/, '');
  const doFetch = opts.fetch ?? fetch;

  async function pipeline(statements: Statement[]): Promise<QueryResult[]> {
    const requests = [
      ...statements.map((s) => ({
        type: 'execute',
        stmt: { sql: s.sql, args: (s.args ?? []).map(encode) },
      })),
      { type: 'close' },
    ];
    const res = await doFetch(`${base}/v2/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${opts.authToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests }),
    });
    if (!res.ok) throw new Error(`Turso HTTP ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as { results: HranaResponse[] };
    const out: QueryResult[] = [];
    for (const r of data.results) {
      if (r.type === 'error') throw new Error(`Turso: ${r.error.message}`);
      if (r.response.type === 'execute') out.push(toResult(r.response.result));
    }
    return out;
  }

  return {
    kind: 'turso',
    async execute(sql, args) {
      const [result] = await pipeline([{ sql, ...(args ? { args } : {}) }]);
      if (!result) throw new Error('Turso: empty response');
      return result;
    },
    async batch(statements) {
      // One pipeline = one stream, so BEGIN/COMMIT wrap the whole batch.
      const results = await pipeline([{ sql: 'BEGIN' }, ...statements, { sql: 'COMMIT' }]);
      return results.slice(1, -1);
    },
    async close() {
      // Stateless HTTP: nothing to close.
    },
  };
}
