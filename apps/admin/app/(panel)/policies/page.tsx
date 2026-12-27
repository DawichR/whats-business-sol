import { formatDateEs } from '@wbs/core';
import { repos } from '../../../lib/db.ts';
import { daysBetween, today } from '../../../lib/dates.ts';
import { formatPhone } from '../../../lib/format.ts';
import { deletePolicy } from '../../actions.ts';
import { PolicyForm } from './policy-form.tsx';

const reminderDays = (process.env.REMINDER_DAYS || '30,7,1').replaceAll(',', ', ');

export default async function Policies() {
  const list = await (await repos()).policies.list(1000);
  const date = today();
  return (
    <>
      <header>
        <div>
          <h1>Pólizas</h1>
          <p>
            El bot le recuerda al cliente el vencimiento {reminderDays} días antes. También se pueden registrar
            desde WhatsApp con <code>/poliza</code>.
          </p>
        </div>
      </header>

      <PolicyForm />

      <section className="panel">
        {list.length === 0 ? (
          <p className="empty">No hay pólizas registradas.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Póliza</th>
                  <th>Titular</th>
                  <th>WhatsApp</th>
                  <th>Vence</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const left = daysBetween(date, p.expiresOn);
                  const badge =
                    left < 0 ? (
                      <span className="badge expired">vencida</span>
                    ) : left <= 30 ? (
                      <span className="badge soon">{left === 0 ? 'hoy' : `en ${left} d`}</span>
                    ) : null;
                  return (
                    <tr key={p.policyNumber}>
                      <td>{p.policyNumber}</td>
                      <td>{p.holderName || <span className="sub">—</span>}</td>
                      <td className="num">{formatPhone(p.phone)}</td>
                      <td className="num">
                        {formatDateEs(p.expiresOn)} {badge}
                      </td>
                      <td>
                        <form action={deletePolicy}>
                          <input type="hidden" name="policyNumber" value={p.policyNumber} />
                          <button type="submit" className="danger small">
                            Eliminar
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
