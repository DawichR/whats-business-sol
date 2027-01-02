/** Display helpers for the back-office (Spanish, Dominican Republic). */

export const TIME_ZONE = process.env.REMINDER_TIMEZONE || 'America/Santo_Domingo';

/** "27/12/2026 09:41" in the business time zone. */
export function formatDateTime(epochMs: number, timeZone = TIME_ZONE): string {
  if (!epochMs) return '—';
  return new Intl.DateTimeFormat('es-DO', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date(epochMs))
    .replace(',', '');
}

/** "hace 5 min", "hace 3 h", "hace 2 d". */
export function timeAgo(epochMs: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - epochMs) / 1000));
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86_400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86_400)} d`;
}

/** 18095551234 → +1 809 555 1234 (other lengths: + and digits). */
export function formatPhone(digits: string): string {
  const d = digits.replace(/\D/g, '');
  if (/^999\d{8}$/.test(d)) return `Simulador ${d.slice(3, 7)}-${d.slice(7)}`;
  const m = d.match(/^1(\d{3})(\d{3})(\d{4})$/);
  return m ? `+1 ${m[1]} ${m[2]} ${m[3]}` : `+${d}`;
}

/** Shortens long text for list previews. */
export function preview(text: string | null, max = 80): string {
  if (!text) return '';
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}

export const CASE_STATUS_LABEL: Record<string, string> = {
  open: 'Abierto',
  in_progress: 'En proceso',
  closed: 'Cerrado',
};

