# Free options for testing and the client demo

_Checked: 2026-12-23. Free tiers change often; re-check the linked pages before relying on a limit._

**Recommendation:** use Meta's test number. It is official, needs no card and does not charge messages; add the client's WhatsApp as one of the 5 allowed recipients.

## WhatsApp APIs

| Option | Type | What is free | Limits | Risk |
| --- | --- | --- | --- | --- |
| [Meta Cloud API, test number](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started/) | Official | Messages from the test number, no payment method | Only 5 registered recipients | None |
| [Meta Cloud API, real number](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) | Official | 1,000 service messages per month per number | Paid per delivered message beyond that | None |
| [Twilio Sandbox](https://www.twilio.com/docs/whatsapp/sandbox.md) | Official, via provider | 100 messages in the free trial | 30-day trial; each user re-joins every 3 days | None |
| [WAHA Core](https://www.freecodecamp.org/news/how-to-build-a-self-hosted-whatsapp-bot-with-n8n-and-waha) | Unofficial, self-hosted | Everything; you only pay the server | 1 session per container | Number ban |
| [Evolution API](https://raw.githubusercontent.com/evolution-foundation/evolution-api/main/README.md) | Both (Baileys and Cloud API) | Open source | Check its licence before using it for a client | Number ban via Baileys |
| Baileys directly | Unofficial, library | Everything | Session must stay connected | Number ban |

Unofficial options are for testing with a spare SIM, never with the client's main number.

## Hosting and services

| Piece | Free service | Limit that matters |
| --- | --- | --- |
| Bot and back-office | [Render](https://render.com/docs/free) | Stops after 15 minutes without traffic, ~1 minute to come back, local files deleted |
| Database | [Turso](https://turso.tech/blog/turso-cloud-debuts-the-new-developer-plan) | 5 GB, 500M row reads and 10M row writes per month |
| Cache | [Upstash Redis](https://upstash.com/docs/redis/overall/billing) | 256 MB and 500K commands per month |
| Tunnel from your Mac | Cloudflare Tunnel or ngrok | Your machine must stay on |

## Recommended path

1. Create the Meta app and use the test number ([whatsapp-setup.md](whatsapp-setup.md)).
2. Register your number and the client's as recipients.
3. Test from your Mac first through a tunnel.
4. Deploy to Render with Turso and Upstash for the client week.
5. Keep the Baileys adapter ready but off, for tests with a spare SIM.
