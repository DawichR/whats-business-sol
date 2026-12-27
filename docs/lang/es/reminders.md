# Recordatorios de vencimiento

El bot le escribe a cada cliente antes de que venza su póliza, y le avisa al agente lo que envió.

## Registrar pólizas

Desde el WhatsApp de `AGENT_PHONE`, escribe al número del bot:

| Comando | Qué hace |
| --- | --- |
| `/poliza 18095551234 AUTO-123 15/01/2027 Ana Pérez` | Guarda (o actualiza) la póliza: teléfono del cliente, número de póliza, fecha de vencimiento (`15/01/2027` o `2027-01-15`) y nombre del titular (opcional) |
| `/polizas` | Próximos 15 vencimientos |
| `/borrar AUTO-123` | Elimina la póliza |

Las pólizas se guardan en la tabla `policies` (Turso). El back-office también permitirá cargarlas.

## Lo que recibe el cliente

> ¡Hola, Ana! 👋 Le escribimos de *Joan Seguros*.
>
> Le recordamos que su póliza *AUTO-123* vence en *7 días* (15/01/2027).
>
> Para renovarla y seguir protegido, escriba *2*. Si tiene alguna pregunta, con gusto le ayudamos.

El texto cambia a "vence mañana" o "vence hoy" cuando corresponde. Al escribir **2** empieza el flujo de renovación del menú.

## Cuándo se envía

- El bot revisa una vez por hora, y 15 segundos después de arrancar.
- Calendario por defecto: **30, 7 y 1 día** antes del vencimiento, solo entre las **9:00 y las 19:00** de República Dominicana.
- Cada recordatorio (póliza + fecha + etapa) sale **una sola vez**, aunque el bot se reinicie. El registro queda en `policy_reminders`.
- Si el bot estaba apagado el día que tocaba, el recordatorio pendiente sale en la siguiente revisión con los días reales. Ejemplo: a 5 días del vencimiento se envía el de "7 días" diciendo "vence en 5 días".
- Si el envío falla, se reintenta en la siguiente revisión.
- Después de cada revisión que envió algo, el agente recibe un resumen: "🔔 Recordatorios de vencimiento enviados (2): …".

## Variables

| Variable | Por defecto | Qué hace |
| --- | --- | --- |
| `REMINDERS_ENABLED` | `true` | `false` apaga los recordatorios |
| `REMINDER_DAYS` | `30,7,1` | Días antes del vencimiento |
| `REMINDER_HOURS` | `9-19` | Horas locales en que se pueden enviar (desde-hasta) |
| `REMINDER_TIMEZONE` | `America/Santo_Domingo` | Zona horaria que decide "hoy" y las horas |
| `BUSINESS_NAME` | vacío | Aparece como "Le escribimos de …" |

## Según el canal

- **Baileys y Twilio:** el recordatorio en texto libre funciona tal cual.
- **Cloud API (Meta):** WhatsApp solo permite texto libre dentro de las 24 horas desde el último mensaje del cliente. Para escribirle a alguien que no ha escrito hace poco hace falta una *plantilla* aprobada por Meta. El soporte de plantillas queda para cuando la cuenta de Meta del cliente esté lista; mientras tanto, los recordatorios a clientes inactivos fallan y se registran como `reminder_failed`.
- Con Baileys, no envíes cientos de recordatorios al día desde un número nuevo: WhatsApp lo puede marcar.
