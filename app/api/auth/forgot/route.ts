import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { authAccounts } from '@/db/schema';
import { isValidEmail, normalizeEmail, sha256 } from '@/lib/auth/password';
import { issueResetToken, tooManyAttempts } from '@/lib/auth/recovery';
import { FORGOT_MAX_ATTEMPTS } from '@/lib/auth/reset-rules';
import { clientAddress, hasValidOrigin } from '@/lib/auth/request';
import { mailConfig, resetMessage, sendEmail } from '@/lib/notifications';

// Siempre responde lo mismo exista o no la cuenta, para no revelar quién tiene cuenta.
const GENERIC = { ok: true, message: 'Si el correo tiene una cuenta, enviaremos las instrucciones para crear una contraseña nueva. Si no llega, pídele a tu responsable un código de restablecimiento.' };

export async function POST(request: Request) {
  if (!hasValidOrigin(request)) return Response.json({ error: 'Origen de solicitud no permitido.' }, { status: 403 });
  const payload = (await request.json().catch(() => ({}))) as { email?: string };
  const email = normalizeEmail(payload.email ?? '');
  if (!isValidEmail(email)) return Response.json({ error: 'Escribe un correo válido.' }, { status: 400 });
  const ip = clientAddress(request);
  if (await tooManyAttempts(await sha256(`forgot|${ip}|${email}`), FORGOT_MAX_ATTEMPTS) || await tooManyAttempts(await sha256(`forgot-ip|${ip}`), 12)) {
    return Response.json({ error: 'Demasiadas solicitudes. Espera 15 minutos antes de intentar nuevamente.' }, { status: 429 });
  }
  const [account] = await getDb().select().from(authAccounts).where(eq(authAccounts.email, email)).limit(1);
  if (account?.status === 'active') {
    const { token } = await issueResetToken(account.id, 'self', null);
    const config = mailConfig(env as unknown as Record<string, unknown>);
    if (config) {
      const message = resetMessage({ name: account.fullName, link: `${new URL(request.url).origin}/restablecer?token=${encodeURIComponent(token)}` });
      await sendEmail(config, { to: account.email, ...message }).catch(() => undefined);
    }
  }
  return Response.json(GENERIC);
}
