'use client';

import { useActionState } from 'react';
import { type FormState, login } from '../actions.ts';

export function LoginForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(login, {});
  return (
    <form className="stack" action={action}>
      <label>
        Contraseña
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      {!configured && <p className="msg error">Configure ADMIN_PASSWORD en el archivo .env para poder entrar.</p>}
      {state.error && <p className="msg error">{state.error}</p>}
      <button type="submit" disabled={pending}>
        {pending ? 'Entrando…' : 'Entrar'}
      </button>
    </form>
  );
}
