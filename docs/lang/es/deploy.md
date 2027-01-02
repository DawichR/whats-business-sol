# Hospedaje gratis para la prueba del cliente

Todo corre en planes gratuitos:

| Pieza | Dónde | Notas |
| --- | --- | --- |
| Bot (Baileys) | Render, servicio web gratis | Lo mantiene despierto un ping de GitHub Actions cada 5 min (`.github/workflows/keepalive.yml`); la sesión de WhatsApp se guarda en Turso |
| Back-office | Render, servicio web gratis | Duerme cuando nadie lo usa; la primera visita después de una pausa tarda cerca de un minuto |
| Base de datos | Turso (la que ya usas) | La misma base para el bot y el back-office |

**Horas gratis.** Render da 750 horas de instancia gratis por mes y por workspace. El bot despierto todo el tiempo usa unas 24 h al día; el back-office solo gasta horas mientras está despierto. Para una semana de prueba sobra. Para un mes completo, revisa la página de uso o mueve el back-office a otro lado.

## Antes de empezar

- Una cuenta de Render (entra con GitHub, sin tarjeta).
- Tu `DATABASE_URL` y `DATABASE_AUTH_TOKEN` de Turso (los mismos de tu `.env`).
- **El número del bot**: idealmente un chip de repuesto, no tu número personal (Baileys no es oficial).
- **Detén el bot en tu Mac** cuando el servidor quede vinculado. Dos bots con el mismo número responderían dos veces.

## Pasos

1. En Render: **New → Blueprint** y elige el repositorio `whats-business-sol`. Render lee `render.yaml` y propone dos servicios: `joan-seguros-bot` y `joan-seguros-admin`.
2. Completa las variables que pide:
   - En los dos servicios: `DATABASE_URL` y `DATABASE_AUTH_TOKEN`.
   - En el bot: `AGENT_PHONE` (WhatsApp del agente, solo dígitos; puede quedar vacío).
   - En el back-office: `ADMIN_PASSWORD` (elige una) y `BOT_URL` = `https://joan-seguros-bot.onrender.com` (la URL del bot que muestra Render).
   - `BOT_API_TOKEN` y `ADMIN_SESSION_SECRET` se generan solos.
3. **Apply**. El primer build tarda unos minutos.
4. Abre la URL del back-office (`https://joan-seguros-admin.onrender.com`), entra, ve a **WhatsApp** y escanea el QR con el teléfono del bot (WhatsApp → Ajustes → Dispositivos vinculados → Vincular un dispositivo).
5. Escríbele "hola" al número del bot desde otro teléfono. Llega el menú y la conversación aparece en el back-office.

Cada merge a `main` se despliega solo cuando pasa el CI (`autoDeployTrigger: checksPass`).

## Demo sin número de WhatsApp

El back-office trae un **simulador web** público en `https://joan-seguros-admin.onrender.com/demo`: un chat estilo WhatsApp que corre el bot real (menú, cotizaciones, fotos, casos, recordatorios) sin ningún número de teléfono. Mándale ese link al cliente para que pruebe como si fuera un cliente, y el link del panel para que vea el otro lado. Los clientes simulados usan números que empiezan con 999, así que nada llega nunca a un WhatsApp real.

Si vinculas un número real (aunque sea personal), pon en el bot `ALLOWED_NUMBERS` con los números que pueden probarlo: a todos los demás se les ignora.

## Qué mandarle al cliente

- La URL del back-office y la contraseña.
- El número de WhatsApp del bot para probar el menú.
- Un aviso de que el panel puede tardar cerca de un minuto en abrir la primera vez del día (plan gratis).

## Problemas comunes

| Síntoma | Solución |
| --- | --- |
| El back-office dice "No se pudo contactar al bot" | Revisa `BOT_URL` (sin ruta al final) y que el servicio del bot esté activo. Si estaba dormido, despierta en ~1 minuto. |
| La página WhatsApp dice "Sin vincular" después de un tiempo | WhatsApp desvinculó el dispositivo (o se cerró sesión en el teléfono). Pulsa **Generar un QR nuevo** y escanea otra vez. |
| El bot responde dos veces | El bot también corre en tu Mac con el mismo número: detenlo. |
| El bot se durmió (sus logs se cortan y vuelven a empezar, WhatsApp pide reconectar) | Revisa que corra el workflow **Keep-alive** en GitHub Actions. GitHub puede retrasar las ejecuciones programadas; para más seguridad agrega un monitor gratis (UptimeRobot o cron-job.org) a `https://joan-seguros-bot.onrender.com/health` cada 5 min. |
| Render suspendió los servicios | Se acabaron las 750 horas gratis del mes. Vuelven el día 1, o pasa a una instancia de pago. |
