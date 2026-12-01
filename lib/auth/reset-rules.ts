// Reglas puras del restablecimiento de contraseña (sin base de datos), para poder probarlas solas.

export const RESET_TTL_MINUTES = 60;
export const FORGOT_MAX_ATTEMPTS = 3;
export const RESET_MAX_ATTEMPTS = 8;
export const REGISTER_MAX_ATTEMPTS = 10;
export const ATTEMPT_WINDOW_MS = 15 * 60_000;

export type ResetRow = { usedAt: string | null; expiresAt: string };

/** Un código sirve una sola vez y solo hasta su vencimiento. */
export function resetUsable(row: ResetRow | undefined | null, now: Date): boolean {
  if (!row || row.usedAt) return false;
  const expires = Date.parse(row.expiresAt);
  return Number.isFinite(expires) && expires > now.getTime();
}

export function resetExpiry(now: Date): string {
  return new Date(now.getTime() + RESET_TTL_MINUTES * 60_000).toISOString();
}

/**
 * Quién puede entregar un código de restablecimiento a quién (dentro del mismo laboratorio):
 * el Propietario a cualquiera que no sea Propietario; el Responsable solo a técnicos y observadores.
 * Nadie lo hace para sí mismo (para eso está «Cambiar contraseña»).
 */
export function canIssueReset(actorRole: string, targetRole: string, sameUser: boolean): boolean {
  if (sameUser) return false;
  if (actorRole === 'owner') return targetRole !== 'owner';
  if (actorRole === 'manager') return targetRole === 'technician' || targetRole === 'viewer';
  return false;
}
