# Bot (`apps/bot`)

The bot is a small HTTP server that receives WhatsApp messages from Meta (Cloud API), Twilio or Baileys, chosen with `WHATSAPP_PROVIDER`, runs the menu flow, replies, stores everything in the database and hands cases to the agent. Node's built-in `http` module; no framework.

## Run it locally

```bash
cp .env.example .env     # first time; fill in the WhatsApp values and the Turso token
pnpm dev:bot             # restarts on every file change
```

Then expose it so Meta can reach it, in another terminal:

```bash
cloudflared tunnel --url http://localhost:3000   # or: ngrok http 3000
```

Use `https://<tunnel>/webhook` as the Callback URL in Meta ([whatsapp-setup.md](whatsapp-setup.md#5-webhook-for-our-bot)).

## Endpoints

| Method and path | What it does |
| --- | --- |
| `GET /health` | `{ ok, db, cache, channel }` |
| `GET /webhook` | Cloud API only. Meta's verification: echoes `hub.challenge` when `hub.verify_token` matches |
| `POST /webhook` | Incoming messages. Answers 200 at once, then processes. Every request is written to `webhook_logs` |

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `WHATSAPP_PROVIDER` | No | `cloud-api` (default), `twilio` ([twilio-setup.md](twilio-setup.md)) or `baileys` ([baileys-setup.md](baileys-setup.md)) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Yes for Twilio | Twilio Console → Account Info |
| `TWILIO_WHATSAPP_FROM` | No | Default `whatsapp:+14155238886` (sandbox) |
| `TWILIO_VALIDATE_SIGNATURE` | No | Default `true`. `false` only for local debugging |
| `PUBLIC_URL` | No | Public base URL behind a tunnel, for Twilio signatures |
| `WHATSAPP_TOKEN` | Yes for Cloud API | Temporary token (24 h) from API Setup, or a permanent system-user token |
| `WHATSAPP_PHONE_NUMBER_ID` | Yes for Cloud API | API Setup → Phone number ID |
| `WHATSAPP_VERIFY_TOKEN` | Yes for Cloud API | Any secret you choose; the same value goes in Meta's webhook form |
| `WHATSAPP_APP_SECRET` | In production | App settings → Basic → App secret. Enables the `X-Hub-Signature-256` check |
| `GRAPH_API_VERSION` | No | Default `v24.0` |
| `AGENT_PHONE` | No | Agent's WhatsApp, digits only. Receives new cases and can reply with commands |
| `BUSINESS_NAME` | No | Welcome says "Bienvenido a *name*" plus a motivational line; empty = generic greeting |
| `BUSINESS_TAGLINE` | No | Replaces the default motivational line |
| `INSTAGRAM_URL`, `FACEBOOK_URL` | No | Shown under the menu |
| `SESSION_RESET_HOURS` | No | Default 12 |
| `BOT_API_TOKEN` | No | Turns on the back-office API: `GET /api/status`, `POST /api/send` `{to, text}`, `POST /api/relink` (Bearer token) |
| `KEEPALIVE_URL` / `KEEPALIVE` | No | Self-ping every 10 min to stay awake on free hosts; defaults to Render's `RENDER_EXTERNAL_URL`; `KEEPALIVE=false` turns it off |
| `ALLOWED_NUMBERS` | No | Comma-separated numbers: only they (plus the agent and the simulator) get answers; others are ignored and not stored. Use it to test on a personal number |
| `SIMULATOR_ENABLED` | No | `false` turns off the web simulator (`POST /api/simulate`, needs `BOT_API_TOKEN`) |
| `BAILEYS_AUTH_STORE` | No | `db` (default: WhatsApp session in the database) or `files` (`BAILEYS_AUTH_DIR`) |
| `REMINDERS_ENABLED`, `REMINDER_DAYS`, `REMINDER_HOURS`, `REMINDER_TIMEZONE` | No | Expiry reminders; defaults `true`, `30,7,1`, `9-19`, `America/Santo_Domingo` ([reminders.md](reminders.md)) |
| `PORT` | No | Default 3000 |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Yes for Turso | See [database-and-cache.md](database-and-cache.md) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | No | Empty = in-memory cache |

The bot loads `.env` from the repo root when it exists. Missing or invalid values stop it at start with the full list.

## What happens with each message

1. Duplicate check by WhatsApp message id (Meta retries webhooks), 24 h in cache.
2. Mark as read, create or update the contact, store the incoming message.
3. Load the conversation state from cache, run the menu flow (`@wbs/core`), save the new state (12 h).
4. Send the replies and store them.
5. When the customer finishes sending their data, open a case (`cases` table) and notify the agent, forwarding photos and documents. Later messages from that customer go to the agent as follow-ups.

## Agent commands

The agent writes to the bot's number from the `AGENT_PHONE` WhatsApp:

| Command | Effect |
| --- | --- |
| `/r 18095551234 text` | Sends `text` to that customer (stored in their history) |
| `/menu 18095551234` | That customer sees the menu again on their next message |
| `/poliza 18095551234 AUTO-123 15/01/2027 Ana Pérez` | Registers a policy for expiry reminders ([reminders.md](reminders.md)) |
| `/polizas` | Next expiries |
| `/borrar AUTO-123` | Deletes a policy |
| any other `/…` | Shows the help |

WhatsApp only lets the bot write to someone who messaged it in the last 24 hours. The agent should send any message to the bot number once a day (for example "hola") so case notifications keep arriving.

## Tests

`pnpm test` covers the flow with a fake channel, in-memory SQLite and cache, and the real HTTP server on a random port (verification, signature check, invalid JSON, logging).
