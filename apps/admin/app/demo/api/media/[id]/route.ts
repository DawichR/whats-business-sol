import { repos } from '../../../../../lib/db.ts';
import { isSimPhone, simulatorOn } from '../../../../../lib/simulator.ts';

/** A file sent from the simulator, shown back in that simulator chat only. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!simulatorOn()) return new Response('No encontrado', { status: 404 });
  const { id } = await params;
  const phone = new URL(req.url).searchParams.get('phone') ?? '';
  const file = await (await repos()).media.get(id);
  if (!file || !isSimPhone(phone) || file.phone !== phone) return new Response('No encontrado', { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.mimeType,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
