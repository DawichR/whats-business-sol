# Back-office (Next.js)

`apps/admin` is a password-protected web panel that reads the same database as the bot (Turso or local SQLite). The bot and the back-office are separate processes; they never talk to each other directly.

## Run it

```bash
# in .env (repo root)
ADMIN_PASSWORD=some-long-password

pnpm dev:admin        # http://localhost:3001, reloads on changes
pnpm start:admin      # production build + start
```

Run the bot at the same time in another terminal (`pnpm start:bot`).

## Pages

| Page | What it shows |
| --- | --- |
| Login | Password form and the 3D hero (shield, orbiting key, car, home and heart on a pedestal) |
| Inicio | Open cases, messages in 24 h, customers, policies expiring in 30 days, reminders sent in 7 days, errors in 24 h; recent cases and upcoming expiries |
| Conversaciones | Every customer with their last message; click to see the full WhatsApp-style history (with the photos and documents they sent), their cases, and a box to **reply** |
| Casos | Filter by status; **Tomar** (in progress), **Cerrar**, **Reabrir** |
| Pólizas | Add or update a policy (same data as `/poliza`), list with expiry badges, delete |
| Registros | Last 200 webhook/socket logs with status, duration and errors |
| Simulador (`/demo`, public) | WhatsApp-style chat in the browser that runs the real bot flow without WhatsApp: share the link so the client can try it as a customer. Chats appear under Conversaciones as "Simulador ####-####" |
| WhatsApp | Connection state and number; the **QR to link** the bot number (refreshes by itself); button to link again |

Replies typed in the panel go through the bot's API (`BOT_URL` + `BOT_API_TOKEN`), because the WhatsApp session lives in the bot process. The agent can still reply from WhatsApp with `/r phone text`. Files customers send are stored in the `media` table (up to 8 MB each) and served only to signed-in admins.

## Security

- Sign-in with `ADMIN_PASSWORD`. The session cookie is an HMAC of the password (and `ADMIN_SESSION_SECRET` when set): `httpOnly`, `sameSite=lax`, `secure` in production, 7 days. Changing the password or the secret signs everyone out.
- Every page and every server action checks the session.
- Search engines are told not to index the panel.

## 3D hero

Built with **React Three Fiber** (React renderer for three.js) and **drei** helpers (`Float`, `RoundedBox`, `ContactShadows`, `Environment` + `Lightformer`, `OrbitControls`). All shapes are generated in code (`app/login/shield-scene.tsx`): no models, textures or HDR files are downloaded. It loads only in the browser (`next/dynamic` with `ssr: false`).

## Variables

| Variable | Required | Meaning |
| --- | --- | --- |
| `ADMIN_PASSWORD` | Yes | Password to sign in |
| `ADMIN_SESSION_SECRET` | No | Extra secret for the session cookie |
| `BOT_URL`, `BOT_API_TOKEN` | For replies and the WhatsApp page | Where the bot is and the shared API token |
| `DATABASE_URL`, `DATABASE_AUTH_TOKEN` | Same as the bot | The back-office reads the same database |
| `BUSINESS_NAME` | No | Shown in the header and page title |
| `REMINDER_TIMEZONE`, `REMINDER_DAYS` | No | Dates are shown in this zone; reminder schedule shown on Pólizas |

The `.env` in the repo root is loaded by `next.config.ts`, so both apps share one file.
