import 'server-only';

import { and, eq, gt } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { getDb } from '@/db';
import { authAccounts, authSessions } from '@/db/schema';
import { createSessionToken, sha256 } from './password';

const SESSION_COOKIE = 'mantis_session';
const SESSION_DAYS = 7;

export type MantisUser = {
  userId: string;
  email: string;
  fullName: string;
  displayName: string;
};

export async function createMantisSession(accountId: string, userAgent = '') {
  const token = createSessionToken();
  const tokenHash = await sha256(token);
  const timestamp = new Date();
  const expiresAt = new Date(timestamp.getTime() + SESSION_DAYS * 86_400_000);
  const db = getDb();
  await db.insert(authSessions).values({
    id: crypto.randomUUID(),
    accountId,
    tokenHash,
    expiresAt: expiresAt.toISOString(),
    lastSeenAt: timestamp.toISOString(),
    userAgent: userAgent.slice(0, 300),
    createdAt: timestamp.toISOString(),
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86_400,
  });
}

export async function getMantisUser(): Promise<MantisUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = await sha256(token);
  const db = getDb();
  const [row] = await db
    .select({
      accountId: authAccounts.id,
      email: authAccounts.email,
      fullName: authAccounts.fullName,
    })
    .from(authSessions)
    .innerJoin(authAccounts, eq(authAccounts.id, authSessions.accountId))
    .where(
      and(
        eq(authSessions.tokenHash, tokenHash),
        gt(authSessions.expiresAt, new Date().toISOString()),
        eq(authAccounts.status, 'active'),
      ),
    )
    .limit(1);
  if (!row) return null;
  return {
    userId: `mantis:${row.accountId}`,
    email: row.email,
    fullName: row.fullName,
    displayName: row.fullName,
  };
}

export async function destroyMantisSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const tokenHash = await sha256(token);
    await getDb().delete(authSessions).where(eq(authSessions.tokenHash, tokenHash));
  }
  cookieStore.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}
