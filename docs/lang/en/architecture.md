# Architecture

A TypeScript monorepo with two apps (bot and back-office) and one package per responsibility. It runs the same on macOS and Windows with no database install, and can be published for free for a one-week client trial.

## Principles

- **Ports and adapters.** The conversation flow does not know about WhatsApp, the database or the cache. Each is an interface with interchangeable implementations, so the system scales by swapping an adapter without touching the rest.
- **One language.** TypeScript end to end (bot, back-office, shared packages).
- **Same code locally and in the cloud.** Only environment variables change.

## Layout

```text
whats-business-sol/
  apps/
    bot/        Webhook server (Node http): receives messages, runs the flow, hands cases to the agent
    admin/      Back-office (Next.js): dashboard, conversations, cases, logs, policies, Baileys QR
  packages/
    core/       Domain: menu, states, cases. No external dependencies, fully tested
    channels/   WhatsApp adapters: cloud-api (official) and baileys (unofficial)
    db/         Schema, migrations and repositories (node:sqlite locally, Turso over HTTP)
    cache/      In-memory cache (local) or Redis (Upstash, cloud)
  docs/lang/en, docs/lang/es   Bilingual documentation
  .github/workflows/           ci.yml and deploy.yml
  WORKFLOW.md   How to work in the repo
  CHANGELOG.md  What changed in each version
```

Configuration is validated at startup inside each app (`apps/bot/src/config.ts`) and logs are JSON lines on stdout; separate `config` and `logger` packages will be extracted only if a second app needs them.

## Stack per environment

| Piece | Local (macOS or Windows) | Free cloud (client trial week) |
| --- | --- | --- |
| Bot | `pnpm dev` | Render free web service |
| Back-office | `pnpm dev` | Render, second free web service |
| Database | Turso (`whats-business-sol`), or a SQLite file offline | Turso free plan (same database) |
| Cache | In memory | Upstash Redis free plan |
| Public URL for Meta | Cloudflare Tunnel or ngrok | The Render URL |
| WhatsApp channel | Cloud API or Baileys | Cloud API (Baileys needs an always-on connection) |

The database speaks SQLite in both places: a local file through Node's built-in `node:sqlite`, and Turso (hosted SQLite) through its HTTP API; only the connection URL changes. No ORM and no native modules, so nothing to compile on macOS or Windows. Details: [database-and-cache.md](database-and-cache.md).

## What the cache holds

1. Each conversation's state, expiring after 12 hours of inactivity.
2. IDs of messages already processed, so Meta retries are not answered twice.
3. Menu texts and configuration, so the database is not read on every message.
4. Back-office dashboard numbers, refreshed every minute.

## Back-office

- Login with a user and password set in configuration.
- Dashboard: today's messages, open cases by type, errors in the last 24 hours, channel status.
- Conversations: history per customer and manual reply from the panel.
- Cases: quotes, renewals, claims and questions, with status.
- Logs: every webhook request with its result and duration.
- Policies: upload expiry dates for reminders.
- Channel: QR to link Baileys and a send test.

## Workflow and living documentation

- `ci.yml`: on every pull request runs lint, type check, tests and build on Ubuntu and Windows; macOS runs non-blocking on `main` and weekly. Fails if code changes without updating `docs/lang/*/status.md`.
- `deploy.yml`: on merge to `main`, deploys to Render.
- `status.md` (both languages): what the app has, where each thing is and how to use it.
- `WORKFLOW.md`: branches, commits, how to run, test and publish.
- `CLAUDE.md`: rules so every change made with Claude updates status and changelog in both languages.

## Phases

1. Monorepo skeleton, docs and CI.
2. `core`: menu flow with tests.
3. `db` and `cache` with both implementations.
4. Bot with the Cloud API channel.
5. Baileys channel and QR in the back-office.
6. Back-office: login, dashboard, conversations, cases, logs.
7. Expiry reminders.
8. Deploy to Render with Turso and Upstash.

## Free-cloud limits

- Render stops a free service after 15 minutes without traffic and takes about a minute to come back. The first message after a pause is delayed; Meta retries the webhook.
- Render deletes local files on restart, so the database lives in Turso, not in a file.
- Two services running all week use about 336 of Render's 750 free hours per month.
