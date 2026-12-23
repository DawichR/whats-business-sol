# Bot flow

Customer-facing texts are in Spanish (the client's market is the Dominican Republic). English translations are shown for reference.

## Main menu

```text
Hola, atendemos 24/7.
Escriba el número de la opción que desea:
1 - Cotizar vehículo o salud      (Quote vehicle or health)
2 - Renovar                       (Renew)
3 - Asistencia con reclamo        (Claim assistance)
4 - Otras consultas               (Other questions)
```

Instagram and Facebook links are shown under the menu.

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
- Expiry reminder to each customer 15, 7 and 1 day before (requires a Meta-approved template).
