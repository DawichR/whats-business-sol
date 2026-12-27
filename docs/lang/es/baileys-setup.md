# Prueba rápida con Baileys (no oficial)

Baileys conecta el bot a un número de WhatsApp igual que WhatsApp Web: escaneas un QR (o escribes un código de vinculación) una vez, y desde ahí el bot envía y recibe mensajes por esa sesión. Sin Meta, sin Twilio, sin túnel y sin webhook.

> **Aviso.** Baileys no es una API oficial de WhatsApp. WhatsApp puede restringir o bloquear un número que se comporte como bot. Usa un **número de repuesto**, nunca el número real del negocio del cliente. Para producción, usa la Cloud API ([whatsapp-setup.md](whatsapp-setup.md)).

## Qué necesitas

- Dos cuentas de WhatsApp: el **número del bot** (chip de repuesto o una segunda cuenta de WhatsApp Business) y **tu teléfono** para escribirle. Un número no puede chatear consigo mismo: los mensajes que te mandas a ti mismo se ignoran.
- El repo instalado (`pnpm install`).

## Pasos

1. En `.env`:

   ```properties
   WHATSAPP_PROVIDER=baileys
   # Opcional: vincular con un código de 8 caracteres en vez de QR (número del bot, solo dígitos)
   BAILEYS_PAIRING_PHONE=
   ```

   Las variables de Twilio y Meta pueden quedarse; se ignoran.

2. Arranca el bot:

   ```bash
   pnpm start:bot
   ```

   Usa `start:bot`, no `dev:bot`, mientras vinculas: el modo watch se reinicia con cambios de archivos y cada reinicio corta la sesión y saca un QR nuevo.

3. Vincula el número del bot, desde el teléfono que tiene el **número del bot**:
   - **QR:** WhatsApp → Ajustes → Dispositivos vinculados → Vincular un dispositivo, y escanea el QR que sale en la terminal.
   - **Código** (si pusiste `BAILEYS_PAIRING_PHONE`): Dispositivos vinculados → Vincular un dispositivo → Vincular con el número de teléfono, y escribe el código de la terminal.

4. La terminal muestra `baileys_connected`. Desde **tu teléfono**, escríbele `hola` al número del bot. Te llega el menú.

La sesión queda guardada en la base de datos (tabla `wa_auth`), así que los siguientes arranques, reinicios y despliegues se reconectan sin QR. Con `BAILEYS_AUTH_STORE=files` se guarda en `data/baileys-auth/` (ignorada por git). No se guardan las llaves por mensaje del número vinculado ni se sincroniza el historial viejo: un bot no los necesita. La página **WhatsApp** del back-office también muestra el QR.

## Variables

| Variable | Por defecto | Qué hace |
| --- | --- | --- |
| `BAILEYS_AUTH_DIR` | `data/baileys-auth` | Carpeta de la sesión. Es un inicio de sesión: nunca la subas ni la compartas. |
| `BAILEYS_PAIRING_PHONE` | vacío | Número del bot (dígitos) para recibir un código en vez de QR. |

## Cómo funciona

- `packages/channel-baileys` abre la conexión, convierte cada mensaje entrante en el `InboundMessage` del bot y se lo pasa al mismo `bot.handle()` que usan los proveedores con webhook. Ignora grupos, estados y tus propios mensajes.
- Las respuestas, avisos al agente y archivos reenviados salen por la misma sesión.
- `/webhook` queda desactivado en este modo; `/health` sigue funcionando. Cada mensaje se registra en `webhook_logs` con canal `baileys`.

## Problemas comunes

| Síntoma | Solución |
| --- | --- |
| `baileys_logged_out` | Se desvinculó el dispositivo desde el teléfono. Borra `data/baileys-auth/` y arranca de nuevo para otro QR. |
| `baileys_reconnecting` se repite | Revisa la conexión; una VPN o proxy puede bloquear el WebSocket de WhatsApp. |
| El QR vence antes de escanearlo | Cada pocos segundos sale uno nuevo; escanea el último. |
| El QR se quita y sale otro | Es normal cada ~20 s; escanea el último. Si el log muestra un reinicio, estás en `dev:bot`: usa `pnpm start:bot`. |
| No pasa nada al escribir | Asegúrate de escribir **desde otro número** al número del bot. |
