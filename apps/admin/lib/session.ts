import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Pure helpers for the password login (no Next.js imports, so they can be unit-tested). */

export const SESSION_COOKIE = 'wbs_admin';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

const sha256 = (v: string) => createHash('sha256').update(v).digest();

/** Constant-time comparison of two strings of any length. */
export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

/** Cookie value for a signed-in admin. Changes when the password or secret changes, signing everyone out. */
export function sessionToken(password: string, secret = ''): string {
  return createHmac('sha256', `${secret}::${password}`).update('wbs-admin-session-v1').digest('base64url');
}

export function isValidSession(cookie: string | undefined, password: string | undefined, secret = ''): boolean {
  if (!cookie || !password) return false;
  return safeEqual(cookie, sessionToken(password, secret));
}
