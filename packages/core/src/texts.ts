import type { BotTexts } from './types.ts';

/** Default customer-facing texts (Spanish, Dominican Republic market). */
export const defaultTexts: BotTexts = {
  menu:
    'Hola, atendemos 24/7.\n\n' +
    'Escriba el número de la opción que desea:\n' +
    '1 - Cotizar vehículo o salud\n' +
    '2 - Renovar\n' +
    '3 - Asistencia con reclamo\n' +
    '4 - Otras consultas',
  quoteType:
    '¿Qué tipo de seguro desea cotizar?\n\n' +
    '1 - Vehículo – Ley\n' +
    '2 - Vehículo – Semifull\n' +
    '3 - Vehículo – Full\n' +
    '4 - Salud\n\n' +
    'Escriba 0 para volver al menú.',
  askVehicleDocs: 'Perfecto. Para cotizar su vehículo envíeme por aquí (foto o texto):\n• Matrícula\n• Cédula\n• Licencia',
  askHealthDocs:
    'Perfecto. Para cotizar salud envíeme:\n• Cédula de los asegurados\n• Si hay menores de edad, sus edades',
  askPolicy: 'Para renovar solo necesito el número de póliza.',
  askClaim: 'Envíeme el número de reclamo, por favor.',
  askQuestion: 'Dígame su consulta y le oriento.',
  thanks: 'Gracias por los datos, en un momento le doy respuesta 👌',
  invalidOption: 'No entendí esa opción. Escriba solo el número (por ejemplo 1), o 0 para ver el menú.',
};

/** Appends social links under the menu when configured. */
export function withSocialLinks(menu: string, links: { instagram?: string; facebook?: string }): string {
  const lines: string[] = [];
  if (links.instagram) lines.push(`Instagram: ${links.instagram}`);
  if (links.facebook) lines.push(`Facebook: ${links.facebook}`);
  return lines.length ? `${menu}\n\nSíguenos:\n${lines.join('\n')}` : menu;
}
