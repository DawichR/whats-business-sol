/** Shared rules for the public web simulator (/demo). */

export const isSimPhone = (phone: string) => /^999\d{8}$/.test(phone);

const hits = new Map<string, number[]>();

/** Simple in-memory limit: at most `max` requests per minute per key (IP). */
export function rateLimited(key: string, max = 30): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.delete(hits.keys().next().value as string);
  return recent.length > max;
}

export const clientIp = (req: Request) =>
  req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local';

export const simulatorOn = () => process.env.SIMULATOR_ENABLED !== 'false';
