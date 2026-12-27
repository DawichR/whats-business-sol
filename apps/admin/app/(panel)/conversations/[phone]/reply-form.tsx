'use client';

import { useActionState, useEffect, useRef } from 'react';
import { type FormState, sendReply } from '../../../actions.ts';

export function ReplyForm({ phone, enabled }: { phone: string; enabled: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(sendReply, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  if (!enabled) {
    return (
      <p className="msg error">
        Para responder desde aquí configure BOT_URL y BOT_API_TOKEN. Mientras tanto, el agente responde desde su
        WhatsApp con <code>/r {phone} texto</code>.
      </p>
    );
  }
  return (
    <form ref={form} action={action} className="reply">
      <input type="hidden" name="to" value={phone} />
      <textarea name="text" rows={2} placeholder="Escriba una respuesta…" required maxLength={4000} />
      <button type="submit" disabled={pending}>
        {pending ? 'Enviando…' : 'Enviar'}
      </button>
      {state.error && <p className="msg error">{state.error}</p>}
    </form>
  );
}
