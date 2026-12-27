import Link from 'next/link';
import type { CaseStatus } from '@wbs/db';
import { repos } from '../../../lib/db.ts';
import { CASE_STATUS_LABEL, formatDateTime, formatPhone } from '../../../lib/format.ts';
import { setCaseStatus } from '../../actions.ts';

const FILTERS: Array<{ key: string; label: string; status?: CaseStatus }> = [
  { key: 'open', label: 'Abiertos', status: 'open' },
  { key: 'in_progress', label: 'En proceso', status: 'in_progress' },
  { key: 'closed', label: 'Cerrados', status: 'closed' },
  { key: 'all', label: 'Todos' },
];

export default async function Cases({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = 'open' } = await searchParams;
  const filter = FILTERS.find((f) => f.key === status) ?? FILTERS[0];
  const r = await repos();
  const [cases, contacts] = await Promise.all([
    r.cases.list(filter?.status ? { status: filter.status, limit: 300 } : { limit: 300 }),
    r.contacts.listRecent(1000),
  ]);
  const names = new Map(contacts.map((c) => [c.phone, c.name]));

  return (
    <>
      <header>
        <div>
          <h1>Casos</h1>
          <p>Cada solicitud que el cliente completa en el menú abre un caso para el agente.</p>
        </div>
        <nav className="filters">
          {FILTERS.map((f) => (
            <Link key={f.key} href={`/cases?status=${f.key}`} className={f.key === filter?.key ? 'active' : ''}>
              {f.label}
            </Link>
          ))}
        </nav>
      </header>

      <section className="panel">
        {cases.length === 0 ? (
          <p className="empty">No hay casos en esta vista.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Motivo</th>
                  <th>Cliente</th>
                  <th>Creado</th>
                  <th>Estado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {cases.map((c) => (
                  <tr key={c.id}>
                    <td className="num">{c.id}</td>
                    <td>{c.reason}</td>
                    <td>
                      <Link href={`/conversations/${c.phone}`}>{names.get(c.phone) || formatPhone(c.phone)}</Link>
                      {names.get(c.phone) && <div className="sub">{formatPhone(c.phone)}</div>}
                    </td>
                    <td className="num">{formatDateTime(c.createdAt)}</td>
                    <td>
                      <span className={`badge ${c.status}`}>{CASE_STATUS_LABEL[c.status]}</span>
                    </td>
                    <td>
                      <form action={setCaseStatus} className="row-actions">
                        <input type="hidden" name="id" value={c.id} />
                        {c.status !== 'in_progress' && c.status !== 'closed' && (
                          <button type="submit" name="status" value="in_progress" className="ghost small">
                            Tomar
                          </button>
                        )}
                        {c.status !== 'closed' ? (
                          <button type="submit" name="status" value="closed" className="small">
                            Cerrar
                          </button>
                        ) : (
                          <button type="submit" name="status" value="open" className="ghost small">
                            Reabrir
                          </button>
                        )}
                      </form>
                    </td>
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
