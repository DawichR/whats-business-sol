# Flujo del bot

## Menú inicial

```text
¡Hola! 👋 Bienvenido a *Joan Seguros*.
Protegemos lo que más quiere, para que usted viva tranquilo. 🛡️
Le atendemos 24/7.

¿En qué le podemos ayudar hoy? Responda con el número de la opción:

1️⃣ Cotizar seguro de vehículo o salud
2️⃣ Renovar su póliza
3️⃣ Reportar o dar seguimiento a un reclamo
4️⃣ Otras consultas

Puede escribir *0* en cualquier momento para volver a este menú.
```

El nombre sale de `BUSINESS_NAME` y la frase motivadora de `BUSINESS_TAGLINE` (si está vacía se usa una por defecto). Sin `BUSINESS_NAME` el saludo es genérico. Al pie del menú van los enlaces de Instagram y Facebook.

## Respuestas por opción

| Opción | El bot pregunta | Después |
| --- | --- | --- |
| 1 | ¿Qué tipo de seguro desea cotizar? Vehículo (Ley, Semifull, Full) o Salud | Según el tipo, pasa a la fila siguiente |
| 1 → Vehículo | Envíeme matrícula, cédula y licencia | "Gracias por los datos, en un momento le doy respuesta" y aviso al agente |
| 1 → Salud | Envíeme la cédula de los asegurados y, si hay menores, sus edades | Igual |
| 2 | Para renovar solo necesito el número de póliza | Igual |
| 3 | Envíeme el número de reclamo | Igual |
| 4 | Dígame su consulta y le oriento | Igual |

## Reglas

- `0` o `menu` vuelve al menú en cualquier momento.
- Tras 12 horas sin actividad, el siguiente mensaje muestra el menú otra vez.
- Cuando el cliente ya entregó sus datos, el bot no interrumpe: reenvía cada mensaje al agente.
- Recordatorio de vencimiento a cada cliente 30, 7 y 1 día antes, entre 9:00 y 19:00 ([reminders.md](reminders.md)). Al escribir 2 empieza la renovación.
