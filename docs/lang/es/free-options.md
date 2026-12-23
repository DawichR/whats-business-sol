# Opciones gratis para probar y para la demo del cliente

_Revisado: 2026-12-23. Los planes gratis cambian seguido; revisa las páginas enlazadas antes de confiar en un límite._

**Recomendación:** usar el número de prueba de Meta. Es oficial, no pide tarjeta y no cobra mensajes; basta con registrar el WhatsApp del cliente como uno de los 5 destinatarios permitidos.

## APIs de WhatsApp

| Opción | Tipo | Qué es gratis | Límites | Riesgo |
| --- | --- | --- | --- | --- |
| [Meta Cloud API, número de prueba](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started/) | Oficial | Mensajes desde el número de prueba, sin método de pago | Solo 5 destinatarios registrados | Ninguno |
| [Meta Cloud API, número real](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) | Oficial | 1,000 mensajes de servicio al mes por número | Se paga por mensaje entregado pasado eso | Ninguno |
| [Twilio Sandbox](https://www.twilio.com/docs/whatsapp/sandbox.md) | Oficial, intermediario | 100 mensajes en la prueba gratis | Prueba de 30 días; cada usuario se vuelve a unir cada 3 días | Ninguno |
| [WAHA Core](https://www.freecodecamp.org/news/how-to-build-a-self-hosted-whatsapp-bot-with-n8n-and-waha) | No oficial, autoalojado | Todo, solo pagas el servidor | 1 sesión por contenedor | Bloqueo del número |
| [Evolution API](https://raw.githubusercontent.com/evolution-foundation/evolution-api/main/README.md) | Ambas (Baileys y Cloud API) | Código abierto | Revisar su licencia antes de usarlo con un cliente | Bloqueo del número por Baileys |
| Baileys directo | No oficial, librería | Todo | La sesión debe seguir conectada | Bloqueo del número |

Las opciones no oficiales sirven para probar con un chip de repuesto, nunca con el número principal del cliente.

## Hospedaje y servicios

| Pieza | Servicio gratis | Límite que importa |
| --- | --- | --- |
| Bot y back-office | [Render](https://render.com/docs/free) | Se apaga tras 15 minutos sin tráfico, tarda ~1 minuto en volver y borra archivos locales |
| Base de datos | [Turso](https://turso.tech/blog/turso-cloud-debuts-the-new-developer-plan) | 5 GB, 500 millones de lecturas y 10 millones de escrituras al mes |
| Caché | [Upstash Redis](https://upstash.com/docs/redis/overall/billing) | 256 MB y 500K comandos al mes |
| Túnel desde tu Mac | Cloudflare Tunnel o ngrok | Tu máquina tiene que estar encendida |

## Ruta recomendada

1. Crear la app de Meta y usar el número de prueba ([whatsapp-setup.md](whatsapp-setup.md)).
2. Registrar tu número y el del cliente como destinatarios.
3. Probar primero desde tu Mac con un túnel.
4. Publicar en Render con Turso y Upstash para la semana del cliente.
5. Dejar el adaptador de Baileys listo, pero apagado, para pruebas con un chip de repuesto.
