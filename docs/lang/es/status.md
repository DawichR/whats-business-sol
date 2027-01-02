# Estado

_Última actualización: 2026-12-23_

## Fase actual

Fases 1 a 5 terminadas: esqueleto, CI/CD, docs, flujo del menú, base de datos, caché y el bot de WhatsApp con tres canales intercambiables (Cloud API, Twilio, Baileys), probado de punta a punta en WhatsApp vía Baileys. Recordatorios de vencimiento y back-office en Next.js (fase 6) listos. Hospedaje gratis en Render listo (`render.yaml`, [deploy.md](deploy.md)): responder desde el panel, fotos de los clientes en el panel, QR de WhatsApp en el panel, sesión en Turso.

## Qué existe

| Elemento | Dónde | Cómo usarlo |
| --- | --- | --- |
| Monorepo (pnpm workspaces) | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | `pnpm install` y luego `pnpm check` |
| Configuración de TypeScript compartida | `tsconfig.base.json` | Cada paquete la extiende |
| Lint y formato (Biome) | `biome.json` | `pnpm lint`, `pnpm format` |
| Flujo de conversación | `packages/core/src/flow.ts` | `step(session, message)` devuelve respuestas, nueva sesión y aviso al agente |
| Textos del bot (español) | `packages/core/src/texts.ts` | Edita `defaultTexts` o pasa `texts` en las opciones. Menú de bienvenida: `menuText()` saluda con `BUSINESS_NAME` y una frase motivadora (`BUSINESS_TAGLINE`), opciones numeradas con emoji y aviso del "0" |
| Pruebas del core (16) | `packages/core/test/` | `pnpm test` |
| Base de datos (SQLite / Turso) | `packages/db` | `openDatabase({ url })`; ver [database-and-cache.md](database-and-cache.md) |
| Migraciones del esquema | `packages/db/src/migrations.ts` | Se aplican solas al abrir; agrega nuevas al final |
| Repositorios | `packages/db/src/repositories.ts` | `contacts`, `messages`, `cases`, `webhookLogs`, `policies` |
| Pruebas de la base (18) | `packages/db/test/` | `pnpm test` (SQLite en memoria, Turso simulado) |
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
| Bot de WhatsApp (servidor del webhook) | `apps/bot` | `pnpm dev:bot`; ver [bot.md](bot.md). Corre Node con `--use-system-ca` (funciona detrás de VPN/proxy que inspeccionan TLS) |
| Configuración del bot | `apps/bot/src/config.ts` | Variables de entorno, validadas al arrancar |
| Pruebas del bot (29) | `apps/bot/test/` | `pnpm test` (canal simulado, servidor HTTP real, recordatorios) |
| Back-office | `apps/admin` (Next.js, animación con React Three Fiber) | `pnpm dev:admin` → http://localhost:3001, requiere `ADMIN_PASSWORD`; ver [admin.md](admin.md) |
| Simulador web | `apps/admin/app/demo`, `apps/bot/src/simulator.ts`, `POST /api/simulate` | Página pública `/demo`: probar el flujo real del bot en el navegador sin WhatsApp |
| Lista blanca | `ALLOWED_NUMBERS` (bot) | Solo esos números reciben respuesta |
| Pruebas del back-office (3) | `apps/admin/test/` | `pnpm test` (cookie de sesión, formato) |
| Recordatorios de vencimiento | `apps/bot/src/reminders.ts`, `packages/core/src/reminders.ts`, tabla `policy_reminders` | El agente registra pólizas con `/poliza`; se envían 30, 7 y 1 día antes, de 9 a 19 hora local; ver [reminders.md](reminders.md) |
| Canales de WhatsApp | `packages/channels` | Cloud API y Twilio: canal (enviar) + adaptador de webhook (verificar, leer); se elige con `WHATSAPP_PROVIDER` |
| Pruebas de los canales (11) | `packages/channels/test/` | `pnpm test` (incluye el ejemplo de firma publicado por Twilio) |
| Canal Baileys (no oficial) | `packages/channel-baileys` | `WHATSAPP_PROVIDER=baileys` y escanear el QR; ver [baileys-setup.md](baileys-setup.md). Sesión en `data/baileys-auth/` |
| Pruebas de Baileys (11) | `packages/channel-baileys/test/` | `pnpm test` (lectura de mensajes; no necesita conexión) |
| Back-office pendiente | `apps/admin` | Solo README; se construye en la fase 6 |

## Siguiente

1. Proteger `main` (ver [workflow.md](workflow.md#proteger-main-recomendado-gratis)).
2. Registrar una póliza de prueba con `/poliza` y ver el recordatorio ([reminders.md](reminders.md)). La ruta de Meta espera el portfolio comercial del cliente; las plantillas para recordatorios llegan con ella.
3. Desplegar con el Blueprint de Render y mandarle al cliente la URL del panel ([deploy.md](deploy.md)).

## Pendientes

- Volumen de mensajes al mes que espera el cliente (decide si la API oficial sigue siendo gratis).
- Hospedaje definitivo para producción.
