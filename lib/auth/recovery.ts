import 'server-only';

import { and, eq, ne } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { getDb } from '@/db';
import { authAccounts, authAttempts, authSessions, passwordResets } from '@/db/schema';
import { createSessionToken, hashPassword, sha256 } from './password';
import { ATTEMPT_WINDOW_MS, resetExpiry, resetUsable } from './reset-rules';

/** Cuenta un intento y dice si ya se pasó del límite (usa la misma tabla que el inicio de sesión). */
export async function tooManyAttempts(key: string, max: number): Promise<boolean> {
  const db = getDb();
  const now = new Date();
  const [row] = await db.select().from(authAttempts).where(eq(authAttempts.key, key)).limit(1);
  if (row?.blockedUntil && new Date(row.blockedUntil) > now) return true;
  const expired = !row || now.getTime() - new Date(row.windowStartedAt).getTime() > ATTEMPT_WINDOW_MS;
  const attempts = expired ? 1 : row.attempts + 1;
  const blockedUntil = attempts > max ? new Date(now.getTime() + ATTEMPT_WINDOW_MS).toISOString() : null;
  const windowStartedAt = expired ? now.toISOString() : row.windowStartedAt;
  await db
    .insert(authAttempts)
    .values({ key, attempts, windowStartedAt, blockedUntil, updatedAt: now.toISOString() })
    .onConflictDoUpdate({ target: authAttempts.key, set: { attempts, windowStartedAt, blockedUntil, updatedAt: now.toISOString() } });
  return attempts > max;
}

/** Crea un código de un solo uso. Devuelve el código en claro (solo aquí); en la base queda su huella. */
export async function issueResetToken(accountId: string, issuedBy: 'self' | 'manager', issuedByUserId: string | null) {
  const token = createSessionToken();
  const now = new Date();
  const expiresAt = resetExpiry(now);
  const db = getDb();
  // Un código nuevo anula los anteriores sin usar de esa cuenta.
  await db.update(passwordResets).set({ usedAt: now.toISOString() }).where(and(eq(passwordResets.accountId, accountId), eq(passwordResets.issuedBy, issuedBy)));
  await db.insert(passwordResets).values({
    id: crypto.randomUUID(), accountId, tokenHash: await sha256(token), expiresAt, usedAt: null, issuedBy, issuedByUserId, createdAt: now.toISOString(),
  });
  return { token, expiresAt };
}

/** Cierra todas las sesiones de la cuenta (menos la indicada, si se pasa su huella). */
export async function revokeSessions(accountId: string, exceptTokenHash?: string) {
  const db = getDb();
  await db.delete(authSessions).where(exceptTokenHash ? and(eq(authSessions.accountId, accountId), ne(authSessions.tokenHash, exceptTokenHash)) : eq(authSessions.accountId, accountId));
}

export async function currentSessionHash(): Promise<string | undefined> {
  const token = (await cookies()).get('mantis_session')?.value;
  return token ? sha256(token) : undefined;
}

/** Usa un código para poner una contraseña nueva. Devuelve false si el código no sirve. */
export async function consumeResetToken(token: string, newPassword: string): Promise<boolean> {
  const db = getDb();
  const tokenHash = await sha256(token);
  const [row] = await db.select().from(passwordResets).where(eq(passwordResets.tokenHash, tokenHash)).limit(1);
  if (!resetUsable(row, new Date())) return false;
  const now = new Date().toISOString();
  // Se marca como usado primero: si dos personas lo envían a la vez, solo una gana.
  const claimed = await db.update(passwordResets).set({ usedAt: now }).where(and(eq(passwordResets.id, row.id), eq(passwordResets.tokenHash, tokenHash))).returning({ id: passwordResets.id });
  if (claimed.length === 0) return false;
  const credentials = await hashPassword(newPassword);
  await db.update(authAccounts).set({ passwordHash: credentials.hash, passwordSalt: credentials.salt, passwordIterations: credentials.iterations, updatedAt: now }).where(eq(authAccounts.id, row.accountId));
  await revokeSessions(row.accountId);
  return true;
}
