# Changelog

All notable changes are listed here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [SemVer](https://semver.org/).

## [Unreleased]

### Added

- Web simulator: public `/demo` page (WhatsApp-style, responsive) that runs the real bot flow without WhatsApp; simulated customers use 999 numbers, files included; `POST /api/simulate` in the bot.
- `ALLOWED_NUMBERS`: the bot answers only those numbers (plus agent and simulator).

### Fixed

- Bot slept on Render's free plan despite the self-ping: new `Keep-alive` GitHub Actions workflow pings `/health` every 5 minutes.

### Added

- Free hosting: `render.yaml` Blueprint (bot + back-office on Render free, deploy after CI), bot self-ping keep-alive, docs `deploy.md` (en/es).
- Baileys session stored in the database (`wa_auth`, migration 3) so redeploys keep WhatsApp linked; history sync off and per-message keys kept in memory only.
- Bot API for the back-office (`BOT_API_TOKEN`): status with QR, send, relink. Back-office reply box, WhatsApp page with the QR, customer photos and documents (`media` table, downloaded from Baileys, Cloud API or Twilio).

### Added

- Back-office `apps/admin` (Next.js): password login with a React Three Fiber hero (shield, orbiting key, insured items), dashboard, conversations with WhatsApp-style history, cases with status actions, policies CRUD, webhook logs. `contacts.listConversations` and `contacts.count` in `@wbs/db`. Docs `admin.md` (en/es).

### Added

- Policy-expiry reminders: hourly job sends each customer a reminder 30, 7 and 1 day before expiry (configurable, 9-19 local, once per stage, catches up after downtime, retries failures) and a summary to the agent. Agent commands `/poliza`, `/polizas`, `/borrar`. Migration 2 adds `policy_reminders`. Docs `reminders.md` (en/es).

### Added

- `BUSINESS_NAME` and `BUSINESS_TAGLINE`: the welcome greets by business name ("Bienvenido a …") with a motivational line.

### Changed

- Friendlier welcome menu: greeting, clearer option names with emoji numbers, and a reminder that "0" returns to the menu.

### Added

- Baileys channel (`packages/channel-baileys`, unofficial WhatsApp Web link for demos with a spare number): QR or pairing-code login, session in `data/baileys-auth/`, auto-reconnect, LID-aware replies, media forwarding to the agent; `WHATSAPP_PROVIDER=baileys`; docs `baileys-setup.md` (en/es).

### Fixed

- Bot runs Node with `--use-system-ca`, so HTTPS works behind VPNs, proxies and antivirus that inspect TLS; clear error when the database cannot be reached.
- `.npm/` ignored.

### Docs

- Twilio: sandbox number varies by account, one active tester in the new Console, certificate troubleshooting.

### Added

- Twilio WhatsApp channel (works with the free sandbox): send text/media, form webhook parser, `X-Twilio-Signature` check; `WHATSAPP_PROVIDER=cloud-api|twilio`; `PUBLIC_URL` for signatures behind tunnels; docs `twilio-setup.md` (en/es).

### Changed

- Bot server takes a provider `WebhookAdapter` (verify, parse, ack) instead of Cloud API specifics.

### Docs

- WhatsApp setup: prerequisites (Facebook Page, business portfolio `joanseguross`, adding the developer as admin).

### Added (phase 4)

- `apps/bot`: WhatsApp webhook server on Node's `http` (health, Meta verification, signed POST), menu flow with session in cache, history and cases in the database, agent notifications with forwarded media, agent commands `/r` and `/menu`, webhook logs; env validation; 13 tests.
- `packages/channels`: Cloud API channel (send text/media, mark read), webhook parser, signature check; 4 tests.
- Root scripts `dev:bot` and `start:bot`; docs `bot.md` (en/es).

### Changed

- Turso database `whats-business-sol` (AWS US East, Virginia) is now the default `DATABASE_URL` for local and cloud; SQLite file kept for offline work.

### Added (phase 3)

- `packages/db`: SQLite via built-in `node:sqlite` locally and Turso via its HTTP API, selected by `DATABASE_URL`; migrations (contacts, messages, cases, webhook logs, policies) and repositories; 13 tests.
- `packages/cache`: in-memory cache (TTL + LRU) or Upstash Redis via REST, selected by env; shared keys and TTLs; 8 tests.
- `.env.example`; docs `database-and-cache.md` (en/es).

### Changed

- GitHub Actions: `actions/checkout` v7, `actions/setup-node` v7, `pnpm/action-setup` v6.
- CI skips the `status.md` check on Dependabot pull requests.
- Dependabot ignores major updates of `typescript` and `@types/node`.

### Added

- `pnpm-lock.yaml`: CI now installs with `--frozen-lockfile` and caches pnpm downloads.
- Phase 1: pnpm monorepo skeleton (`apps/`, `packages/`), shared TypeScript config, Biome lint.
- `packages/core`: menu conversation flow (quotes, renewals, claims, questions, agent handoff, inactivity reset) with 11 tests.
- CI (`.github/workflows/ci.yml`): lint, type check, tests and build on Ubuntu and Windows for every pull request; macOS as a non-blocking job on `main`, weekly and on demand (free macOS runners are often unavailable); docs parity and status-updated checks.
- CD (`.github/workflows/deploy.yml`): triggers Render deploy hooks after CI passes on `main`.
- Dependabot for npm and GitHub Actions; pull request template.
- Workflow guide in `docs/lang/en/workflow.md` and `docs/lang/es/workflow.md`; `CLAUDE.md` contributor rules.

## [0.0.1] - 2026-12-23

### Added

- Bilingual documentation (`docs/lang/en`, `docs/lang/es`): status, architecture, bot flow, WhatsApp setup, free options, references.
