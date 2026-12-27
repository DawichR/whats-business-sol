import Link from 'next/link';
import { formatDateEs } from '@wbs/core';
import { repos } from '../../lib/db.ts';
import { addDays, daysBetween, today } from '../../lib/dates.ts';
import { CASE_STATUS_LABEL, formatPhone, timeAgo } from '../../lib/format.ts';

const DAY = 86_400_000;

export default async function Dashboard() {
  const r = await repos();
  const now = Date.now();
  const date = today();
  const [openByReason, messages24h, contacts, errors24h, reminders7d, expiring, recentCases] = await Promise.all([
    r.cases.countOpenByReason(),
    r.messages.countSince(now - DAY),
    r.contacts.count(),
    r.webhookLogs.countErrorsSince(now - DAY),
    r.reminders.countSince(now - 7 * DAY),
    r.policies.expiringBetween(date, addDays(date, 30)),
    r.cases.list({ limit: 8 }),
  ]);
  const openCases = Object.values(openByReason).reduce((a, b) => a + b, 0);

  return (
    <>
      <header>
        <div>
          <h1>Inicio</h1>
          <p>Resumen de la atención por WhatsApp.</p>
        </div>
      </header>

      <section className="cards">
        <div className="card">
          <div className="label">Casos abiertos</div>
          <div className="value">{openCases}</div>
          <div className="hint">sin cerrar</div>
        </div>
        <div className="card">
          <div className="label">Mensajes</div>
          <div className="value">{messages24h}</div>
          <div className="hint">últimas 24 h</div>
        </div>
        <div className="card">
          <div className="label">Clientes</div>
          <div className="value">{contacts}</div>
          <div className="hint">han escrito alguna vez</div>
        </div>
        <div className="card">
          <div className="label">Pólizas por vencer</div>
          <div className="value">{expiring.length}</div>
          <div className="hint">próximos 30 días</div>
        </div>
        <div className="card">
          <div className="label">Recordatorios</div>
          <div className="value">{reminders7d}</div>
          <div className="hint">enviados en 7 días</div>
        </div>
        <div className={`card${errors24h ? ' alert' : ''}`}>
          <div className="label">Errores</div>
          <div className="value">{errors24h}</div>
          <div className="hint">últimas 24 h</div>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h2>Casos recientes</h2>
          {recentCases.length === 0 ? (
            <p className="empty">Todavía no hay casos.</p>
          ) : (
            <table>
              <tbody>
                {recentCases.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/conversations/${c.phone}`}>{c.reason}</Link>
                      <div className="sub">
                        {formatPhone(c.phone)} · {timeAgo(c.createdAt, now)}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${c.status}`}>{CASE_STATUS_LABEL[c.status]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="panel">
          <h2>Vencimientos próximos</h2>
          {expiring.length === 0 ? (
            <p className="empty">Ninguna póliza vence en los próximos 30 días.</p>
          ) : (
            <table>
              <tbody>
                {expiring.slice(0, 8).map((p) => {
                  const left = daysBetween(date, p.expiresOn);
                  return (
                    <tr key={p.policyNumber}>
                      <td>
                        {p.policyNumber}
                        <div className="sub">
                          {p.holderName || 'Sin nombre'} · {formatPhone(p.phone)}
                        </div>
                      </td>
                      <td className="num">
                        {formatDateEs(p.expiresOn)}
                        <div className="sub">{left === 0 ? 'hoy' : left === 1 ? 'mañana' : `en ${left} días`}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}
