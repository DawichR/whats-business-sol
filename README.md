# whats-business-sol

[![CI](https://github.com/DawichR/whats-business-sol/actions/workflows/ci.yml/badge.svg)](https://github.com/DawichR/whats-business-sol/actions/workflows/ci.yml)

WhatsApp automation for an insurance brokerage: a 24/7 menu bot (quotes, renewals, claims, other questions), handoff to a human agent, policy-expiry reminders, and a Next.js back-office to monitor every request.

> **Status:** phases 1–4 done — monorepo, CI/CD, menu flow, database, cache and the WhatsApp bot (Cloud API), all with tests. See [docs/lang/en/status.md](docs/lang/en/status.md).

## Documentation

All documentation lives in `docs/lang/<language>/` and exists in **English** and **Spanish** with the same file names.

| Topic | English | Español |
| --- | --- | --- |
| Index | [docs/lang/en/README.md](docs/lang/en/README.md) | [docs/lang/es/README.md](docs/lang/es/README.md) |
| Current status | [status.md](docs/lang/en/status.md) | [status.md](docs/lang/es/status.md) |
| Bot: run, endpoints, env, agent commands | [bot.md](docs/lang/en/bot.md) | [bot.md](docs/lang/es/bot.md) |
| Database and cache | [database-and-cache.md](docs/lang/en/database-and-cache.md) | [database-and-cache.md](docs/lang/es/database-and-cache.md) |
| Workflow, CI/CD | [workflow.md](docs/lang/en/workflow.md) | [workflow.md](docs/lang/es/workflow.md) |
| Architecture | [architecture.md](docs/lang/en/architecture.md) | [architecture.md](docs/lang/es/architecture.md) |
| Bot conversation flow | [bot-flow.md](docs/lang/en/bot-flow.md) | [bot-flow.md](docs/lang/es/bot-flow.md) |
| Free hosting (Render) | [deploy.md](docs/lang/en/deploy.md) | [deploy.md](docs/lang/es/deploy.md) |
| Back-office (Next.js) | [admin.md](docs/lang/en/admin.md) | [admin.md](docs/lang/es/admin.md) |
| Policy-expiry reminders | [reminders.md](docs/lang/en/reminders.md) | [reminders.md](docs/lang/es/reminders.md) |
| Quick test with Baileys (unofficial, spare number) | [baileys-setup.md](docs/lang/en/baileys-setup.md) | [baileys-setup.md](docs/lang/es/baileys-setup.md) |
| Quick test with the Twilio Sandbox | [twilio-setup.md](docs/lang/en/twilio-setup.md) | [twilio-setup.md](docs/lang/es/twilio-setup.md) |
| WhatsApp setup (Meta app, test number, webhook) | [whatsapp-setup.md](docs/lang/en/whatsapp-setup.md) | [whatsapp-setup.md](docs/lang/es/whatsapp-setup.md) |
| Free options (APIs and hosting) | [free-options.md](docs/lang/en/free-options.md) | [free-options.md](docs/lang/es/free-options.md) |
| References | [references.md](docs/lang/en/references.md) | [references.md](docs/lang/es/references.md) |

## Planned stack

TypeScript monorepo (pnpm workspaces): bot on Node's built-in HTTP server, Next.js back-office, SQLite (built-in `node:sqlite` locally → Turso over HTTP), in-memory cache → Upstash Redis, interchangeable WhatsApp channels (official Cloud API and unofficial Baileys). Runs on macOS and Windows with no database install.

## Documentation rule

Every change that adds or changes behaviour updates `status.md` **in both languages** in the same commit. CI enforces it. See [docs/README.md](docs/README.md) and [CLAUDE.md](CLAUDE.md).

## Quick start

```bash
corepack enable
pnpm install
pnpm check   # lint, types, tests, build
cp .env.example .env && pnpm dev:bot   # run the bot
```
