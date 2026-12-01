// Mensajes y envío de avisos por correo. Sin base de datos: todo aquí se puede probar solo.

export type Message = { subject: string; body: string };

const DAY_MS = 86400000;

function dayText(value: string | null | undefined) {
  if (!value) return 'sin fecha';
  const d = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Días de atraso de una fecha límite (0 si no está vencida). */
export function daysLate(due: string | null | undefined, today: string) {
  if (!due) return 0;
  const diff = Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due.slice(0, 10)}T00:00:00Z`)) / DAY_MS);
  return Number.isFinite(diff) && diff > 0 ? diff : 0;
}

const link = (appUrl: string) => `${appUrl.replace(/\/$/, '')}/product`;
const clean = (s: unknown) => (typeof s === 'string' ? s : typeof s === 'number' ? String(s) : '').replace(/[\r\n]+/g, ' ').trim();

export function assignmentMessage(i: {
  labName: string; name: string; orderCode: string; task: string; assetCode: string; assetName: string;
  dueAt: string | null; assignedBy: string; appUrl: string;
}): Message {
  return {
    subject: `Nueva orden asignada: ${clean(i.task)} (${clean(i.assetCode)})`,
    body: [
      `Hola ${clean(i.name)},`,
      '',
      `${clean(i.assignedBy)} te asignó una orden de trabajo en ${clean(i.labName)}:`,
      '',
      `  Orden: ${clean(i.orderCode)}`,
      `  Tarea: ${clean(i.task)}`,
      `  Equipo: ${clean(i.assetCode)} · ${clean(i.assetName)}`,
      `  Vence: ${dayText(i.dueAt)}`,
      '',
      `Ábrela aquí: ${link(i.appUrl)}`,
      '',
      'Recibes este aviso porque tu cuenta tiene activados los avisos por correo. Puedes desactivarlos en Mantis, abajo a la izquierda.',
    ].join('\n'),
  };
}

export type DigestItem = { title: string; asset: string; due: string | null };

const MAX_LISTED = 15;
function listItems(items: DigestItem[], today: string) {
  const shown = items.slice(0, MAX_LISTED).map(it => {
    const late = daysLate(it.due, today);
    return `  - ${clean(it.title)} (${clean(it.asset)}) · venció el ${dayText(it.due)}${late > 0 ? `, ${late} ${late === 1 ? 'día' : 'días'} de atraso` : ''}`;
  });
  if (items.length > MAX_LISTED) shown.push(`  … y ${items.length - MAX_LISTED} más.`);
  return shown;
}

/** Resumen diario de vencidos. Devuelve null si no hay nada vencido (no se envía correo vacío). */
export function digestMessage(i: {
  labName: string; name: string; today: string; overduePlans: DigestItem[]; overdueOrders: DigestItem[]; appUrl: string;
}): Message | null {
  const total = i.overduePlans.length + i.overdueOrders.length;
  if (total === 0) return null;
  const lines = [`Hola ${clean(i.name)},`, '', `Resumen de ${clean(i.labName)} al ${dayText(i.today)}:`];
  if (i.overdueOrders.length) lines.push('', `Órdenes vencidas (${i.overdueOrders.length}):`, ...listItems(i.overdueOrders, i.today));
  if (i.overduePlans.length) lines.push('', `Planes preventivos vencidos (${i.overduePlans.length}):`, ...listItems(i.overduePlans, i.today));
  lines.push('', `Revísalos aquí: ${link(i.appUrl)}`, '', 'Recibes este resumen porque tu cuenta tiene activados los avisos por correo. Solo se envía cuando hay algo vencido.');
  return { subject: `Mantis: ${total} ${total === 1 ? 'pendiente vencido' : 'pendientes vencidos'} en ${clean(i.labName)}`, body: lines.join('\n') };
}

// ---------- Envío ----------

export type MailConfig = { provider: 'resend' | 'console'; apiKey?: string; from?: string } | null;
export type SendResult = { ok: true } | { ok: false; error: string };

/** Lee la configuración de correo. Sin proveedor configurado devuelve null: los avisos quedan guardados sin enviarse. */
export function mailConfig(env: Record<string, unknown>): MailConfig {
  const provider = typeof env.MAIL_PROVIDER === 'string' ? env.MAIL_PROVIDER.toLowerCase() : '';
  if (provider === 'console') return { provider: 'console' };
  if (provider === 'resend' && typeof env.RESEND_API_KEY === 'string' && env.RESEND_API_KEY && typeof env.MAIL_FROM === 'string' && env.MAIL_FROM) {
    return { provider: 'resend', apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM };
  }
  return null;
}

export async function sendEmail(
  config: NonNullable<MailConfig>,
  mail: { to: string; subject: string; body: string },
  deps: { fetchImpl?: typeof fetch; log?: (line: string) => void } = {},
): Promise<SendResult> {
  if (config.provider === 'console') {
    (deps.log ?? console.log)(`[correo de prueba] Para: ${mail.to}\nAsunto: ${mail.subject}\n\n${mail.body}\n`);
    return { ok: true };
  }
  try {
    const response = await (deps.fetchImpl ?? fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.from, to: [mail.to], subject: mail.subject, text: mail.body }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return { ok: true };
    const detail = (await response.text().catch(() => '')).slice(0, 200);
    return { ok: false, error: `El servicio de correo respondió ${response.status}. ${detail}`.trim() };
  } catch (e) {
    return { ok: false, error: `No se pudo contactar el servicio de correo: ${(e as Error).message}`.slice(0, 250) };
  }
}

/** Correo de «olvidé mi contraseña» con el enlace de un solo uso (vence en 1 hora). */
export function resetMessage(i: { name: string; link: string }): Message {
  return {
    subject: 'Mantis-IA: crea una contraseña nueva',
    body: [
      `Hola ${clean(i.name)},`,
      '',
      'Recibimos una solicitud para crear una contraseña nueva en tu cuenta de Mantis-IA.',
      '',
      `Abre este enlace (sirve una sola vez y vence en 1 hora): ${i.link}`,
      '',
      'Si no fuiste tú, ignora este correo: tu contraseña actual sigue funcionando.',
    ].join('\n'),
  };
}
