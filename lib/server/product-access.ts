import 'server-only';

import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { laboratories, memberships, organizations, users } from '@/db/schema';
import type { MantisUser } from '@/lib/auth/session';
import { can, type ProductAction, type ProductRole } from '@/lib/permissions';

export async function findProductWorkspace(identity: MantisUser) {
  const db = getDb();
  const [row] = await db
    .select({
      userId: users.id,
      role: memberships.role,
      organizationId: organizations.id,
      organizationName: organizations.name,
      laboratoryId: laboratories.id,
      laboratoryCode: laboratories.code,
      laboratoryName: laboratories.name,
      laboratoryLocation: laboratories.location,
      timezone: laboratories.timezone,
    })
    .from(users)
    .innerJoin(memberships, eq(memberships.userId, users.id))
    .innerJoin(organizations, eq(organizations.id, memberships.organizationId))
    .innerJoin(
      laboratories,
      and(eq(laboratories.organizationId, organizations.id), eq(laboratories.id, memberships.laboratoryId)),
    )
    .where(and(eq(users.externalIdentityId, identity.userId), eq(users.status, 'active'), eq(organizations.status, 'active'), eq(laboratories.status, 'active')))
    .limit(1);

  return row ?? null;
}

export function requireProductPermission(
  workspace: Awaited<ReturnType<typeof findProductWorkspace>>,
  action: ProductAction,
) {
  if (!workspace) throw new ProductAccessError('Primero debes configurar tu laboratorio.', 409);
  if (!can(workspace.role as ProductRole, action)) {
    throw new ProductAccessError('Tu rol no permite realizar esta acción.', 403);
  }
  return workspace;
}

export class ProductAccessError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
