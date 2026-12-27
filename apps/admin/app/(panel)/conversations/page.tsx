import Link from 'next/link';
import { repos } from '../../../lib/db.ts';
import { formatPhone, preview, timeAgo } from '../../../lib/format.ts';

export default async function Conversations() {
  const list = await (await repos()).contacts.listConversations(200);
  const now = Date.now();
  return (
    <>
      <header>
        <div>
          <h1>Conversaciones</h1>
          <p>Clientes que han escrito al WhatsApp, del más reciente al más antiguo.</p>
        </div>
      </header>
      <section className="panel">
        {list.length === 0 ? (
          <p className="empty">Todavía nadie ha escrito.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Último mensaje</th>
                  <th>Cuándo</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.phone} className="row-link">
                    <td>
                      <Link href={`/conversations/${c.phone}`}>{c.name || formatPhone(c.phone)}</Link>
                      {c.name && <div className="sub">{formatPhone(c.phone)}</div>}
                    </td>
                    <td>
                      {c.lastDirection === 'out' && <span className="sub">Bot: </span>}
                      {preview(c.lastBody) || <span className="sub">({c.lastKind ?? 'sin mensajes'})</span>}
                    </td>
                    <td className="num">{timeAgo(c.lastAt, now)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
