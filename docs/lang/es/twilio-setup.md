# WhatsApp con el Sandbox de Twilio (la forma más rápida de probar)

No hace falta página de Facebook, portfolio comercial ni app de Meta. Prueba gratis, sin tarjeta. El código del bot es el mismo; solo cambia `WHATSAPP_PROVIDER`.

| Límite | Valor |
| --- | --- |
| Prueba gratis | 100 mensajes de WhatsApp, 30 días |
| Quién puede hablar con el bot | Solo los teléfonos que se unieron al sandbox |
| La unión vence | A los 3 días; se vuelve a mandar el código |
| Remitente | El número de sandbox de tu cuenta (sale en la Console; p. ej. `+1 737 250 8034`) |
| Destinatarios | La Console nueva permite **un solo tester activo a la vez**: prueba como cliente y deja `AGENT_PHONE` vacío |

Para producción se usa el número propio del cliente a través de Meta ([whatsapp-setup.md](whatsapp-setup.md)).

## 1. Crear la cuenta

1. Regístrate en [twilio.com/try-twilio](https://www.twilio.com/try-twilio) y verifica tu correo y tu teléfono.
2. En el inicio de la Console, copia **Account SID** y **Auth Token** en `.env` (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`). El Auth Token es secreto: nunca lo subas al repo.

## 2. Unirte al sandbox desde tu teléfono

1. Console → **Messaging → Overview → Try WhatsApp** (la primera vez, aceptar los términos del sandbox). En la Console clásica: **Messaging → Try it out → Send a WhatsApp message**.
2. La página muestra el número del sandbox y un código tipo `join dos-palabras`. Desde tu WhatsApp, manda ese texto exacto a ese número.
3. Haz lo mismo desde el teléfono del agente (`AGENT_PHONE`) y desde el del cliente.
4. Pon `TWILIO_WHATSAPP_FROM=whatsapp:+<número del sandbox>` con el número que muestra la Console (cambia según la cuenta).

## 3. Correr el bot y conectar el webhook

```bash
# .env
WHATSAPP_PROVIDER=twilio
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
AGENT_PHONE=1809...

pnpm dev:bot
cloudflared tunnel --url http://localhost:3000     # en otra terminal
```

1. Copia la dirección `https://….trycloudflare.com` que muestra el túnel.
2. Console → página del sandbox → **Sandbox settings** → **When a message comes in**: `https://….trycloudflare.com/webhook`, método **POST** → **Save**.
3. Manda "hola" al número del sandbox. El bot responde con el menú.

## Problemas comunes

| Síntoma | Solución |
| --- | --- |
| El bot registra `bad_signature` | La URL en Twilio tiene que coincidir exacta. Pon `PUBLIC_URL=https://….trycloudflare.com` en `.env`. Solo como último recurso y en local, `TWILIO_VALIDATE_SIGNATURE=false` |
| `Twilio 400 … can only send messages to phone numbers that have joined the Sandbox` | Ese teléfono no se unió o se le vencieron los 3 días: que mande el código otra vez |
| Al agente no le llega nada | El teléfono del agente también tiene que unirse al sandbox, y la Console nueva permite un solo tester activo |
| `self-signed certificate in certificate chain` | Una VPN, proxy o antivirus inspecciona el HTTPS. `pnpm dev:bot` ya corre Node con `--use-system-ca`; nunca desactives la verificación TLS |
| Dirección del túnel nueva en cada arranque | Actualiza la URL en Sandbox settings cada vez, o usa un túnel de Cloudflare con nombre |
