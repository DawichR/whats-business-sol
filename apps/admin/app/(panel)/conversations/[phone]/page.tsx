import Link from 'next/link';
import { notFound } from 'next/navigation';
import { botConfigured } from '../../../../lib/bot-api.ts';
import { repos } from '../../../../lib/db.ts';
import { CASE_STATUS_LABEL, formatDateTime, formatPhone } from '../../../../lib/format.ts';
import { ReplyForm } from './reply-form.tsx';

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
  const [messages, cases, mediaIds] = await Promise.all([
    r.messages.listByPhone(contact.phone, 300),
    r.cases.list({ limit: 500 }).then((all) => all.filter((c) => c.phone === contact.phone)),
    r.media.idsForPhone(contact.phone).then((ids) => new Set(ids)),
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
        {contact.phone.startsWith('999') ? (
          <Link className="button ghost" href="/demo" target="_blank" rel="noreferrer">
            Abrir simulador
          </Link>
        ) : (
          <Link className="button" href={`https://wa.me/${contact.phone}`} target="_blank" rel="noreferrer">
            Abrir en WhatsApp
          </Link>
        )}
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
                {m.waMessageId && mediaIds.has(m.waMessageId) && <Media id={m.waMessageId} kind={m.kind} />}
                {m.body}
                <span className="meta">{formatDateTime(m.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <ReplyForm phone={contact.phone} enabled={botConfigured()} />
    </>
  );
}

function Media({ id, kind }: { id: string; kind: string }) {
  const src = `/media/${encodeURIComponent(id)}`;
  if (kind === 'image' || kind === 'sticker') {
    return (
      <a href={src} target="_blank" rel="noreferrer">
        <img className="media" src={src} alt="Imagen enviada por el cliente" loading="lazy" />
      </a>
    );
  }
  if (kind === 'audio') {
    return (
      <audio className="media" controls src={src}>
        <track kind="captions" />
      </audio>
    );
  }
  if (kind === 'video') {
    return (
      <video className="media" controls src={src}>
        <track kind="captions" />
      </video>
    );
  }
  return (
    <a className="file" href={src} target="_blank" rel="noreferrer">
      Abrir archivo
    </a>
  );
}
