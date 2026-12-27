import Link from 'next/link';
import { notFound } from 'next/navigation';
import { repos } from '../../../../lib/db.ts';
import { CASE_STATUS_LABEL, formatDateTime, formatPhone } from '../../../../lib/format.ts';

const KIND_LABEL: Record<string, string> = {
  image: '📷 Imagen',
  document: '📄 Documento',
  audio: '🎤 Audio',
  video: '🎬 Video',
  sticker: 'Sticker',
  location: '📍 Ubicación',
  contacts: '👤 Contacto',
};

export default async function Conversation({ params }: { params: Promise<{ phone: string }> }) {
  const { phone } = await params;
  const r = await repos();
  const contact = await r.contacts.get(phone.replace(/\D/g, ''));
  if (!contact) notFound();
  const [messages, cases] = await Promise.all([
    r.messages.listByPhone(contact.phone, 300),
    r.cases.list({ limit: 500 }).then((all) => all.filter((c) => c.phone === contact.phone)),
  ]);

  return (
    <>
      <header>
        <div>
          <h1>{contact.name || formatPhone(contact.phone)}</h1>
          <p>
            {formatPhone(contact.phone)} · cliente desde {formatDateTime(contact.createdAt)}
          </p>
        </div>
        <Link className="button" href={`https://wa.me/${contact.phone}`} target="_blank" rel="noreferrer">
          Abrir en WhatsApp
        </Link>
      </header>

      {cases.length > 0 && (
        <div className="filters">
          {cases.map((c) => (
            <span key={c.id} className={`badge ${c.status}`}>
              #{c.id} {c.reason} · {CASE_STATUS_LABEL[c.status]}
            </span>
          ))}
        </div>
      )}

      <section className="panel">
        {messages.length === 0 ? (
          <p className="empty">Sin mensajes.</p>
        ) : (
          <div className="chat">
            {messages.map((m) => (
              <div key={m.id} className={`bubble ${m.direction}`}>
                {m.kind !== 'text' && <div className="kind">{KIND_LABEL[m.kind] ?? m.kind}</div>}
                {m.body}
                <span className="meta">{formatDateTime(m.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <p className="sub">
        Para responder, el agente usa <code>/r {contact.phone} texto</code> desde su WhatsApp.
      </p>
    </>
  );
}
