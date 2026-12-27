# Bot flow

Customer-facing texts are in Spanish (the client's market is the Dominican Republic). English translations are shown for reference.

## Main menu

```text
¡Hola! 👋 Bienvenido a *Joan Seguros*.                              (Hi! Welcome to Joan Seguros.)
Protegemos lo que más quiere, para que usted viva tranquilo. 🛡️     (We protect what you love, so you can live at ease.)
Le atendemos 24/7.                                                  (We're here 24/7.)

¿En qué le podemos ayudar hoy? Responda con el número de la opción: (How can we help? Reply with the number.)

1️⃣ Cotizar seguro de vehículo o salud        (Quote vehicle or health insurance)
2️⃣ Renovar su póliza                         (Renew your policy)
3️⃣ Reportar o dar seguimiento a un reclamo   (Report or follow up a claim)
4️⃣ Otras consultas                           (Other questions)

Puede escribir *0* en cualquier momento para volver a este menú.   (Type 0 anytime to come back here.)
```

The name comes from `BUSINESS_NAME` and the motivational line from `BUSINESS_TAGLINE` (a default is used when empty). Without `BUSINESS_NAME` the greeting is generic. Instagram and Facebook links are shown under the menu.

## Replies per option

| Option | The bot asks | Then |
| --- | --- | --- |
| 1 | Which insurance to quote? Vehicle (Ley, Semifull, Full) or Health | Goes to the matching row below |
| 1 → Vehicle | Send plate registration, ID card (cédula) and driver's license | "Thanks for the data, I'll get back to you shortly" and the agent is notified |
| 1 → Health | Send the ID cards of the insured and, for minors, their ages | Same |
| 2 | To renew I only need the policy number | Same |
| 3 | Send the claim number | Same |
| 4 | Tell me your question and I'll guide you | Same |

## Rules

- `0` or `menu` returns to the menu at any time.
- After 12 hours without activity, the next message shows the menu again.
- Once the customer has sent their data, the bot stays quiet and forwards every message to the agent.
- Expiry reminder to each customer 30, 7 and 1 day before, between 9:00 and 19:00 ([reminders.md](reminders.md)). Writing 2 starts the renewal.
