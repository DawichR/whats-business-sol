# Status

_Last updated: 2026-12-23_

## Current phase

Phase 1 done (skeleton, CI/CD, docs) plus the core menu flow from phase 2. Next: `db` and `cache` packages (phase 3).

## What exists

| Item | Where | How to use |
| --- | --- | --- |
| Monorepo (pnpm workspaces) | `package.json`, `pnpm-workspace.yaml` | `pnpm install`, then `pnpm check` |
| Shared TypeScript config | `tsconfig.base.json` | Each package extends it |
| Lint and format (Biome) | `biome.json` | `pnpm lint`, `pnpm format` |
| Conversation flow | `packages/core/src/flow.ts` | `step(session, message)` returns replies, new session and agent notice |
| Bot texts (Spanish) | `packages/core/src/texts.ts` | Edit `defaultTexts`, or pass `texts` in options |
| Core tests (11) | `packages/core/test/flow.test.ts` | `pnpm test` |
| CI | `.github/workflows/ci.yml` | Runs on every pull request and push to `main` |
| CD | `.github/workflows/deploy.yml` | Runs after CI passes on `main`; needs Render hook secrets |
| Docs checks | `scripts/check-docs-*.sh` | Run by CI; can be run locally with `bash` |
| Dependabot | `.github/dependabot.yml` | Weekly update pull requests |
| PR template | `.github/pull_request_template.md` | Filled in automatically on new pull requests |
| Contributor rules | `CLAUDE.md` | Read before changing code |
| Workflow guide | `docs/lang/en/workflow.md` | Setup, daily flow, CI/CD, protecting `main` |
| Changelog | `CHANGELOG.md` | Add entries under **Unreleased** |
| App placeholders | `apps/bot`, `apps/admin` | README only; built in phases 4 and 6 |

## Next

1. Commit `pnpm-lock.yaml` after the first local `pnpm install`.
2. Protect `main` (see [workflow.md](workflow.md#protect-main-recommended-free)).
3. Phase 3: `packages/db` (Drizzle + SQLite/libSQL) and `packages/cache` (memory + Upstash).

## Open items

- Client's expected monthly message volume (decides whether the official API stays free).
- Final hosting choice for production.
