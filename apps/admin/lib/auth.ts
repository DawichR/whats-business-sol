import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isValidSession, SESSION_COOKIE } from './session.ts';

export const adminPassword = () => process.env.ADMIN_PASSWORD || undefined;
export const sessionSecret = () => process.env.ADMIN_SESSION_SECRET || '';

export async function isSignedIn(): Promise<boolean> {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  return isValidSession(cookie, adminPassword(), sessionSecret());
}

/** Call at the top of every protected page and server action. */
export async function requireAdmin(): Promise<void> {
  if (!(await isSignedIn())) redirect('/login');
}
