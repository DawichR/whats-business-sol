import { isSignedIn } from '../../../lib/auth.ts';
import { repos } from '../../../lib/db.ts';

/** Serves a file a customer sent (only to signed-in admins). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return new Response('No autorizado', { status: 401 });
  const { id } = await params;
  const file = await (await repos()).media.get(id);
  if (!file) return new Response('No encontrado', { status: 404 });
  const name = (file.fileName ?? `archivo-${id}`).replace(/[^\w.\- ]/g, '_');
  return new Response(new Uint8Array(file.data), {
    headers: {
      'Content-Type': file.mimeType,
      'Content-Length': String(file.size),
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
