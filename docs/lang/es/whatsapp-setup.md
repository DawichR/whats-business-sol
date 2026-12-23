# Configuración de WhatsApp (Meta Cloud API, número de prueba)

La vía gratis para desarrollar y para la demo del cliente. No pide método de pago.

## 0. Requisitos previos (los hace el dueño del negocio, una vez)

Meta exige un **portfolio comercial** para crear una app de WhatsApp, y Meta Business Suite solo se abre con una cuenta de Facebook que administre una página de Facebook o un Instagram profesional. Es gratis y no hace falta verificación para el número de prueba.

1. Con su cuenta personal de Facebook, crear la **página de Facebook** del negocio (o pasar el Instagram del negocio a cuenta profesional).
2. Ir a [business.facebook.com/overview](https://business.facebook.com/overview) → **Crear cuenta** → nombre del negocio (para este cliente: `joanseguross`), su nombre y un correo del negocio. Confirmar el correo que manda Meta.
3. En el portfolio, **Configuración → Usuarios → Personas → Agregar**: agregar el correo de Facebook del desarrollador con **control total** (administrador), para que pueda crear y manejar la app.
4. El desarrollador acepta la invitación, sigue con el paso 1 y elige ese portfolio en el paso **Negocio** del asistente de la app.

## 1. Crear la app de Meta

1. Abre el [Meta App Dashboard](https://developers.facebook.com/apps) y pulsa **Create App**.
2. Elige el caso de uso **WhatsApp**, pon el nombre de la app y tu correo, y vincula o crea un portafolio de negocio.
3. Meta crea automáticamente una cuenta de WhatsApp Business de prueba y un **número de negocio de prueba**.

## 2. Agregar destinatarios

1. Ve a **WhatsApp → API Setup**.
2. En **To**, elige **Manage phone number list** y agrega tu número y el del cliente. Cada uno confirma con un código que llega por WhatsApp.
3. El número de prueba puede escribir gratis a un máximo de **5** destinatarios registrados.

## 3. Enviar el primer mensaje

1. En **API Setup**, deja el número de prueba en **From** y elige tu número en **To**.
2. Envía la plantilla aprobada `hello_world`. Debe llegarte al WhatsApp.
3. Copia el **Temporary access token** (dura 24 h), el **Phone number ID** y el **WhatsApp Business Account ID**.

## 4. Bot de eco (prueba opcional)

La [guía del webhook de prueba](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/set-up-whatsapp-echo-bot) de Meta monta un servidor de ejemplo que responde el mismo texto que envías. Sirve para confirmar que el webhook funciona antes de correr nuestro bot.

## 5. Webhook de nuestro bot

1. Corre el bot en local (`pnpm dev:bot`, ver [bot.md](bot.md)) y exponlo: `cloudflared tunnel --url http://localhost:3000` o `ngrok http 3000`.
2. En **WhatsApp → Configuration → Webhook**:
   - **Callback URL**: `https://<tu-tunel>/webhook`
   - **Verify token**: el valor de `WHATSAPP_VERIFY_TOKEN` en `.env`
3. Pulsa **Verify and save**, luego **Manage** y suscribe el campo **messages**.
4. Escribe "hola" al número de prueba desde tu WhatsApp. El bot responde con el menú.

Una app de Meta solo puede tener un endpoint de webhook a la vez.

## 6. Token estable

El token temporal vence cada 24 horas. Para la semana del cliente crea un **usuario del sistema** en Meta Business Suite con el permiso `whatsapp_business_messaging` y genera un token permanente.

## 7. Después: número real

Para usar el número propio del cliente hay que registrarlo en la Cloud API. Un número que ya está en la app WhatsApp Business puede seguir usando la app mediante **coexistencia** (app Business 2.24.17 o superior). Ver [free-options.md](free-options.md).
