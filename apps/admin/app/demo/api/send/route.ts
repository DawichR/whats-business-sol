import { botApi } from '../../../../lib/bot-api.ts';
import { clientIp, isSimPhone, rateLimited, simulatorOn } from '../../../../lib/simulator.ts';

const MAX_FILE = 8 * 1024 * 1024;

/** A message typed (or a file attached) in the public simulator → the bot's /api/simulate. */
export async function POST(req: Request) {
  if (!simulatorOn()) return Response.json({ error: 'Simulador desactivado.' }, { status: 404 });
  if (rateLimited(clientIp(req))) {
    return Response.json({ error: 'Demasiados mensajes seguidos. Espere un minuto.' }, { status: 429 });
  }
  const form = await req.formData();
  const from = String(form.get('from') ?? '');
  const name = String(form.get('name') ?? '').slice(0, 60);
  const text = String(form.get('text') ?? '').slice(0, 4000);
  const file = form.get('file');
  if (!isSimPhone(from)) return Response.json({ error: 'Sesión de simulador no válida.' }, { status: 400 });

  let media: { base64: string; mimeType: string; fileName: string } | undefined;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE) return Response.json({ error: 'El archivo supera 8 MB.' }, { status: 413 });
    media = {
      base64: Buffer.from(await file.arrayBuffer()).toString('base64'),
      mimeType: file.type || 'application/octet-stream',
      fileName: file.name,
    };
  }
  if (!text.trim() && !media) return Response.json({ error: 'Escriba un mensaje.' }, { status: 400 });

  try {
    const r = await botApi<{ id: string }>('/api/simulate', {
      method: 'POST',
      body: { from, name, text, ...(media ? { media } : {}) },
    });
    return Response.json({ ok: true, id: r.id });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 });
  }
}
