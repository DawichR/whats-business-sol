'use client';

import {
  type ChangeEvent,
  type FormEvent,
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

interface ChatMessage {
  id: number | string;
  direction: 'in' | 'out';
  kind: string;
  body: string;
  at: number;
  media: string | null;
  pending?: boolean;
}

const STORAGE_KEY = 'wbs-sim-phone';

function newPhone(): string {
  let digits = '';
  for (let i = 0; i < 8; i++) digits += Math.floor(Math.random() * 10);
  return `999${digits}`;
}

function loadPhone(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && /^999\d{8}$/.test(saved)) return saved;
    const fresh = newPhone();
    localStorage.setItem(STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return newPhone();
  }
}

/** WhatsApp-style *bold* and line breaks. */
function formatBody(text: string): ReactNode {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    part.startsWith('*') && part.endsWith('*') && part.length > 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: static split of one message
      <strong key={i}>{part.slice(1, -1)}</strong>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: static split of one message
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

const time = (at: number) =>
  new Date(at).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function Simulator({ business }: { business: string }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const bottom = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => setPhone(loadPhone()), []);

  const refresh = useCallback(async () => {
    if (!phone) return;
    try {
      const res = await fetch(`/demo/api/messages?phone=${phone}`, { cache: 'no-store' });
      const data = (await res.json()) as { messages: ChatMessage[] };
      setMessages(data.messages);
    } catch {
      // keep the current view; next poll retries
    }
  }, [phone]);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 3000);
    return () => clearInterval(t);
  }, [refresh]);

  const count = messages.length;
  useEffect(() => {
    if (count >= 0) bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [count]);

  async function send(body: string, file?: File) {
    if (!phone || sending) return;
    setSending(true);
    setError(null);
    const tempId = `tmp-${Date.now()}`;
    const preview = file?.type.startsWith('image/') ? URL.createObjectURL(file as File) : null;
    setMessages((m) => [
      ...m,
      {
        id: tempId,
        direction: 'in',
        kind: file ? 'image' : 'text',
        body,
        at: Date.now(),
        media: null,
        pending: true,
      },
    ]);
    if (preview) setPreviews((p) => ({ ...p, [tempId]: preview }));
    const form = new FormData();
    form.set('from', phone);
    form.set('text', body);
    if (file) form.set('file', file);
    try {
      const res = await fetch('/demo/api/send', { method: 'POST', body: form });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
      await refresh();
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    void send(body);
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void send(text.trim(), file);
    setText('');
  }

  function restart() {
    const fresh = newPhone();
    try {
      localStorage.setItem(STORAGE_KEY, fresh);
    } catch {
      // private mode: keep it in memory
    }
    setMessages([]);
    setPhone(fresh);
  }

  return (
    <section className="sim" aria-label="Simulador de WhatsApp">
      <header className="sim-head">
        <div className="sim-avatar" aria-hidden="true">
          {business.charAt(0)}
        </div>
        <div className="sim-title">
          <strong>{business}</strong>
          <span>{sending ? 'escribiendo…' : 'en línea'}</span>
        </div>
        <button type="button" className="sim-restart" onClick={restart} title="Empezar una conversación nueva">
          Nueva
        </button>
      </header>

      <div className="sim-body">
        <p className="sim-note">
          Simulador: así se ve el chat de WhatsApp de {business}. Nada se envía a WhatsApp. Escriba <b>hola</b> para
          empezar.
        </p>
        {messages.map((m) => {
          const img = m.media
            ? `/demo/api/media/${encodeURIComponent(m.media)}?phone=${phone}`
            : previews[String(m.id)];
          return (
            <div key={m.id} className={`sim-bubble ${m.direction === 'in' ? 'me' : 'bot'}`}>
              {img && m.kind === 'image' && (
                <img src={img} alt="Imagen enviada" className="sim-img" />
              )}
              {m.kind !== 'text' && m.kind !== 'image' && <div className="sim-file">📄 Archivo enviado</div>}
              {m.body && <div className="sim-text">{formatBody(m.body)}</div>}
              <span className="sim-meta">
                {time(m.at)}
                {m.direction === 'in' && (m.pending ? ' 🕓' : ' ✓✓')}
              </span>
            </div>
          );
        })}
        {sending && (
          <div className="sim-bubble bot sim-typing" role="status" aria-label="El bot está escribiendo">
            <span />
            <span />
            <span />
          </div>
        )}
        <div ref={bottom} />
      </div>

      {error && <p className="sim-error">{error}</p>}

      <form className="sim-input" onSubmit={onSubmit}>
        <button
          type="button"
          className="sim-attach"
          onClick={() => fileInput.current?.click()}
          aria-label="Adjuntar foto o documento"
          disabled={!phone || sending}
        >
          📎
        </button>
        <input ref={fileInput} type="file" accept="image/*,application/pdf" hidden onChange={onFile} />
        <input
          className="sim-text-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Mensaje"
          aria-label="Mensaje"
          maxLength={4000}
          disabled={!phone}
        />
        <button type="submit" className="sim-send" disabled={!phone || sending || !text.trim()} aria-label="Enviar">
          ➤
        </button>
      </form>
    </section>
  );
}
