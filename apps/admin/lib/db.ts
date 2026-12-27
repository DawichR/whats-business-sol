import { isAbsolute, resolve } from 'node:path';
import { type Database, openDatabase } from '@wbs/db';

/** Repo root (the back-office runs from apps/admin). Used for relative SQLite paths. */
const repoRoot = resolve(process.cwd(), '../..');

/** Makes `file:./data/dev.db` point to the same file the bot uses. */
function resolveUrl(url: string): string {
  if (!url.startsWith('file:')) return url;
  const path = url.slice('file:'.length);
  return isAbsolute(path) ? url : `file:${resolve(repoRoot, path)}`;
}

let db: Promise<Database> | undefined;

/** One connection per server process (Turso over HTTP or local SQLite, same as the bot). */
export function getDb(): Promise<Database> {
  db ??= openDatabase({
    url: resolveUrl(process.env.DATABASE_URL || 'file:./data/dev.db'),
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  }).catch((err: unknown) => {
    db = undefined; // retry on the next request
    throw err;
  });
  return db;
}

export async function repos() {
  return (await getDb()).repos;
}
