# Bot (`apps/bot`)

El bot es un servidor HTTP pequeño que recibe los mensajes de WhatsApp desde Meta (Cloud API), Twilio o Baileys, según `WHATSAPP_PROVIDER`, ejecuta el flujo del menú, responde, guarda todo en la base de datos y le pasa los casos al agente. Usa el módulo `http` que trae Node; sin framework.

## Correrlo en local

```bash
cp .env.example .env     # la primera vez; completa los datos de WhatsApp y el token de Turso
pnpm dev:bot             # se reinicia con cada cambio
```

Después exponlo para que Meta lo alcance, en otra terminal:

```bash
cloudflared tunnel --url http://localhost:3000   # o: ngrok http 3000
```

Usa `https://<tunel>/webhook` como Callback URL en Meta ([whatsapp-setup.md](whatsapp-setup.md#5-webhook-de-nuestro-bot)).

## Endpoints

| Método y ruta | Qué hace |
| --- | --- |
| `GET /health` | `{ ok, db, cache, channel }` |
| `GET /webhook` | Solo Cloud API. Verificación de Meta: devuelve `hub.challenge` si `hub.verify_token` coincide |
| `POST /webhook` | Mensajes entrantes. Responde 200 al instante y luego procesa. Cada request queda en `webhook_logs` |

## Variables de entorno

| Variable | Obligatoria | Notas |
| --- | --- | --- |
| `WHATSAPP_PROVIDER` | No | `cloud-api` (por defecto), `twilio` ([twilio-setup.md](twilio-setup.md)) o `baileys` ([baileys-setup.md](baileys-setup.md)) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Sí para Twilio | Twilio Console → Account Info |
| `TWILIO_WHATSAPP_FROM` | No | Por defecto `whatsapp:+14155238886` (sandbox) |
| `TWILIO_VALIDATE_SIGNATURE` | No | Por defecto `true`. `false` solo para depurar en local |
| `PUBLIC_URL` | No | URL pública base detrás de un túnel, para las firmas de Twilio |
| `WHATSAPP_TOKEN` | Sí para Cloud API | Token temporal (24 h) de API Setup, o uno permanente de usuario del sistema |
| `WHATSAPP_PHONE_NUMBER_ID` | Sí para Cloud API | API Setup → Phone number ID |
| `WHATSAPP_VERIFY_TOKEN` | Sí para Cloud API | Un secreto que tú eliges; el mismo valor va en el formulario del webhook de Meta |
| `WHATSAPP_APP_SECRET` | En producción | App settings → Basic → App secret. Activa la validación de `X-Hub-Signature-256` |
| `GRAPH_API_VERSION` | No | Por defecto `v24.0` |
| `AGENT_PHONE` | No | WhatsApp del agente, solo dígitos. Recibe los casos nuevos y puede responder con comandos |
| `BUSINESS_NAME` | No | El saludo dice "Bienvenido a *nombre*" más una frase motivadora; vacío = saludo genérico |
| `BUSINESS_TAGLINE` | No | Reemplaza la frase motivadora por defecto |
| `INSTAGRAM_URL`, `FACEBOOK_URL` | No | Se muestran debajo del menú |
| `SESSION_RESET_HOURS` | No | Por defecto 12 |
| `BOT_API_TOKEN` | No | Activa la API para el back-office: `GET /api/status`, `POST /api/send` `{to, text}`, `POST /api/relink` (token Bearer) |
| `KEEPALIVE_URL` / `KEEPALIVE` | No | Ping a sí mismo cada 10 min para no dormirse en hosts gratis; por defecto usa `RENDER_EXTERNAL_URL` de Render; `KEEPALIVE=false` lo apaga |
| `ALLOWED_NUMBERS` | No | Números separados por comas: solo ellos (más el agente y el simulador) reciben respuesta; los demás se ignoran y no se guardan. Sirve para probar con un número personal |
| `SIMULATOR_ENABLED` | No | `false` apaga el simulador web (`POST /api/simulate`, requiere `BOT_API_TOKEN`) |
| `BAILEYS_AUTH_STORE` | No | `db` (por defecto: sesión de WhatsApp en la base) o `files` (`BAILEYS_AUTH_DIR`) |
| `REMINDERS_ENABLED`, `REMINDER_DAYS`, `REMINDER_HOURS`, `REMINDER_TIMEZONE` | No | Recordatorios de vencimiento; por defecto `true`, `30,7,1`, `9-19`, `America/Santo_Domingo` ([reminders.md](reminders.md)) |
| `PORT` | No | Por defecto 3000 |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Sí para Turso | Ver [database-and-cache.md](database-and-cache.md) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | No | Vacías = caché en memoria |

El bot carga el `.env` de la raíz del repo si existe. Si falta algo o está mal, no arranca y muestra la lista completa.

## Qué pasa con cada mensaje

1. Revisa si es duplicado por el id del mensaje de WhatsApp (Meta reintenta), 24 h en caché.
2. Lo marca como leído, crea o actualiza el contacto y guarda el mensaje entrante.
3. Carga el estado de la conversación del caché, ejecuta el flujo del menú (`@wbs/core`) y guarda el nuevo estado (12 h).
4. Envía las respuestas y las guarda.
5. Cuando el cliente termina de mandar sus datos, abre un caso (tabla `cases`) y avisa al agente, reenviándole fotos y documentos. Los mensajes siguientes de ese cliente le llegan al agente como seguimiento.

## Comandos del agente

El agente le escribe al número del bot desde el WhatsApp de `AGENT_PHONE`:

| Comando | Efecto |
| --- | --- |
| `/r 18095551234 texto` | Le envía `texto` a ese cliente (queda en su historial) |
| `/menu 18095551234` | Ese cliente vuelve a ver el menú en su próximo mensaje |
| `/poliza 18095551234 AUTO-123 15/01/2027 Ana Pérez` | Registra una póliza para recordarle el vencimiento ([reminders.md](reminders.md)) |
| `/polizas` | Próximos vencimientos |
| `/borrar AUTO-123` | Elimina una póliza |
| cualquier otro `/…` | Muestra la ayuda |

WhatsApp solo deja que el bot le escriba a alguien que le escribió en las últimas 24 horas. El agente debe mandarle cualquier mensaje al número del bot una vez al día (por ejemplo "hola") para seguir recibiendo los avisos de casos.

## Pruebas

`pnpm test` cubre el flujo con un canal simulado, SQLite y caché en memoria, y el servidor HTTP real en un puerto aleatorio (verificación, firma, JSON inválido, logs).
