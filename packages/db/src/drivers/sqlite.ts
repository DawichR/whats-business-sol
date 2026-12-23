import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { QueryResult, Row, SqlDriver, SqlValue, Statement } from '../types.ts';

const RETURNS_ROWS = /^\s*(select|with|pragma|values)\b|\breturning\b/i;

function toValue(v: unknown): SqlValue {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' || typeof v === 'string') return v;
  if (typeof v === 'bigint') return Number(v);
  return String(v);
}

/**
 * Local SQLite using Node's built-in module (Node 22.13+ / 24).
 * `path` is a file path or ":memory:". The folder is created if missing.
 */
export function createSqliteDriver(path: string): SqlDriver {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

  const run = (sql: string, args: SqlValue[] = []): QueryResult => {
    const stmt = db.prepare(sql);
    const params = args as SQLInputValue[];
    if (RETURNS_ROWS.test(sql)) {
      const rows = stmt.all(...params).map((r) => {
        const row: Row = {};
        for (const [k, v] of Object.entries(r as Record<string, unknown>)) row[k] = toValue(v);
        return row;
      });
      return { rows, rowsAffected: 0, lastInsertRowid: null };
    }
    const info = stmt.run(...params);
    return { rows: [], rowsAffected: Number(info.changes), lastInsertRowid: Number(info.lastInsertRowid) };
  };

  return {
    kind: 'sqlite',
    async execute(sql, args) {
      return run(sql, args);
    },
    async batch(statements: Statement[]) {
      db.exec('BEGIN');
      try {
        const results = statements.map((s) => run(s.sql, s.args));
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    async close() {
      db.close();
    },
  };
}
