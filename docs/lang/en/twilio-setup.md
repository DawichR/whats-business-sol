# WhatsApp through the Twilio Sandbox (fastest way to test)

No Facebook Page, business portfolio or Meta app needed. Free trial, no card. The bot code is the same; only `WHATSAPP_PROVIDER` changes.

| Limit | Value |
| --- | --- |
| Free trial | 100 WhatsApp messages, 30 days |
| Who can talk to the bot | Only phones that joined the sandbox |
| Joining expires | After 3 days; send the join code again |
| Sender | Your account's sandbox number (shown in the Console; e.g. `+1 737 250 8034`) |
| Recipients | The new Console allows **one active tester at a time**: test as the customer and leave `AGENT_PHONE` empty |

For production use the client's own number through Meta ([whatsapp-setup.md](whatsapp-setup.md)).

## 1. Create the account

1. Sign up at [twilio.com/try-twilio](https://www.twilio.com/try-twilio) and verify your email and phone.
2. In the Console home, copy **Account SID** and **Auth Token** into `.env` (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`). The Auth Token is a secret: never commit it.

## 2. Join the sandbox from your phone

1. Console → **Messaging → Overview → Try WhatsApp** (accept the sandbox terms the first time). In the classic Console: **Messaging → Try it out → Send a WhatsApp message**.
2. The page shows the sandbox number and a code like `join two-words`. From your WhatsApp, send that exact text to that number.
3. Do the same from the agent's phone (`AGENT_PHONE`) and from the client's phone.
4. Set `TWILIO_WHATSAPP_FROM=whatsapp:+<sandbox number>` with the number the Console shows (it varies by account).

## 3. Run the bot and connect the webhook

```bash
# .env
WHATSAPP_PROVIDER=twilio
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
AGENT_PHONE=1809...

pnpm dev:bot
cloudflared tunnel --url http://localhost:3000     # in another terminal
```

1. Copy the `https://….trycloudflare.com` address the tunnel prints.
2. Console → sandbox page → **Sandbox settings** → **When a message comes in**: `https://….trycloudflare.com/webhook`, method **POST** → **Save**.
3. Send "hola" to the sandbox number. The bot answers with the menu.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Bot logs `bad_signature` | The URL in Twilio must match exactly. Set `PUBLIC_URL=https://….trycloudflare.com` in `.env`. As a last resort for local tests only, `TWILIO_VALIDATE_SIGNATURE=false` |
| `Twilio 400 … can only send messages to phone numbers that have joined the Sandbox` | That phone has not joined, or its 3 days expired: send the join code again |
| Agent gets nothing | The agent's phone must also join the sandbox, and the new Console allows only one active tester |
| `self-signed certificate in certificate chain` | A VPN, proxy or antivirus inspects HTTPS. `pnpm dev:bot` already runs Node with `--use-system-ca`; never disable TLS checks |
| New tunnel address every run | Update the URL in Sandbox settings each time, or use a named Cloudflare tunnel |
