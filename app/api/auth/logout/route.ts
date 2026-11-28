import { destroyMantisSession } from '@/lib/auth/session';
import { hasValidOrigin } from '@/lib/auth/request';

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return Response.json({ error: 'Origen de solicitud no permitido.' }, { status: 403 });
  await destroyMantisSession();
  return Response.json({ ok: true });
}
