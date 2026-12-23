# whats-business-sol

WhatsApp automation for an insurance brokerage: a 24/7 menu bot (quotes, renewals, claims, other questions), handoff to a human agent, policy-expiry reminders, and a Next.js back-office to monitor every request.

> **Status:** planning. The architecture is approved-pending; no application code yet. See [docs/lang/en/status.md](docs/lang/en/status.md).

## Documentation

All documentation lives in `docs/lang/<language>/` and exists in **English** and **Spanish** with the same file names.

| Topic | English | Español |
| --- | --- | --- |
| Index | [docs/lang/en/README.md](docs/lang/en/README.md) | [docs/lang/es/README.md](docs/lang/es/README.md) |
| Current status | [status.md](docs/lang/en/status.md) | [status.md](docs/lang/es/status.md) |
| Architecture | [architecture.md](docs/lang/en/architecture.md) | [architecture.md](docs/lang/es/architecture.md) |
| Bot conversation flow | [bot-flow.md](docs/lang/en/bot-flow.md) | [bot-flow.md](docs/lang/es/bot-flow.md) |
| WhatsApp setup (Meta app, test number, webhook) | [whatsapp-setup.md](docs/lang/en/whatsapp-setup.md) | [whatsapp-setup.md](docs/lang/es/whatsapp-setup.md) |
| Free options (APIs and hosting) | [free-options.md](docs/lang/en/free-options.md) | [free-options.md](docs/lang/es/free-options.md) |
| References | [references.md](docs/lang/en/references.md) | [references.md](docs/lang/es/references.md) |

## Planned stack

TypeScript monorepo (pnpm workspaces): Fastify bot, Next.js back-office, SQLite/libSQL with Drizzle (local file → Turso), in-memory cache → Upstash Redis, interchangeable WhatsApp channels (official Cloud API and unofficial Baileys). Runs on macOS and Windows with no database install.

## Documentation rule

Every change that adds or changes behaviour updates `status.md` **in both languages** in the same commit. See [docs/README.md](docs/README.md).
