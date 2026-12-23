# Arquitectura

Un monorepo en TypeScript con dos apps (bot y back-office) y un paquete por responsabilidad. Corre igual en macOS y Windows sin instalar base de datos, y se puede publicar gratis una semana para que el cliente lo pruebe.

## Principios

- **Puertos y adaptadores.** El flujo de conversación no conoce WhatsApp, la base de datos ni el caché. Cada uno es una interfaz con implementaciones intercambiables, así se escala cambiando un adaptador sin tocar el resto.
- **Un solo lenguaje.** TypeScript en todo (bot, back-office y paquetes compartidos).
- **Mismo código en local y en la nube.** Solo cambian las variables de entorno.

## Estructura

```text
whats-business-sol/
  apps/
    bot/        Servidor del webhook (Node http): recibe mensajes, ejecuta el flujo, pasa casos al agente
    admin/      Back-office (Next.js): panel, conversaciones, casos, logs, pólizas, QR de Baileys
  packages/
    core/       Dominio: menú, estados, casos. Sin dependencias externas, totalmente probado
    channels/   Adaptadores de WhatsApp: cloud-api (oficial) y baileys (no oficial)
    db/         Esquema, migraciones y repositorios (node:sqlite en local, Turso por HTTP)
    cache/      Caché en memoria (local) o Redis (Upstash, en la nube)
  docs/lang/en, docs/lang/es   Documentación bilingüe
  .github/workflows/           ci.yml y deploy.yml
  WORKFLOW.md   Cómo trabajar en el repo
  CHANGELOG.md  Qué cambió en cada versión
```

La configuración se valida al arrancar dentro de cada app (`apps/bot/src/config.ts`) y los logs son líneas JSON en la salida estándar; los paquetes `config` y `logger` se separarán solo si otra app los necesita.

## Tecnología por entorno

| Pieza | Local (macOS o Windows) | Nube gratis (semana del cliente) |
| --- | --- | --- |
| Bot | `pnpm dev` | Render, servicio web gratis |
| Back-office | `pnpm dev` | Render, segundo servicio web gratis |
| Base de datos | Turso (`whats-business-sol`), o un archivo SQLite sin conexión | Turso, plan gratis (la misma base) |
| Caché | En memoria | Upstash Redis, plan gratis |
| URL pública para Meta | Cloudflare Tunnel o ngrok | La URL de Render |
| Canal WhatsApp | Cloud API o Baileys | Cloud API (Baileys necesita conexión siempre activa) |

La base de datos habla SQLite en los dos lados: un archivo local con el módulo `node:sqlite` que trae Node, y Turso (SQLite alojado) por su API HTTP; solo cambia la URL de conexión. Sin ORM ni módulos nativos, así que no hay nada que compilar en macOS ni Windows. Detalles: [database-and-cache.md](database-and-cache.md).

## Qué guarda el caché

1. El estado de cada conversación, con vencimiento a las 12 horas de inactividad.
2. Los IDs de mensajes ya procesados, para no responder dos veces cuando Meta reintenta.
3. Los textos del menú y la configuración, para no leer la base de datos en cada mensaje.
4. Los números del panel del back-office, refrescados cada minuto.

## Back-office

- Acceso con usuario y contraseña definidos en la configuración.
- Panel: mensajes de hoy, casos abiertos por tipo, errores de las últimas 24 horas, estado del canal.
- Conversaciones: historial por cliente y respuesta manual desde el panel.
- Casos: cotizaciones, renovaciones, reclamos y consultas, con estado.
- Logs: cada request del webhook con su resultado y duración.
- Pólizas: carga de vencimientos para los recordatorios.
- Canal: QR para vincular Baileys y prueba de envío.

## Workflow y documentación viva

- `ci.yml`: en cada pull request corre lint, tipos, pruebas y build en Ubuntu y Windows; macOS corre sin bloquear en `main` y cada semana. Falla si cambia código sin actualizar `docs/lang/*/status.md`.
- `deploy.yml`: al fusionar en `main`, publica en Render.
- `status.md` (ambos idiomas): qué tiene la app, dónde está cada cosa y cómo usarla.
- `WORKFLOW.md`: ramas, commits, cómo correr, probar y publicar.
- `CLAUDE.md`: reglas para que cada cambio hecho con Claude actualice el estado y el changelog en ambos idiomas.

## Fases

1. Esqueleto del monorepo, docs y CI.
2. `core`: flujo del menú con pruebas.
3. `db` y `cache` con sus dos implementaciones.
4. Bot con el canal Cloud API.
5. Canal Baileys y QR en el back-office.
6. Back-office: acceso, panel, conversaciones, casos, logs.
7. Recordatorios de vencimiento.
8. Publicación en Render con Turso y Upstash.

## Límites de la nube gratis

- Render apaga el servicio gratis tras 15 minutos sin tráfico y tarda cerca de un minuto en volver. El primer mensaje tras una pausa llega con retraso; Meta reintenta el webhook.
- Render borra los archivos locales al reiniciar, por eso la base de datos va en Turso y no en un archivo.
- Dos servicios encendidos toda la semana usan unas 336 de las 750 horas gratis al mes de Render.
