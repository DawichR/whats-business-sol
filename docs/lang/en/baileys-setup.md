# Quick test with Baileys (unofficial)

Baileys links the bot to a WhatsApp number the same way WhatsApp Web does: you scan a QR (or type a pairing code) once, and the bot then sends and receives messages over that session. No Meta, no Twilio, no tunnel and no webhook.

> **Warning.** Baileys is not an official WhatsApp API. WhatsApp can restrict or ban a number that behaves like a bot. Use a **spare number**, never the client's real business number. For production, use the Cloud API ([whatsapp-setup.md](whatsapp-setup.md)).

## What you need

- Two WhatsApp accounts: the **bot number** (spare SIM or a second WhatsApp Business account) and **your phone** to chat with it. A number can't chat with itself: messages you send to your own number are ignored.
- The repo installed (`pnpm install`).

## Steps

1. In `.env`:

   ```properties
   WHATSAPP_PROVIDER=baileys
   # Optional: link with an 8-character code instead of a QR (bot number, digits only)
   BAILEYS_PAIRING_PHONE=
   ```

   The Twilio and Meta variables can stay; they are ignored.

2. Start the bot:

   ```bash
   pnpm start:bot
   ```

   Use `start:bot`, not `dev:bot`, while linking: watch mode restarts on file changes and each restart drops the session and prints a new QR.

3. Link the bot number, on the phone that has the **bot number**:
   - **QR:** WhatsApp → Settings → Linked devices → Link a device, and scan the QR printed in the terminal.
   - **Pairing code** (when `BAILEYS_PAIRING_PHONE` is set): Linked devices → Link a device → Link with phone number instead, and type the code from the terminal.

4. The terminal logs `baileys_connected`. From **your phone**, write `hola` to the bot number. The menu comes back.

The session is saved in the database (table `wa_auth`), so next starts, restarts and redeploys reconnect without a QR. With `BAILEYS_AUTH_STORE=files` it is kept in `data/baileys-auth/` instead (git-ignored). Per-message keys of the linked number are not stored, and old chat history is not synced: a bot doesn't need them. The back-office **WhatsApp** page also shows the QR.

## Variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `BAILEYS_AUTH_DIR` | `data/baileys-auth` | Session folder. It is a login: never commit or share it. |
| `BAILEYS_PAIRING_PHONE` | empty | Bot number (digits) to get a pairing code instead of a QR. |

## How it works

- `packages/channel-baileys` opens the socket, turns each incoming message into the bot's `InboundMessage` and hands it to the same `bot.handle()` the webhook providers use. Groups, status updates and your own messages are ignored.
- Replies, agent notices and forwarded media go out through the same session.
- `/webhook` is disabled in this mode; `/health` still works. Each message is logged in `webhook_logs` with channel `baileys`.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `baileys_logged_out` | The device was unlinked from the phone. Delete `data/baileys-auth/` and start again to get a new QR. |
| `baileys_reconnecting` keeps repeating | Check the internet connection; a VPN or proxy can block WhatsApp's WebSocket. |
| QR expires before you scan it | A new QR is printed every few seconds; scan the latest one. |
| The QR disappears and a new one appears | Normal every ~20 s; scan the latest. If the log shows a restart, you are on `dev:bot`: use `pnpm start:bot`. |
| Nothing happens when you write | Make sure you write **from another number** to the bot number. |
