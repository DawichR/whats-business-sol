import type { SqlDriver } from './types.ts';

export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

/**
 * Append-only list. Never edit an applied migration: add a new one.
 * Times are epoch milliseconds (INTEGER); dates without time are 'YYYY-MM-DD' (TEXT).
 */
export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial schema',
    statements: [
      `CREATE TABLE contacts (
        phone TEXT PRIMARY KEY,
        name TEXT,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL
      )`,
      `CREATE TABLE messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        phone TEXT NOT NULL REFERENCES contacts(phone),
        direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
        kind TEXT NOT NULL DEFAULT 'text',
        body TEXT,
        wa_message_id TEXT,
        created_at INTEGER NOT NULL
      )`,
      'CREATE INDEX idx_messages_phone_time ON messages (phone, created_at)',
      `CREATE TABLE cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        phone TEXT NOT NULL REFERENCES contacts(phone),
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      'CREATE INDEX idx_cases_status ON cases (status, created_at)',
      `CREATE TABLE webhook_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        received_at INTEGER NOT NULL,
        channel TEXT NOT NULL,
        status_code INTEGER NOT NULL,
        duration_ms INTEGER NOT NULL,
        summary TEXT,
        error TEXT
      )`,
      'CREATE INDEX idx_webhook_logs_time ON webhook_logs (received_at)',
      `CREATE TABLE policies (
        policy_number TEXT PRIMARY KEY,
        holder_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        expires_on TEXT NOT NULL
      )`,
      'CREATE INDEX idx_policies_expires ON policies (expires_on)',
    ],
  },
  {
    version: 2,
    name: 'policy reminders',
    statements: [
      // One row per reminder sent; the primary key stops the same reminder going out twice.
      `CREATE TABLE policy_reminders (
        policy_number TEXT NOT NULL,
        expires_on TEXT NOT NULL,
        days_before INTEGER NOT NULL,
        sent_at INTEGER NOT NULL,
        PRIMARY KEY (policy_number, expires_on, days_before)
      )`,
    ],
  },
  {
    version: 3,
    name: 'media files and whatsapp session',
    statements: [
      // Files customers send (ID cards, licences…), keyed by the WhatsApp message id. Base64 text keeps
      // the Turso HTTP driver simple; files are small (photos, PDFs).
      `CREATE TABLE media (
        message_id TEXT PRIMARY KEY,
        phone TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_name TEXT,
        size INTEGER NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`,
      'CREATE INDEX idx_media_phone ON media (phone, created_at)',
      // Linked-device session for the Baileys channel, so a restart or redeploy keeps WhatsApp linked.
      `CREATE TABLE wa_auth (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
    ],
  },
];

/** Applies pending migrations in order. Safe to call on every start. Returns versions applied. */
export async function migrate(driver: SqlDriver, list: Migration[] = migrations): Promise<number[]> {
  await driver.execute(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL)',
  );
  const { rows } = await driver.execute('SELECT version FROM schema_migrations');
  const done = new Set(rows.map((r) => Number(r.version)));
  const applied: number[] = [];
  for (const m of [...list].sort((a, b) => a.version - b.version)) {
    if (done.has(m.version)) continue;
    await driver.batch([
      ...m.statements.map((sql) => ({ sql })),
      {
        sql: 'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
        args: [m.version, m.name, Date.now()],
      },
    ]);
    applied.push(m.version);
  }
  return applied;
}
