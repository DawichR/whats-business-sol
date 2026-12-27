import { repos } from '../../../lib/db.ts';
import { formatDateTime } from '../../../lib/format.ts';

export default async function Logs() {
  const logs = await (await repos()).webhookLogs.listRecent(200);
  return (
    <>
      <header>
        <div>
          <h1>Registros</h1>
          <p>Cada mensaje que llega al bot, con su resultado. Útil para detectar fallas.</p>
        </div>
      </header>
      <section className="panel">
        {logs.length === 0 ? (
          <p className="empty">Sin registros todavía.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Canal</th>
                  <th>Estado</th>
                  <th>Duración</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => {
                  const bad = l.statusCode >= 400 || Boolean(l.error);
                  return (
                    <tr key={l.id}>
                      <td className="num">{formatDateTime(l.receivedAt)}</td>
                      <td>{l.channel}</td>
                      <td>
                        <span className={`badge ${bad ? 'expired' : 'closed'}`}>{l.statusCode}</span>
                      </td>
                      <td className="num">{l.durationMs} ms</td>
                      <td>
                        {l.summary}
                        {l.error && <div className="sub">{l.error}</div>}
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
