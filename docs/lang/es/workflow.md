# Workflow (GitHub flow + CI/CD)

## Requisitos

| Herramienta | Versión | Instalación |
| --- | --- | --- |
| Node.js | 24 (ver `.nvmrc`), mínimo 22.18 | [nodejs.org](https://nodejs.org) o `nvm install` |
| pnpm | 10.28 (fijada en `package.json`) | `corepack enable` |
| Git | cualquiera reciente | — |

Los mismos pasos en macOS y Windows. No hace falta base de datos ni Docker.

## Primera vez

```bash
git clone https://github.com/DawichR/whats-business-sol.git
cd whats-business-sol
corepack enable
pnpm install
pnpm check
```

Después del primer `pnpm install`, haz commit de `pnpm-lock.yaml` para que el CI instale exactamente las mismas versiones.

## Flujo diario

1. Actualiza `main`: `git switch main && git pull`.
2. Crea una rama: `git switch -c feat/nombre-corto`.
3. Programa y prueba: `pnpm test` (o `pnpm check` para todo).
4. Actualiza `docs/lang/en/status.md`, `docs/lang/es/status.md` y `CHANGELOG.md`.
5. Sube la rama y abre un pull request: `git push -u origin feat/nombre-corto`.
6. El CI corre en el pull request. Fusiona solo cuando esté en verde.
7. Al fusionar en `main` corre el CI otra vez y luego **Deploy**.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm lint` | Lint con Biome |
| `pnpm format` | Formatea todos los archivos |
| `pnpm typecheck` | TypeScript en cada paquete |
| `pnpm test` | Pruebas en cada paquete (test runner de Node) |
| `pnpm build` | Build de cada paquete que lo tenga |
| `pnpm check` | Todo lo anterior, igual que el CI |

## CI (`.github/workflows/ci.yml`)

Corre en cada pull request y en cada push a `main`:

| Job | Qué revisa |
| --- | --- |
| Docs | Mismos archivos en `docs/lang/en` y `docs/lang/es`; en pull requests (salvo los de Dependabot), que `status.md` se haya actualizado en ambos idiomas si cambió `apps/` o `packages/` |
| Lint, types, tests | Instalación, lint, tipos, pruebas y build en Ubuntu y Windows (bloqueante) |
| Lint, types, tests (macOS, no bloqueante) | Lo mismo en macOS, solo en `main`, cada semana (lunes) y a mano. Los runners gratis de macOS de GitHub suelen quedarse mucho tiempo en cola, así que este job nunca bloquea un pull request |

El repositorio es público, así que los runners de GitHub son gratis, incluidos macOS y Windows.

## CD (`.github/workflows/deploy.yml`)

Cuando el CI pasa en `main`, llama a los deploy hooks de Render. Mientras no existan, solo muestra un aviso. Configuración (una vez, fase 8):

1. En Render, crea los servicios y copia la URL de cada **Deploy Hook** (Settings → Deploy Hook).
2. En GitHub: **Settings → Secrets and variables → Actions → New repository secret**:
   - `RENDER_DEPLOY_HOOK_BOT`
   - `RENDER_DEPLOY_HOOK_ADMIN`
3. En Render, apaga **Auto-Deploy** para que solo se publique cuando el CI pasa.

También se puede correr a mano: **Actions → Deploy → Run workflow**.

## Proteger `main` (recomendado, gratis)

GitHub → **Settings → Branches → Add branch ruleset** (o regla clásica) para `main`:

- Exigir pull request antes de fusionar.
- Exigir que pasen los checks: `Docs (bilingual + status updated)` y los jobs `Lint, types, tests` de `ubuntu-latest` y `windows-latest` (no el de macOS).
- Bloquear force push.

## Dependencias

Dependabot abre pull requests semanales para paquetes npm y GitHub Actions. Pasan por el mismo CI, salvo el chequeo de `status.md`. Las versiones mayores de `typescript` y `@types/node` se ignoran: se suben a propósito en su propio pull request (`@types/node` debe coincidir con la versión mayor de Node en `.nvmrc`).
