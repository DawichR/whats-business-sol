# Workflow (GitHub flow + CI/CD)

## Requirements

| Tool | Version | Install |
| --- | --- | --- |
| Node.js | 24 (see `.nvmrc`), 22.18 minimum | [nodejs.org](https://nodejs.org) or `nvm install` |
| pnpm | 10.28 (pinned in `package.json`) | `corepack enable` |
| Git | any recent | — |

Same steps on macOS and Windows. No database or Docker needed.

## First time

```bash
git clone https://github.com/DawichR/whats-business-sol.git
cd whats-business-sol
corepack enable
pnpm install
pnpm check
```

After the first `pnpm install`, commit `pnpm-lock.yaml` so CI installs exactly the same versions.

## Daily flow

1. Update `main`: `git switch main && git pull`.
2. Create a branch: `git switch -c feat/short-name`.
3. Code and test: `pnpm test` (or `pnpm check` for everything).
4. Update `docs/lang/en/status.md`, `docs/lang/es/status.md` and `CHANGELOG.md`.
5. Push and open a pull request: `git push -u origin feat/short-name`.
6. CI runs on the pull request. Merge only when it is green.
7. Merging to `main` runs CI again and then **Deploy**.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm lint` | Biome lint |
| `pnpm format` | Format all files |
| `pnpm typecheck` | TypeScript in every package |
| `pnpm test` | Tests in every package (Node test runner) |
| `pnpm build` | Build every package that has a build |
| `pnpm check` | All of the above, like CI |

## CI (`.github/workflows/ci.yml`)

Runs on every pull request and on every push to `main`:

| Job | Checks |
| --- | --- |
| Docs | Same files in `docs/lang/en` and `docs/lang/es`; on pull requests (except Dependabot's), `status.md` updated in both languages if `apps/` or `packages/` changed |
| Lint, types, tests | Install, lint, type check, tests and build on Ubuntu and Windows (blocking) |
| Lint, types, tests (macOS, non-blocking) | Same on macOS, only on `main`, weekly (Mondays) and on demand. GitHub's free macOS runners are often queued for a long time, so this job never blocks a pull request |

The repository is public, so GitHub-hosted runners are free, macOS and Windows included.

## CD (`.github/workflows/deploy.yml`)

After CI passes on `main`, it calls the Render deploy hooks. Until the hooks exist it only prints a notice. Setup (once, phase 8):

1. In Render, create the services and copy each **Deploy Hook** URL (Settings → Deploy Hook).
2. In GitHub: **Settings → Secrets and variables → Actions → New repository secret**:
   - `RENDER_DEPLOY_HOOK_BOT`
   - `RENDER_DEPLOY_HOOK_ADMIN`
3. In Render, turn off **Auto-Deploy** so deploys only happen after CI passes.

It can also be run by hand: **Actions → Deploy → Run workflow**.

## Protect `main` (recommended, free)

GitHub → **Settings → Branches → Add branch ruleset** (or classic rule) for `main`:

- Require a pull request before merging.
- Require status checks to pass: `Docs (bilingual + status updated)` and the `Lint, types, tests` jobs for `ubuntu-latest` and `windows-latest` (not the macOS one).
- Block force pushes.

## Dependencies

Dependabot opens weekly pull requests for npm packages and GitHub Actions. They go through the same CI, except the `status.md` check. Major versions of `typescript` and `@types/node` are ignored: upgrade them on purpose in their own pull request (`@types/node` must match the Node major in `.nvmrc`).
