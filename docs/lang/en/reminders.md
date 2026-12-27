# Policy-expiry reminders

The bot writes to each customer before their policy expires, and tells the agent what it sent.

## Register policies

From the `AGENT_PHONE` WhatsApp, write to the bot number:

| Command | Effect |
| --- | --- |
| `/poliza 18095551234 AUTO-123 15/01/2027 Ana Pérez` | Saves (or updates) the policy: customer phone, policy number, expiry date (`15/01/2027` or `2027-01-15`) and holder name (optional) |
| `/polizas` | Next 15 expiries |
| `/borrar AUTO-123` | Deletes the policy |

Policies live in the `policies` table (Turso). The back-office will also let you load them.

## What the customer receives

> ¡Hola, Ana! 👋 Le escribimos de *Joan Seguros*.
>
> Le recordamos que su póliza *AUTO-123* vence en *7 días* (15/01/2027).
>
> Para renovarla y seguir protegido, escriba *2*. Si tiene alguna pregunta, con gusto le ayudamos.

The text changes to "vence mañana" or "vence hoy" when it applies. Writing **2** starts the renewal flow of the menu.

## When it is sent

- The bot checks once an hour, and 15 seconds after starting.
- Default schedule: **30, 7 and 1 day** before expiry, only between **9:00 and 19:00** in the Dominican Republic.
- Each reminder (policy + expiry date + stage) goes out **once**, even after restarts. The record is kept in `policy_reminders`.
- If the bot was off on the right day, the missed reminder goes out on the next run, with the real days left. Example: 5 days before expiry, the "7 days" reminder is sent with "vence en 5 días".
- If sending fails, the reminder is retried on the next run.
- After each run that sent something, the agent gets a summary: "🔔 Recordatorios de vencimiento enviados (2): …".

## Variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `REMINDERS_ENABLED` | `true` | `false` turns reminders off |
| `REMINDER_DAYS` | `30,7,1` | Days before expiry |
| `REMINDER_HOURS` | `9-19` | Local hours when they may be sent (from-until) |
| `REMINDER_TIMEZONE` | `America/Santo_Domingo` | Time zone that decides "today" and the hours |
| `BUSINESS_NAME` | empty | Appears as "Le escribimos de …" |

## Channel notes

- **Baileys and Twilio:** the free-text reminder works as is.
- **Cloud API (Meta):** WhatsApp only allows free text within 24 hours of the customer's last message. A reminder to someone who hasn't written recently needs a Meta-approved *template*. Template support is planned for when the client's Meta account is ready; until then, reminders to inactive customers fail and are logged as `reminder_failed`.
- With Baileys, don't send hundreds of reminders a day from a new number: WhatsApp may flag it.
