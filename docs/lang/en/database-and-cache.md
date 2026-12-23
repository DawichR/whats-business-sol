# Database and cache

Both packages have **no runtime dependencies**: local SQLite comes with Node (`node:sqlite`), and Turso and Upstash are called over HTTP with `fetch`. Nothing to install or compile on macOS or Windows.

## Configuration

Turso is the default database for local development and the cloud, so everyone sees the same data. A local SQLite file remains available for working offline.

| Variable | Default (local and cloud) | Offline alternative |
| --- | --- | --- |
| `DATABASE_URL` | `libsql://whats-business-sol-dawich.aws-us-east-1.turso.io` | `file:./data/dev.db` (folder created automatically) |
| `DATABASE_AUTH_TOKEN` | Turso token (see below) | not needed |
| `UPSTASH_REDIS_REST_URL` | leave empty → in-memory cache | From the Upstash console |
| `UPSTASH_REDIS_REST_TOKEN` | leave empty | From the Upstash console |

Copy `.env.example` to `.env` and fill in what you need. `.env` is never committed.

### Turso database

| Setting | Value |
| --- | --- |
| Organization | `dawich` |
| Database | `whats-business-sol` |
| Region | AWS US East (Virginia) |
| URL | `libsql://whats-business-sol-dawich.aws-us-east-1.turso.io` |
| Dashboard | [app.turso.tech/dawich/databases/whats-business-sol](https://app.turso.tech/dawich/databases/whats-business-sol) |

Token: in the dashboard, **Create Token** → copy it into `DATABASE_AUTH_TOKEN` in your `.env`, and later into the hosting service's environment variables. Never commit it or paste it in issues or chats. Tables are created automatically the first time the app connects.

Tests never use Turso: they run against in-memory SQLite and a fake Turso server, so CI never touches real data.

## Database (`packages/db`)

```ts
import { openDatabase } from '@wbs/db';

const db = await openDatabase({ url: process.env.DATABASE_URL ?? 'file:./data/dev.db', authToken: process.env.DATABASE_AUTH_TOKEN });
const contact = await db.repos.contacts.touch('18095551234', 'Ana');
await db.repos.messages.add({ phone: contact.phone, direction: 'in', body: 'hola' });
```

`openDatabase` applies pending migrations on start. URL → driver: `file:…` or `:memory:` → SQLite file; `libsql://…` or `https://…` → Turso.

### Tables

| Table | Holds | Key columns |
| --- | --- | --- |
| `contacts` | One row per WhatsApp number | `phone` (PK), `name`, `created_at`, `last_seen_at` |
| `messages` | Every message in and out | `phone`, `direction` (`in`/`out`), `kind`, `body`, `wa_message_id`, `created_at` |
| `cases` | Quotes, renewals, claims, questions | `phone`, `reason`, `status` (`open`/`in_progress`/`closed`) |
| `webhook_logs` | Every webhook request | `received_at`, `channel`, `status_code`, `duration_ms`, `error` |
| `policies` | Policies for expiry reminders | `policy_number` (PK), `holder_name`, `phone`, `expires_on` (YYYY-MM-DD) |
| `schema_migrations` | Applied migration versions | `version`, `applied_at` |

Times are epoch milliseconds. To change the schema, **append** a migration to `packages/db/src/migrations.ts`; never edit one that already ran.

### Repositories

| Repository | Methods |
| --- | --- |
| `contacts` | `touch(phone, name?)`, `get(phone)`, `listRecent(limit?)` |
| `messages` | `add({...})`, `listByPhone(phone, limit?)`, `countSince(ms)` |
| `cases` | `open(phone, reason)`, `setStatus(id, status)`, `list({status?, limit?})`, `countOpenByReason()` |
| `webhookLogs` | `add({...})`, `listRecent(limit?)`, `countErrorsSince(ms)` |
| `policies` | `upsert(policy)`, `expiringOn(dates[])`, `list(limit?)` |

## Cache (`packages/cache`)

```ts
import { cacheKeys, cacheTtl, createCache } from '@wbs/cache';

const cache = createCache({ upstashUrl: process.env.UPSTASH_REDIS_REST_URL, upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN });
if (await cache.setIfAbsent(cacheKeys.processedMessage(id), 1, cacheTtl.processedMessage)) {
  // first time we see this message
}
```

Upstash is used only when both URL and token are set; otherwise an in-memory cache (TTL + least-recently-used eviction, lost on restart). Values are stored as JSON. Every key gets the `wbs:` prefix.

| Key | What | TTL |
| --- | --- | --- |
| `session:<phone>` | Conversation state | 12 h |
| `msg:<id>` | WhatsApp message already processed (Meta retries) | 24 h |
| `config` | Bot texts and settings | 5 min |
| `dashboard` | Back-office numbers | 1 min |

## Tests

`pnpm test` runs both packages against in-memory SQLite and fake HTTP servers for Turso and Upstash; no account is needed.
