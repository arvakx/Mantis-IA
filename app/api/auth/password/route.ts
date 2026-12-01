import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { authAccounts } from '@/db/schema';
import { hashPassword, sha256, validatePassword, verifyPassword } from '@/lib/auth/password';
import { currentSessionHash, revokeSessions, tooManyAttempts } from '@/lib/auth/recovery';
import { RESET_MAX_ATTEMPTS } from '@/lib/auth/reset-rules';
import { hasValidOrigin } from '@/lib/auth/request';
import { getMantisUser } from '@/lib/auth/session';

/** Cambiar la contraseña estando dentro. Cierra las demás sesiones de la cuenta y conserva esta. */
export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return Response.json({ error: 'Origen de solicitud no permitido.' }, { status: 403 });
  const user = await getMantisUser();
  if (!user) return Response.json({ error: 'Inicia sesión.' }, { status: 401 });
  const accountId = user.userId.replace(/^mantis:/, '');
  const payload = (await request.json().catch(() => ({}))) as { current?: string; next?: string };
  if (await tooManyAttempts(await sha256(`pwd|${accountId}`), RESET_MAX_ATTEMPTS)) {
    return Response.json({ error: 'Demasiados intentos. Espera 15 minutos antes de intentar nuevamente.' }, { status: 429 });
  }
  const db = getDb();
  const [account] = await db.select().from(authAccounts).where(eq(authAccounts.id, accountId)).limit(1);
  if (!account || !await verifyPassword(payload.current ?? '', account.passwordHash, account.passwordSalt, account.passwordIterations)) {
    return Response.json({ error: 'La contraseña actual no coincide.' }, { status: 400 });
  }
  const next = payload.next ?? '';
  const passwordError = validatePassword(next);
  if (passwordError) return Response.json({ error: passwordError }, { status: 400 });
  if (next === payload.current) return Response.json({ error: 'La contraseña nueva debe ser distinta de la actual.' }, { status: 400 });
  const credentials = await hashPassword(next);
  await db.update(authAccounts).set({ passwordHash: credentials.hash, passwordSalt: credentials.salt, passwordIterations: credentials.iterations, updatedAt: new Date().toISOString() }).where(eq(authAccounts.id, accountId));
  await revokeSessions(accountId, await currentSessionHash());
  return Response.json({ ok: true });
}
