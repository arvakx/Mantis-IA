import { sha256, validatePassword } from '@/lib/auth/password';
import { consumeResetToken, tooManyAttempts } from '@/lib/auth/recovery';
import { RESET_MAX_ATTEMPTS } from '@/lib/auth/reset-rules';
import { clientAddress, hasValidOrigin } from '@/lib/auth/request';

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return Response.json({ error: 'Origen de solicitud no permitido.' }, { status: 403 });
  const payload = (await request.json().catch(() => ({}))) as { token?: string; password?: string };
  const token = (payload.token ?? '').trim();
  const password = payload.password ?? '';
  if (await tooManyAttempts(await sha256(`reset|${clientAddress(request)}`), RESET_MAX_ATTEMPTS)) {
    return Response.json({ error: 'Demasiados intentos. Espera 15 minutos antes de intentar nuevamente.' }, { status: 429 });
  }
  if (token.length < 20 || token.length > 200) return Response.json({ error: 'El código no es válido o ya venció. Pide uno nuevo.' }, { status: 400 });
  const passwordError = validatePassword(password);
  if (passwordError) return Response.json({ error: passwordError }, { status: 400 });
  if (!await consumeResetToken(token, password)) return Response.json({ error: 'El código no es válido o ya venció. Pide uno nuevo.' }, { status: 400 });
  return Response.json({ ok: true });
}
