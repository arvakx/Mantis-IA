import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { authAccounts, authAttempts } from '@/db/schema';
import { normalizeEmail, sha256, verifyPassword } from '@/lib/auth/password';
import { clientAddress, hasValidOrigin } from '@/lib/auth/request';
import { createMantisSession } from '@/lib/auth/session';

const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;

async function attemptKey(request: Request, email: string) {
  return sha256(`${clientAddress(request)}|${email}`);
}

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return Response.json({ error: 'Origen de solicitud no permitido.' }, { status: 403 });
  const payload = (await request.json()) as { email?: string; password?: string };
  const email = normalizeEmail(payload.email ?? '');
  const password = payload.password ?? '';
  const key = await attemptKey(request, email);
  const db = getDb();
  const timestamp = new Date();
  const [attempt] = await db.select().from(authAttempts).where(eq(authAttempts.key, key)).limit(1);
  if (attempt?.blockedUntil && new Date(attempt.blockedUntil) > timestamp) {
    return Response.json({ error: 'Demasiados intentos. Espera 15 minutos antes de intentar nuevamente.' }, { status: 429 });
  }

  const [account] = await db.select().from(authAccounts).where(eq(authAccounts.email, email)).limit(1);
  const valid = account?.status === 'active'
    ? await verifyPassword(password, account.passwordHash, account.passwordSalt, account.passwordIterations)
    : false;

  if (!valid || !account) {
    const windowExpired = !attempt || timestamp.getTime() - new Date(attempt.windowStartedAt).getTime() > WINDOW_MS;
    const attempts = windowExpired ? 1 : attempt.attempts + 1;
    const blockedUntil = attempts >= MAX_ATTEMPTS ? new Date(timestamp.getTime() + WINDOW_MS).toISOString() : null;
    await db
      .insert(authAttempts)
      .values({ key, attempts, windowStartedAt: windowExpired ? timestamp.toISOString() : attempt.windowStartedAt, blockedUntil, updatedAt: timestamp.toISOString() })
      .onConflictDoUpdate({
        target: authAttempts.key,
        set: { attempts, windowStartedAt: windowExpired ? timestamp.toISOString() : attempt?.windowStartedAt ?? timestamp.toISOString(), blockedUntil, updatedAt: timestamp.toISOString() },
      });
    return Response.json({ error: 'El correo o la contraseña no coinciden.' }, { status: 401 });
  }

  await db.delete(authAttempts).where(eq(authAttempts.key, key));
  await createMantisSession(account.id, request.headers.get('user-agent') ?? '');
  return Response.json({ ok: true });
}
