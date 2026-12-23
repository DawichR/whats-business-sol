/** Values the drivers accept and return. Integers come back as numbers. */
export type SqlValue = string | number | null;

export type Row = Record<string, SqlValue>;

export interface Statement {
  sql: string;
  args?: SqlValue[];
}

export interface QueryResult {
  rows: Row[];
  rowsAffected: number;
  lastInsertRowid: number | null;
}

/**
 * The only thing repositories know about the database.
 * Implementations: SQLite file (local) and Turso over HTTP (cloud).
 */
export interface SqlDriver {
  readonly kind: 'sqlite' | 'turso';
  execute(sql: string, args?: SqlValue[]): Promise<QueryResult>;
  /** Runs all statements in one transaction; all succeed or none apply. */
  batch(statements: Statement[]): Promise<QueryResult[]>;
  close(): Promise<void>;
}
