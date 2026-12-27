/** Date helpers and texts for policy-expiry reminders. Pure: no clock, no I/O. */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real calendar date written YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Accepts "2027-01-15", "15/01/2027" or "15-01-2027"; returns YYYY-MM-DD or null. */
export function parseDate(value: string): string | null {
  const v = value.trim();
  if (isIsoDate(v)) return v;
  const m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2]?.padStart(2, '0')}-${m[1]?.padStart(2, '0')}`;
  return isIsoDate(iso) ? iso : null;
}

/** Adds (or subtracts) whole days to a YYYY-MM-DD date. */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from one YYYY-MM-DD date to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Calendar date and hour (0–23) of an instant in an IANA time zone. */
export function localDateTime(instant: number, timeZone: string): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
}

/** "15/01/2027" (the format customers in the Dominican Republic read). */
export function formatDateEs(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

/** Parses "30,7,1" into [30, 7, 1]: unique whole days ≥ 0, largest first. */
export function parseReminderDays(value: string | undefined, fallback: number[] = [30, 7, 1]): number[] {
  if (!value?.trim()) return fallback;
  const days = value
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0);
  return days.length ? [...new Set(days)].sort((a, b) => b - a) : fallback;
}

export interface ReminderInput {
  holderName: string;
  policyNumber: string;
  expiresOn: string;
  daysLeft: number;
  businessName?: string | undefined;
}

/** Customer-facing reminder (Spanish). */
export function reminderText(r: ReminderInput): string {
  const first = r.holderName.trim().split(/\s+/)[0] || '';
  const hello = first ? `¡Hola, ${first}! 👋` : '¡Hola! 👋';
  const when =
    r.daysLeft <= 0 ? '*vence hoy*' : r.daysLeft === 1 ? '*vence mañana*' : `vence en *${r.daysLeft} días*`;
  const from = r.businessName?.trim() ? ` Le escribimos de *${r.businessName.trim()}*.` : '';
  return (
    `${hello}${from}\n\n` +
    `Le recordamos que su póliza *${r.policyNumber}* ${when} (${formatDateEs(r.expiresOn)}).\n\n` +
    'Para renovarla y seguir protegido, escriba *2*. Si tiene alguna pregunta, con gusto le ayudamos.'
  );
}
