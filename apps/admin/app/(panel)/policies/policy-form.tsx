'use client';

import { useActionState } from 'react';
import { type FormState, savePolicy } from '../../actions.ts';

export function PolicyForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(savePolicy, {});
  return (
    <form action={action} className="panel form-card">
      <h2>Agregar o actualizar póliza</h2>
      <div className="form-row">
        <label>
          Número de póliza
          <input name="policyNumber" required placeholder="AUTO-123" />
        </label>
        <label>
          Vence el
          <input name="expiresOn" type="date" required />
        </label>
      </div>
      <div className="form-row">
        <label>
          WhatsApp del cliente
          <input name="phone" required inputMode="numeric" placeholder="18095551234" />
        </label>
        <label>
          Titular
          <input name="holderName" placeholder="Ana Pérez" />
        </label>
      </div>
      {state.error && <p className="msg error">{state.error}</p>}
      {state.ok && <p className="msg ok">{state.ok}</p>}
      <div>
        <button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  );
}
