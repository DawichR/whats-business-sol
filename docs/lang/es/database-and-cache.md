# Base de datos y caché

Los dos paquetes **no tienen dependencias en tiempo de ejecución**: SQLite en local viene con Node (`node:sqlite`), y Turso y Upstash se llaman por HTTP con `fetch`. No hay nada que instalar ni compilar en macOS ni en Windows.

## Configuración

Turso es la base de datos por defecto, en desarrollo local y en la nube, así todos ven los mismos datos. El archivo SQLite local sigue disponible para trabajar sin conexión.

| Variable | Por defecto (local y nube) | Alternativa sin conexión |
| --- | --- | --- |
| `DATABASE_URL` | `libsql://whats-business-sol-dawich.aws-us-east-1.turso.io` | `file:./data/dev.db` (la carpeta se crea sola) |
| `DATABASE_AUTH_TOKEN` | Token de Turso (ver abajo) | no hace falta |
| `UPSTASH_REDIS_REST_URL` | vacío → caché en memoria | De la consola de Upstash |
| `UPSTASH_REDIS_REST_TOKEN` | vacío | De la consola de Upstash |

Copia `.env.example` a `.env` y completa lo que necesites. `.env` nunca se sube al repo.

### Base de datos en Turso

| Ajuste | Valor |
| --- | --- |
| Organización | `dawich` |
| Base de datos | `whats-business-sol` |
| Región | AWS US East (Virginia) |
| URL | `libsql://whats-business-sol-dawich.aws-us-east-1.turso.io` |
| Panel | [app.turso.tech/dawich/databases/whats-business-sol](https://app.turso.tech/dawich/databases/whats-business-sol) |

Token: en el panel, **Create Token** → cópialo en `DATABASE_AUTH_TOKEN` de tu `.env`, y más adelante en las variables de entorno del hospedaje. Nunca lo subas al repo ni lo pegues en issues o chats. Las tablas se crean solas la primera vez que la app se conecta.

Las pruebas nunca usan Turso: corren contra SQLite en memoria y un Turso simulado, así el CI nunca toca datos reales.

## Base de datos (`packages/db`)

```ts
import { openDatabase } from '@wbs/db';

const db = await openDatabase({ url: process.env.DATABASE_URL ?? 'file:./data/dev.db', authToken: process.env.DATABASE_AUTH_TOKEN });
const contact = await db.repos.contacts.touch('18095551234', 'Ana');
await db.repos.messages.add({ phone: contact.phone, direction: 'in', body: 'hola' });
```

`openDatabase` aplica las migraciones pendientes al arrancar. URL → driver: `file:…` o `:memory:` → archivo SQLite; `libsql://…` o `https://…` → Turso.

### Tablas

| Tabla | Qué guarda | Columnas clave |
| --- | --- | --- |
| `contacts` | Una fila por número de WhatsApp | `phone` (PK), `name`, `created_at`, `last_seen_at` |
| `messages` | Cada mensaje que entra y sale | `phone`, `direction` (`in`/`out`), `kind`, `body`, `wa_message_id`, `created_at` |
| `cases` | Cotizaciones, renovaciones, reclamos, consultas | `phone`, `reason`, `status` (`open`/`in_progress`/`closed`) |
| `webhook_logs` | Cada request del webhook | `received_at`, `channel`, `status_code`, `duration_ms`, `error` |
| `policies` | Pólizas para los recordatorios | `policy_number` (PK), `holder_name`, `phone`, `expires_on` (AAAA-MM-DD) |
| `schema_migrations` | Versiones de migración aplicadas | `version`, `applied_at` |

Las horas son milisegundos epoch. Para cambiar el esquema, **agrega** una migración al final de `packages/db/src/migrations.ts`; nunca edites una que ya corrió.

### Repositorios

| Repositorio | Métodos |
| --- | --- |
| `contacts` | `touch(phone, name?)`, `get(phone)`, `listRecent(limit?)` |
| `messages` | `add({...})`, `listByPhone(phone, limit?)`, `countSince(ms)` |
| `cases` | `open(phone, reason)`, `setStatus(id, status)`, `list({status?, limit?})`, `countOpenByReason()` |
| `webhookLogs` | `add({...})`, `listRecent(limit?)`, `countErrorsSince(ms)` |
| `policies` | `upsert(policy)`, `expiringOn(dates[])`, `list(limit?)` |

## Caché (`packages/cache`)

```ts
import { cacheKeys, cacheTtl, createCache } from '@wbs/cache';

const cache = createCache({ upstashUrl: process.env.UPSTASH_REDIS_REST_URL, upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN });
if (await cache.setIfAbsent(cacheKeys.processedMessage(id), 1, cacheTtl.processedMessage)) {
  // primera vez que vemos este mensaje
}
```

Upstash se usa solo cuando están la URL y el token; si no, un caché en memoria (con vencimiento y descarte del menos usado; se pierde al reiniciar). Los valores se guardan como JSON. Todas las claves llevan el prefijo `wbs:`.

| Clave | Qué guarda | Vencimiento |
| --- | --- | --- |
| `session:<phone>` | Estado de la conversación | 12 h |
| `msg:<id>` | Mensaje de WhatsApp ya procesado (Meta reintenta) | 24 h |
| `config` | Textos y configuración del bot | 5 min |
| `dashboard` | Números del back-office | 1 min |

## Pruebas

`pnpm test` prueba los dos paquetes contra SQLite en memoria y servidores HTTP falsos para Turso y Upstash; no hace falta ninguna cuenta.
