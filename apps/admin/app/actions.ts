'use server';

import { parseDate } from '@wbs/core';
import type { CaseStatus } from '@wbs/db';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminPassword, requireAdmin, sessionSecret } from '../lib/auth.ts';
import { botApi } from '../lib/bot-api.ts';
import { repos } from '../lib/db.ts';
import { SESSION_COOKIE, SESSION_MAX_AGE, safeEqual, sessionToken } from '../lib/session.ts';

export interface FormState {
  error?: string;
  ok?: string;
}

const field = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const password = adminPassword();
  if (!password) return { error: 'Falta configurar ADMIN_PASSWORD en el .env.' };
  // Small fixed delay to slow down guessing.
  await new Promise((r) => setTimeout(r, 400));
  if (!safeEqual(field(form, 'password'), password)) return { error: 'Contraseña incorrecta.' };
  (await cookies()).set(SESSION_COOKIE, sessionToken(password, sessionSecret()), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  redirect('/');
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/login');
}

const STATUSES: CaseStatus[] = ['open', 'in_progress', 'closed'];

export async function setCaseStatus(form: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(field(form, 'id'));
  const status = field(form, 'status') as CaseStatus;
  if (!Number.isInteger(id) || !STATUSES.includes(status)) return;
  await (await repos()).cases.setStatus(id, status);
  revalidatePath('/cases');
  revalidatePath('/');
}

export async function savePolicy(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const phone = field(form, 'phone').replace(/\D/g, '');
  const policyNumber = field(form, 'policyNumber');
  const holderName = field(form, 'holderName');
  const expiresOn = parseDate(field(form, 'expiresOn'));
  if (phone.length < 8) return { error: 'Teléfono no válido: use solo dígitos con código de país (ej. 18095551234).' };
  if (!policyNumber) return { error: 'Falta el número de póliza.' };
  if (!expiresOn) return { error: 'Fecha de vencimiento no válida.' };
  await (await repos()).policies.upsert({ policyNumber, holderName, phone, expiresOn });
  revalidatePath('/policies');
  revalidatePath('/');
  return { ok: `Póliza ${policyNumber} guardada.` };
}

export async function deletePolicy(form: FormData): Promise<void> {
  await requireAdmin();
  const policyNumber = field(form, 'policyNumber');
  if (policyNumber) await (await repos()).policies.remove(policyNumber);
  revalidatePath('/policies');
  revalidatePath('/');
}

export async function sendReply(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const to = field(form, 'to').replace(/\D/g, '');
  const text = field(form, 'text');
  if (!text) return { error: 'Escriba un mensaje.' };
  try {
    await botApi('/api/send', { method: 'POST', body: { to, text } });
  } catch (err) {
    return { error: `No se pudo enviar: ${(err as Error).message}` };
  }
  revalidatePath(`/conversations/${to}`);
  return { ok: 'Enviado.' };
}

export async function relinkWhatsApp(): Promise<void> {
  await requireAdmin();
  await botApi('/api/relink', { method: 'POST' }).catch(() => undefined);
  revalidatePath('/whatsapp');
}
