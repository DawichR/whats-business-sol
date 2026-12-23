# Rules for working in this repo

## Always

1. Work on a branch (`feat/…`, `fix/…`, `docs/…`), never directly on `main`. Open a pull request.
2. Every change to `apps/` or `packages/` updates **both** `docs/lang/en/status.md` and `docs/lang/es/status.md` (what exists, where, how to use it). CI fails otherwise.
3. Every new or changed document exists in **both** `docs/lang/en/` and `docs/lang/es/` with the same file name. CI fails otherwise.
4. Add an entry to `CHANGELOG.md` under **Unreleased**.
5. Run `pnpm check` (lint, types, tests, build) before pushing.

## Code

- TypeScript everywhere; Node runs `.ts` directly (type stripping), so use only erasable syntax: no `enum`, no `namespace`, no constructor parameter properties.
- Relative imports include the `.ts` extension.
- `packages/core` has no runtime dependencies and no I/O. WhatsApp, database and cache live behind interfaces in their own packages.
- Customer-facing texts are Spanish; code, comments, README and commit messages are English.

## Layout

See `docs/lang/en/architecture.md`.
