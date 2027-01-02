# Status

_Last updated: 2026-12-23_

## Current phase

Phases 1–5 done: skeleton, CI/CD, docs, menu flow, database, cache, and the WhatsApp bot with three interchangeable channels (Cloud API, Twilio, Baileys), tested end to end on WhatsApp through Baileys. Policy-expiry reminders and the Next.js back-office (phase 6) done. Free hosting on Render ready (`render.yaml`, [deploy.md](deploy.md)): reply from the panel, customer photos in the panel, WhatsApp QR in the panel, session in Turso.

## What exists

| Item | Where | How to use |
| --- | --- | --- |
| Monorepo (pnpm workspaces) | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | `pnpm install`, then `pnpm check` |
| Shared TypeScript config | `tsconfig.base.json` | Each package extends it |
| Lint and format (Biome) | `biome.json` | `pnpm lint`, `pnpm format` |
| Conversation flow | `packages/core/src/flow.ts` | `step(session, message)` returns replies, new session and agent notice |
| Bot texts (Spanish) | `packages/core/src/texts.ts` | Edit `defaultTexts`, or pass `texts` in options. Welcome menu: `menuText()` greets by `BUSINESS_NAME` with a motivational line (`BUSINESS_TAGLINE`), numbered options with emoji, "0" hint |
| Core tests (16) | `packages/core/test/` | `pnpm test` |
| Database (SQLite / Turso) | `packages/db` | `openDatabase({ url })`; see [database-and-cache.md](database-and-cache.md) |
| Schema migrations | `packages/db/src/migrations.ts` | Applied automatically on open; append new ones |
| Repositories | `packages/db/src/repositories.ts` | `contacts`, `messages`, `cases`, `webhookLogs`, `policies` |
| Database tests (18) | `packages/db/test/` | `pnpm test` (in-memory SQLite, fake Turso) |
| Cache (memory / Upstash) | `packages/cache` | `createCache(...)`, `cacheKeys`, `cacheTtl` |
| Cache tests (8) | `packages/cache/test/` | `pnpm test` (fake clock, fake Upstash) |
| Environment template | `.env.example` | Copy to `.env`; defaults to the Turso database |
| Turso database | `whats-business-sol`, AWS US East (Virginia) | Add your token to `.env`; see [database-and-cache.md](database-and-cache.md#turso-database) |
| CI | `.github/workflows/ci.yml` | Runs on every pull request and push to `main` |
| CD | `.github/workflows/deploy.yml` | Runs after CI passes on `main`; needs Render hook secrets |
| Docs checks | `scripts/check-docs-*.sh` | Run by CI; can be run locally with `bash` |
| Dependabot | `.github/dependabot.yml` | Weekly update pull requests |
| PR template | `.github/pull_request_template.md` | Filled in automatically on new pull requests |
| Contributor rules | `CLAUDE.md` | Read before changing code |
| Workflow guide | `docs/lang/en/workflow.md` | Setup, daily flow, CI/CD, protecting `main` |
| Changelog | `CHANGELOG.md` | Add entries under **Unreleased** |
| WhatsApp bot (webhook server) | `apps/bot` | `pnpm dev:bot`; see [bot.md](bot.md). Runs Node with `--use-system-ca` (works behind TLS-inspecting VPNs/proxies) |
| Bot configuration | `apps/bot/src/config.ts` | Env variables, validated at start |
| Bot tests (29) | `apps/bot/test/` | `pnpm test` (fake channel, real HTTP server, reminders) |
| Back-office | `apps/admin` (Next.js, React Three Fiber hero) | `pnpm dev:admin` → http://localhost:3001, needs `ADMIN_PASSWORD`; see [admin.md](admin.md) |
| Web simulator | `apps/admin/app/demo`, `apps/bot/src/simulator.ts`, `POST /api/simulate` | Public `/demo` page: try the real bot flow in the browser without WhatsApp |
| Allow-list | `ALLOWED_NUMBERS` (bot) | Only those numbers get answers |
| Back-office tests (3) | `apps/admin/test/` | `pnpm test` (session cookie, formatting) |
| Expiry reminders | `apps/bot/src/reminders.ts`, `packages/core/src/reminders.ts`, table `policy_reminders` | Agent registers policies with `/poliza`; sent 30, 7, 1 days before, 9-19 local; see [reminders.md](reminders.md) |
| WhatsApp channels | `packages/channels` | Cloud API and Twilio: channel (send) + webhook adapter (verify, parse); pick with `WHATSAPP_PROVIDER` |
| Channel tests (11) | `packages/channels/test/` | `pnpm test` (incl. Twilio's published signature example) |
| Baileys channel (unofficial) | `packages/channel-baileys` | `WHATSAPP_PROVIDER=baileys`, scan the QR; see [baileys-setup.md](baileys-setup.md). Session in `data/baileys-auth/` |
| Baileys tests (11) | `packages/channel-baileys/test/` | `pnpm test` (message parsing; no socket needed) |
| Back-office placeholder | `apps/admin` | README only; built in phase 6 |

## Next

1. Protect `main` (see [workflow.md](workflow.md#protect-main-recommended-free)).
2. Register a test policy with `/poliza` and check the reminder ([reminders.md](reminders.md)). The Meta route waits for the client's business portfolio; message templates for reminders come with it.
3. Deploy with the Render Blueprint and send the client the panel URL ([deploy.md](deploy.md)).

## Open items

- Client's expected monthly message volume (decides whether the official API stays free).
- Final hosting choice for production.
