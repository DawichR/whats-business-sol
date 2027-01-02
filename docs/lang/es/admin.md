# Back-office (Next.js)

`apps/admin` es un panel web protegido con contraseña que lee la misma base de datos que el bot (Turso o SQLite local). El bot y el back-office son procesos separados; no se hablan entre sí directamente.

## Correrlo

```bash
# en .env (raíz del repo)
ADMIN_PASSWORD=una-contraseña-larga

pnpm dev:admin        # http://localhost:3001, se recarga con los cambios
pnpm start:admin      # compila y arranca en modo producción
```

Corre el bot al mismo tiempo en otra terminal (`pnpm start:bot`).

## Páginas

| Página | Qué muestra |
| --- | --- |
| Login | Formulario de contraseña y la animación 3D (escudo, llave que gira, auto, casa y corazón sobre un pedestal) |
| Inicio | Casos abiertos, mensajes en 24 h, clientes, pólizas que vencen en 30 días, recordatorios enviados en 7 días y errores en 24 h; casos recientes y próximos vencimientos |
| Conversaciones | Cada cliente con su último mensaje; al hacer clic se ve todo el historial estilo WhatsApp (con las fotos y documentos que envió), sus casos y un cuadro para **responder** |
| Casos | Filtro por estado; **Tomar** (en proceso), **Cerrar**, **Reabrir** |
| Pólizas | Agregar o actualizar una póliza (lo mismo que `/poliza`), lista con aviso de vencimiento, eliminar |
| Registros | Últimos 200 registros del webhook/socket con estado, duración y errores |
| Simulador (`/demo`, público) | Chat estilo WhatsApp en el navegador que corre el flujo real del bot sin WhatsApp: comparte el link para que el cliente pruebe como si fuera un cliente. Las conversaciones salen en Conversaciones como "Simulador ####-####" |
| WhatsApp | Estado de la conexión y número; el **QR para vincular** el número del bot (se actualiza solo); botón para vincular de nuevo |

Las respuestas que se escriben en el panel salen por la API del bot (`BOT_URL` + `BOT_API_TOKEN`), porque la sesión de WhatsApp vive en el proceso del bot. El agente también puede responder desde WhatsApp con `/r teléfono texto`. Los archivos que mandan los clientes se guardan en la tabla `media` (hasta 8 MB cada uno) y solo los ven administradores con sesión iniciada.

## Seguridad

- Se entra con `ADMIN_PASSWORD`. La cookie de sesión es un HMAC de la contraseña (y de `ADMIN_SESSION_SECRET` si está puesto): `httpOnly`, `sameSite=lax`, `secure` en producción, 7 días. Cambiar la contraseña o el secreto cierra la sesión de todos.
- Cada página y cada acción del servidor revisa la sesión.
- Se pide a los buscadores que no indexen el panel.

## Animación 3D

Hecha con **React Three Fiber** (renderizador de React para three.js) y utilidades de **drei** (`Float`, `RoundedBox`, `ContactShadows`, `Environment` + `Lightformer`, `OrbitControls`). Todas las formas se generan en código (`app/login/shield-scene.tsx`): no se descargan modelos, texturas ni archivos HDR. Solo se carga en el navegador (`next/dynamic` con `ssr: false`).

## Variables

| Variable | Obligatoria | Qué hace |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Sí | Contraseña para entrar |
| `ADMIN_SESSION_SECRET` | No | Secreto extra para la cookie de sesión |
| `BOT_URL`, `BOT_API_TOKEN` | Para responder y la página WhatsApp | Dónde está el bot y el token compartido de la API |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Las mismas del bot | El back-office lee la misma base |
| `BUSINESS_NAME` | No | Se muestra en el encabezado y el título |
| `REMINDER_TIMEZONE`, `REMINDER_DAYS` | No | Las fechas se muestran en esa zona; el calendario de recordatorios aparece en Pólizas |

`next.config.ts` carga el `.env` de la raíz del repo, así que las dos apps comparten el mismo archivo.
