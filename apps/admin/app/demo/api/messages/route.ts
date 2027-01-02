import { repos } from '../../../../lib/db.ts';
import { isSimPhone, simulatorOn } from '../../../../lib/simulator.ts';

export const dynamic = 'force-dynamic';

/** Chat history of one simulated customer (only 999… numbers, never real customers). */
export async function GET(req: Request) {
  if (!simulatorOn()) return Response.json({ error: 'Simulador desactivado.' }, { status: 404 });
  const phone = new URL(req.url).searchParams.get('phone') ?? '';
  if (!isSimPhone(phone)) return Response.json({ messages: [] });
  const r = await repos();
  const [messages, mediaIds] = await Promise.all([
    r.messages.listByPhone(phone, 300),
    r.media.idsForPhone(phone).then((ids) => new Set(ids)),
  ]);
  return Response.json(
    {
      messages: messages.map((m) => ({
        id: m.id,
        direction: m.direction,
        kind: m.kind,
        body: m.body ?? '',
        at: m.createdAt,
        media: m.waMessageId && mediaIds.has(m.waMessageId) ? m.waMessageId : null,
      })),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
