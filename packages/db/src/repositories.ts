import type { Row, SqlDriver } from './types.ts';

export type Direction = 'in' | 'out';
export type CaseStatus = 'open' | 'in_progress' | 'closed';

export interface Contact {
  phone: string;
  name: string | null;
  createdAt: number;
  lastSeenAt: number;
}

export interface Message {
  id: number;
  phone: string;
  direction: Direction;
  kind: string;
  body: string | null;
  waMessageId: string | null;
  createdAt: number;
}

export interface Case {
  id: number;
  phone: string;
  reason: string;
  status: CaseStatus;
  createdAt: number;
  updatedAt: number;
}

export interface WebhookLog {
  id: number;
  receivedAt: number;
  channel: string;
  statusCode: number;
  durationMs: number;
  summary: string | null;
  error: string | null;
}

export interface ConversationSummary extends Contact {
  lastBody: string | null;
  lastDirection: Direction | null;
  lastKind: string | null;
  lastAt: number;
}

export interface MediaFile {
  messageId: string;
  phone: string;
  mimeType: string;
  fileName: string | null;
  size: number;
  data: Buffer;
  createdAt: number;
}

export interface Policy {
  policyNumber: string;
  holderName: string;
  phone: string;
  /** YYYY-MM-DD */
  expiresOn: string;
}

const str = (v: Row[string] | undefined): string => (v === null || v === undefined ? '' : String(v));
const strOrNull = (v: Row[string] | undefined): string | null => (v === null || v === undefined ? null : String(v));
const num = (v: Row[string] | undefined): number => Number(v ?? 0);

const toContact = (r: Row): Contact => ({
  phone: str(r.phone),
  name: strOrNull(r.name),
  createdAt: num(r.created_at),
  lastSeenAt: num(r.last_seen_at),
});
const toMessage = (r: Row): Message => ({
  id: num(r.id),
  phone: str(r.phone),
  direction: str(r.direction) as Direction,
  kind: str(r.kind),
  body: strOrNull(r.body),
  waMessageId: strOrNull(r.wa_message_id),
  createdAt: num(r.created_at),
});
const toCase = (r: Row): Case => ({
  id: num(r.id),
  phone: str(r.phone),
  reason: str(r.reason),
  status: str(r.status) as CaseStatus,
  createdAt: num(r.created_at),
  updatedAt: num(r.updated_at),
});
const toLog = (r: Row): WebhookLog => ({
  id: num(r.id),
  receivedAt: num(r.received_at),
  channel: str(r.channel),
  statusCode: num(r.status_code),
  durationMs: num(r.duration_ms),
  summary: strOrNull(r.summary),
  error: strOrNull(r.error),
});
const toPolicy = (r: Row): Policy => ({
  policyNumber: str(r.policy_number),
  holderName: str(r.holder_name),
  phone: str(r.phone),
  expiresOn: str(r.expires_on),
});

export function createRepositories(db: SqlDriver, now: () => number = Date.now) {
  const contacts = {
    /** Creates the contact or refreshes its name and last-seen time. */
    async touch(phone: string, name: string | null = null): Promise<Contact> {
      const t = now();
      const { rows } = await db.execute(
        `INSERT INTO contacts (phone, name, created_at, last_seen_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (phone) DO UPDATE SET name = COALESCE(excluded.name, contacts.name), last_seen_at = excluded.last_seen_at
         RETURNING *`,
        [phone, name, t, t],
      );
      const row = rows[0];
      if (!row) throw new Error('contacts.touch returned no row');
      return toContact(row);
    },
    async get(phone: string): Promise<Contact | undefined> {
      const { rows } = await db.execute('SELECT * FROM contacts WHERE phone = ?', [phone]);
      return rows[0] ? toContact(rows[0]) : undefined;
    },
    async listRecent(limit = 50): Promise<Contact[]> {
      const { rows } = await db.execute('SELECT * FROM contacts ORDER BY last_seen_at DESC LIMIT ?', [limit]);
      return rows.map(toContact);
    },
    /** Contacts with their latest message, most recent conversation first (back-office inbox). */
    async listConversations(limit = 50): Promise<ConversationSummary[]> {
      const { rows } = await db.execute(
        `SELECT c.*, m.body AS last_body, m.direction AS last_direction, m.kind AS last_kind,
                COALESCE(m.created_at, c.last_seen_at) AS last_at
         FROM contacts c
         LEFT JOIN messages m ON m.id = (
           SELECT id FROM messages WHERE phone = c.phone ORDER BY created_at DESC, id DESC LIMIT 1
         )
         ORDER BY last_at DESC
         LIMIT ?`,
        [limit],
      );
      return rows.map((r) => ({
        ...toContact(r),
        lastBody: r.last_body === null || r.last_body === undefined ? null : String(r.last_body),
        lastDirection: r.last_direction === 'out' ? 'out' : r.last_direction === 'in' ? 'in' : null,
        lastKind: r.last_kind === null || r.last_kind === undefined ? null : String(r.last_kind),
        lastAt: Number(r.last_at ?? 0),
      }));
    },
    async count(): Promise<number> {
      const { rows } = await db.execute('SELECT COUNT(*) AS n FROM contacts');
      return Number(rows[0]?.n ?? 0);
    },
  };

  const messages = {
    async add(m: {
      phone: string;
      direction: Direction;
      body: string | null;
      kind?: string;
      waMessageId?: string | null;
    }): Promise<number> {
      const r = await db.execute(
        'INSERT INTO messages (phone, direction, kind, body, wa_message_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [m.phone, m.direction, m.kind ?? 'text', m.body, m.waMessageId ?? null, now()],
      );
      return r.lastInsertRowid ?? 0;
    },
    /** Oldest first, last `limit` messages. */
    async listByPhone(phone: string, limit = 100): Promise<Message[]> {
      const { rows } = await db.execute(
        'SELECT * FROM (SELECT * FROM messages WHERE phone = ? ORDER BY created_at DESC, id DESC LIMIT ?) ORDER BY created_at, id',
        [phone, limit],
      );
      return rows.map(toMessage);
    },
    async countSince(since: number): Promise<number> {
      const { rows } = await db.execute('SELECT COUNT(*) AS n FROM messages WHERE created_at >= ?', [since]);
      return num(rows[0]?.n ?? 0);
    },
  };

  const cases = {
    async open(phone: string, reason: string): Promise<Case> {
      const t = now();
      const { rows } = await db.execute(
        'INSERT INTO cases (phone, reason, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?) RETURNING *',
        [phone, reason, 'open', t, t],
      );
      const row = rows[0];
      if (!row) throw new Error('cases.open returned no row');
      return toCase(row);
    },
    async setStatus(id: number, status: CaseStatus): Promise<boolean> {
      const r = await db.execute('UPDATE cases SET status = ?, updated_at = ? WHERE id = ?', [status, now(), id]);
      return r.rowsAffected > 0;
    },
    async list(filter: { status?: CaseStatus; limit?: number } = {}): Promise<Case[]> {
      const { rows } = filter.status
        ? await db.execute('SELECT * FROM cases WHERE status = ? ORDER BY created_at DESC LIMIT ?', [
            filter.status,
            filter.limit ?? 100,
          ])
        : await db.execute('SELECT * FROM cases ORDER BY created_at DESC LIMIT ?', [filter.limit ?? 100]);
      return rows.map(toCase);
    },
    async countOpenByReason(): Promise<Record<string, number>> {
      const { rows } = await db.execute(
        "SELECT reason, COUNT(*) AS n FROM cases WHERE status != 'closed' GROUP BY reason ORDER BY reason",
      );
      return Object.fromEntries(rows.map((r) => [str(r.reason), num(r.n)]));
    },
  };

  const webhookLogs = {
    async add(l: Omit<WebhookLog, 'id' | 'receivedAt'> & { receivedAt?: number }): Promise<void> {
      await db.execute(
        'INSERT INTO webhook_logs (received_at, channel, status_code, duration_ms, summary, error) VALUES (?, ?, ?, ?, ?, ?)',
        [l.receivedAt ?? now(), l.channel, l.statusCode, l.durationMs, l.summary, l.error],
      );
    },
    async listRecent(limit = 100): Promise<WebhookLog[]> {
      const { rows } = await db.execute('SELECT * FROM webhook_logs ORDER BY received_at DESC, id DESC LIMIT ?', [
        limit,
      ]);
      return rows.map(toLog);
    },
    async countErrorsSince(since: number): Promise<number> {
      const { rows } = await db.execute(
        'SELECT COUNT(*) AS n FROM webhook_logs WHERE received_at >= ? AND (status_code >= 400 OR error IS NOT NULL)',
        [since],
      );
      return num(rows[0]?.n ?? 0);
    },
  };

  const policies = {
    async upsert(p: Policy): Promise<void> {
      await db.execute(
        `INSERT INTO policies (policy_number, holder_name, phone, expires_on) VALUES (?, ?, ?, ?)
         ON CONFLICT (policy_number) DO UPDATE SET holder_name = excluded.holder_name, phone = excluded.phone, expires_on = excluded.expires_on`,
        [p.policyNumber, p.holderName, p.phone, p.expiresOn],
      );
    },
    /** Policies expiring on any of the given dates (YYYY-MM-DD). */
    async expiringOn(dates: string[]): Promise<Policy[]> {
      if (dates.length === 0) return [];
      const marks = dates.map(() => '?').join(', ');
      const { rows } = await db.execute(
        `SELECT * FROM policies WHERE expires_on IN (${marks}) ORDER BY expires_on, policy_number`,
        dates,
      );
      return rows.map(toPolicy);
    },
    async list(limit = 500): Promise<Policy[]> {
      const { rows } = await db.execute('SELECT * FROM policies ORDER BY expires_on LIMIT ?', [limit]);
      return rows.map(toPolicy);
    },
    async get(policyNumber: string): Promise<Policy | undefined> {
      const { rows } = await db.execute('SELECT * FROM policies WHERE policy_number = ?', [policyNumber]);
      return rows[0] ? toPolicy(rows[0]) : undefined;
    },
    /** Policies expiring between two dates (YYYY-MM-DD, both included). */
    async expiringBetween(fromDate: string, toDate: string): Promise<Policy[]> {
      const { rows } = await db.execute(
        'SELECT * FROM policies WHERE expires_on >= ? AND expires_on <= ? ORDER BY expires_on, policy_number',
        [fromDate, toDate],
      );
      return rows.map(toPolicy);
    },
    /** Policies expiring on or after a date (YYYY-MM-DD), soonest first. */
    async upcoming(fromDate: string, limit = 20): Promise<Policy[]> {
      const { rows } = await db.execute(
        'SELECT * FROM policies WHERE expires_on >= ? ORDER BY expires_on, policy_number LIMIT ?',
        [fromDate, limit],
      );
      return rows.map(toPolicy);
    },
    /** Returns true when a policy was deleted. */
    async remove(policyNumber: string): Promise<boolean> {
      const r = await db.execute('DELETE FROM policies WHERE policy_number = ?', [policyNumber]);
      return r.rowsAffected > 0;
    },
  };

  const reminders = {
    /**
     * Reserves one reminder (policy + expiry + days before). Returns false when it was already sent,
     * so two runs (or two servers) never send it twice.
     */
    async claim(policyNumber: string, expiresOn: string, daysBefore: number): Promise<boolean> {
      const r = await db.execute(
        `INSERT INTO policy_reminders (policy_number, expires_on, days_before, sent_at) VALUES (?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
        [policyNumber, expiresOn, daysBefore, now()],
      );
      return r.rowsAffected > 0;
    },
    /** Undoes a claim when sending failed, so the next run retries. */
    async release(policyNumber: string, expiresOn: string, daysBefore: number): Promise<void> {
      await db.execute(
        'DELETE FROM policy_reminders WHERE policy_number = ? AND expires_on = ? AND days_before = ?',
        [policyNumber, expiresOn, daysBefore],
      );
    },
    async countSince(since: number): Promise<number> {
      const { rows } = await db.execute('SELECT COUNT(*) AS n FROM policy_reminders WHERE sent_at >= ?', [since]);
      return Number(rows[0]?.n ?? 0);
    },
  };

  const media = {
    async save(m: { messageId: string; phone: string; mimeType: string; fileName?: string | null; data: Uint8Array }) {
      const buf = Buffer.from(m.data);
      await db.execute(
        `INSERT INTO media (message_id, phone, mime_type, file_name, size, data_base64, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (message_id) DO NOTHING`,
        [m.messageId, m.phone, m.mimeType, m.fileName ?? null, buf.length, buf.toString('base64'), now()],
      );
    },
    async get(messageId: string): Promise<MediaFile | undefined> {
      const { rows } = await db.execute('SELECT * FROM media WHERE message_id = ?', [messageId]);
      const r = rows[0];
      if (!r) return undefined;
      return {
        messageId: str(r.message_id),
        phone: str(r.phone),
        mimeType: str(r.mime_type),
        fileName: r.file_name === null || r.file_name === undefined ? null : String(r.file_name),
        size: Number(r.size ?? 0),
        data: Buffer.from(str(r.data_base64), 'base64'),
        createdAt: Number(r.created_at ?? 0),
      };
    },
    /** Message ids (of this phone) that have a stored file. */
    async idsForPhone(phone: string): Promise<string[]> {
      const { rows } = await db.execute('SELECT message_id FROM media WHERE phone = ?', [phone]);
      return rows.map((r) => str(r.message_id));
    },
  };

  /** Key/value store for the WhatsApp linked-device session (Baileys). */
  const waAuth = {
    async read(key: string): Promise<string | undefined> {
      const { rows } = await db.execute('SELECT value FROM wa_auth WHERE key = ?', [key]);
      return rows[0] ? str(rows[0].value) : undefined;
    },
    /** null deletes the key. */
    async write(key: string, value: string | null): Promise<void> {
      if (value === null) {
        await db.execute('DELETE FROM wa_auth WHERE key = ?', [key]);
        return;
      }
      await db.execute(
        `INSERT INTO wa_auth (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, value, now()],
      );
    },
    /** Forgets the whole session (next start shows a new QR). */
    async clear(): Promise<void> {
      await db.execute('DELETE FROM wa_auth');
    },
  };

  return { contacts, messages, cases, webhookLogs, policies, reminders, media, waAuth };
}

export type Repositories = ReturnType<typeof createRepositories>;
