# Estado

_Última actualización: 2026-12-23_

## Fase actual

Fase 1 terminada (esqueleto, CI/CD, docs) más el flujo del menú de la fase 2. Siguiente: paquetes `db` y `cache` (fase 3).

## Qué existe

| Elemento | Dónde | Cómo usarlo |
| --- | --- | --- |
| Monorepo (pnpm workspaces) | `package.json`, `pnpm-workspace.yaml` | `pnpm install` y luego `pnpm check` |
| Configuración de TypeScript compartida | `tsconfig.base.json` | Cada paquete la extiende |
| Lint y formato (Biome) | `biome.json` | `pnpm lint`, `pnpm format` |
| Flujo de conversación | `packages/core/src/flow.ts` | `step(session, message)` devuelve respuestas, nueva sesión y aviso al agente |
| Textos del bot (español) | `packages/core/src/texts.ts` | Edita `defaultTexts` o pasa `texts` en las opciones |
| Pruebas del core (11) | `packages/core/test/flow.test.ts` | `pnpm test` |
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

1. Hacer commit de `pnpm-lock.yaml` después del primer `pnpm install` en local.
2. Proteger `main` (ver [workflow.md](workflow.md#proteger-main-recomendado-gratis)).
3. Fase 3: `packages/db` (Drizzle + SQLite/libSQL) y `packages/cache` (memoria + Upstash).

## Pendientes

- Volumen de mensajes al mes que espera el cliente (decide si la API oficial sigue siendo gratis).
- Hospedaje definitivo para producción.
