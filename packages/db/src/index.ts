import { createSqliteDriver } from './drivers/sqlite.ts';
import { createTursoDriver } from './drivers/turso.ts';
import { migrate } from './migrations.ts';
import { createRepositories, type Repositories } from './repositories.ts';
import type { SqlDriver } from './types.ts';

export { createSqliteDriver } from './drivers/sqlite.ts';
export { createTursoDriver, type TursoOptions } from './drivers/turso.ts';
export { type Migration, migrate, migrations } from './migrations.ts';
export * from './repositories.ts';
export type * from './types.ts';

export interface DatabaseOptions {
  /**
   * - `file:./data/dev.db` or `:memory:` → local SQLite
   * - `libsql://…turso.io` or `https://…` → Turso (needs authToken)
   */
  url: string;
  authToken?: string | undefined;
  /** Run pending migrations on open. Default true. */
  migrate?: boolean;
}

export interface Database {
  driver: SqlDriver;
  repos: Repositories;
  close(): Promise<void>;
}

export function createDriver(opts: DatabaseOptions): SqlDriver {
  const { url } = opts;
  if (url === ':memory:') return createSqliteDriver(':memory:');
  if (url.startsWith('file:')) return createSqliteDriver(url.slice('file:'.length));
  if (url.startsWith('libsql://') || url.startsWith('https://')) {
    if (!opts.authToken) throw new Error('Turso URL given without authToken');
    return createTursoDriver({ url, authToken: opts.authToken });
  }
  throw new Error(`Unsupported database URL: ${url} (use file:…, :memory:, libsql:// or https://)`);
}

/** Opens the database, applies migrations and returns the repositories. */
export async function openDatabase(opts: DatabaseOptions): Promise<Database> {
  const driver = createDriver(opts);
  if (opts.migrate !== false) await migrate(driver);
  return { driver, repos: createRepositories(driver), close: () => driver.close() };
}
