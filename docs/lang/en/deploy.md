# Free hosting for the client trial

Everything runs on free plans:

| Piece | Where | Notes |
| --- | --- | --- |
| Bot (Baileys) | Render, free web service | Kept awake by a GitHub Actions ping every 5 min (`.github/workflows/keepalive.yml`); WhatsApp session stored in Turso |
| Back-office | Render, free web service | Sleeps when unused; the first visit after a pause takes about a minute |
| Database | Turso (already in use) | Same database for bot and back-office |

**Free hours.** Render gives 750 free instance hours per month per workspace. The bot awake all the time uses about 24 h a day; the back-office only uses hours while it is awake. For a one-week trial this is well within the limit. For a whole month, keep an eye on the usage page or move the back-office elsewhere.

## Before you start

- A Render account (sign in with GitHub, no card needed).
- Your Turso `DATABASE_URL` and `DATABASE_AUTH_TOKEN` (the same as in your `.env`).
- **The bot number**: ideally a spare SIM, not your personal number (Baileys is unofficial).
- **Stop the bot on your Mac** once the server is linked. Two bots on the same number would answer twice.

## Steps

1. In Render: **New → Blueprint**, pick the `whats-business-sol` repository. Render reads `render.yaml` and proposes two services: `joan-seguros-bot` and `joan-seguros-admin`.
2. Fill the variables it asks for:
   - Both services: `DATABASE_URL`, `DATABASE_AUTH_TOKEN`.
   - Bot: `AGENT_PHONE` (agent's WhatsApp, digits only; can be empty).
   - Back-office: `ADMIN_PASSWORD` (choose one) and `BOT_URL` = `https://joan-seguros-bot.onrender.com` (the bot's URL as shown in Render).
   - `BOT_API_TOKEN` and `ADMIN_SESSION_SECRET` are generated automatically.
3. **Apply**. The first build takes a few minutes.
4. Open the back-office URL (`https://joan-seguros-admin.onrender.com`), sign in, go to **WhatsApp** and scan the QR with the bot phone (WhatsApp → Settings → Linked devices → Link a device).
5. Write "hola" to the bot number from another phone. The menu comes back, and the conversation appears in the back-office.

New merges to `main` deploy automatically once CI passes (`autoDeployTrigger: checksPass`).

## Demo without a WhatsApp number

The back-office includes a public **web simulator** at `https://joan-seguros-admin.onrender.com/demo`: a WhatsApp-style chat that runs the real bot (menu, quotes, photos, cases, reminders) without any phone number. Send that link to the client to try it as a customer, and the panel link to see the other side. Simulated customers use numbers starting with 999, so nothing ever reaches a real WhatsApp.

If you do link a real number (even a personal one), set `ALLOWED_NUMBERS` on the bot to the numbers that may test it: everyone else is ignored.

## What to send the client

- The back-office URL and the password.
- The bot's WhatsApp number to test the menu.
- A note that the panel may take about a minute to open the first time each day (free plan).

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Back-office shows "No se pudo contactar al bot" | Check `BOT_URL` (no trailing path) and that the bot service is live. A sleeping bot wakes in ~1 minute. |
| WhatsApp page says "Sin vincular" after a while | WhatsApp unlinked the device (or the phone logged out). Press **Generar un QR nuevo** and scan again. |
| The bot answers twice | The bot is also running on your Mac with the same number: stop it. |
| The bot fell asleep (its logs start again after a gap, WhatsApp asks to reconnect) | Check the **Keep-alive** workflow runs in GitHub Actions. GitHub may delay scheduled runs; for extra safety add a free monitor (UptimeRobot or cron-job.org) on `https://joan-seguros-bot.onrender.com/health` every 5 min. |
| Render suspended the services | The month's 750 free hours ran out. They come back on the 1st, or move to a paid instance. |
