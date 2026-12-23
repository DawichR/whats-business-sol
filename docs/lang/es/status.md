# Estado

_Última actualización: 2026-12-23_

## Fase actual

Fases 1 a 3 terminadas: esqueleto, CI/CD, docs, flujo del menú, base de datos y caché. Siguiente: la app del bot con el canal Cloud API (fase 4).

## Qué existe

| Elemento | Dónde | Cómo usarlo |
| --- | --- | --- |
| Monorepo (pnpm workspaces) | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | `pnpm install` y luego `pnpm check` |
| Configuración de TypeScript compartida | `tsconfig.base.json` | Cada paquete la extiende |
| Lint y formato (Biome) | `biome.json` | `pnpm lint`, `pnpm format` |
| Flujo de conversación | `packages/core/src/flow.ts` | `step(session, message)` devuelve respuestas, nueva sesión y aviso al agente |
| Textos del bot (español) | `packages/core/src/texts.ts` | Edita `defaultTexts` o pasa `texts` en las opciones |
| Pruebas del core (11) | `packages/core/test/flow.test.ts` | `pnpm test` |
| Base de datos (SQLite / Turso) | `packages/db` | `openDatabase({ url })`; ver [database-and-cache.md](database-and-cache.md) |
| Migraciones del esquema | `packages/db/src/migrations.ts` | Se aplican solas al abrir; agrega nuevas al final |
| Repositorios | `packages/db/src/repositories.ts` | `contacts`, `messages`, `cases`, `webhookLogs`, `policies` |
| Pruebas de la base (13) | `packages/db/test/` | `pnpm test` (SQLite en memoria, Turso simulado) |
| Caché (memoria / Upstash) | `packages/cache` | `createCache(...)`, `cacheKeys`, `cacheTtl` |
| Pruebas del caché (8) | `packages/cache/test/` | `pnpm test` (reloj y Upstash simulados) |
| Plantilla de entorno | `.env.example` | Copiar a `.env`; apunta a la base de Turso |
| Base de datos en Turso | `whats-business-sol`, AWS US East (Virginia) | Agrega tu token en `.env`; ver [database-and-cache.md](database-and-cache.md#base-de-datos-en-turso) |
| CI | `.github/workflows/ci.yml` | Corre en cada pull request y push a `main` |
| CD | `.github/workflows/deploy.yml` | Corre cuando el CI pasa en `main`; necesita los secrets de Render |
| Chequeos de docs | `scripts/check-docs-*.sh` | Los corre el CI; en local con `bash` |
| Dependabot | `.github/dependabot.yml` | Pull requests semanales de actualización |
| Plantilla de PR | `.github/pull_request_template.md` | Se llena sola en cada pull request nuevo |
| Reglas para contribuir | `CLAUDE.md` | Leer antes de cambiar código |
| Guía de workflow | `docs/lang/es/workflow.md` | Instalación, flujo diario, CI/CD, proteger `main` |
| Changelog | `CHANGELOG.md` | Agregar entradas bajo **Unreleased** |
| Apps pendientes | `apps/bot`, `apps/admin` | Solo README; se construyen en las fases 4 y 6 |

## Siguiente

1. Proteger `main` (ver [workflow.md](workflow.md#proteger-main-recomendado-gratis)).
2. Fase 4: servidor del webhook en `apps/bot` con el canal Cloud API, usando `core`, `db` y `cache`.

## Pendientes

- Volumen de mensajes al mes que espera el cliente (decide si la API oficial sigue siendo gratis).
- Hospedaje definitivo para producción.
