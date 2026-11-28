import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { authAccounts } from '@/db/schema';
import { createMantisSession } from '@/lib/auth/session';
import { hashPassword, isValidEmail, normalizeEmail, validatePassword } from '@/lib/auth/password';
import { hasValidOrigin } from '@/lib/auth/request';

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return Response.json({ error: 'Origen de solicitud no permitido.' }, { status: 403 });
  const payload = (await request.json()) as { fullName?: string; email?: string; password?: string };
  const fullName = payload.fullName?.trim().slice(0, 120) ?? '';
  const email = normalizeEmail(payload.email ?? '');
  const password = payload.password ?? '';
  if (fullName.length < 3) return Response.json({ error: 'Escribe tu nombre completo.' }, { status: 400 });
  if (!isValidEmail(email)) return Response.json({ error: 'Escribe un correo válido.' }, { status: 400 });
  const passwordError = validatePassword(password);
  if (passwordError) return Response.json({ error: passwordError }, { status: 400 });

  const db = getDb();
  const [existing] = await db.select({ id: authAccounts.id }).from(authAccounts).where(eq(authAccounts.email, email)).limit(1);
  if (existing) return Response.json({ error: 'Ya existe una cuenta con este correo.' }, { status: 409 });

  const credentials = await hashPassword(password);
  const timestamp = new Date().toISOString();
  const accountId = crypto.randomUUID();
  await db.insert(authAccounts).values({
    id: accountId,
    email,
    fullName,
    passwordHash: credentials.hash,
    passwordSalt: credentials.salt,
    passwordIterations: credentials.iterations,
    emailVerified: false,
    status: 'active',
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await createMantisSession(accountId, request.headers.get('user-agent') ?? '');
  return Response.json({ ok: true }, { status: 201 });
}
