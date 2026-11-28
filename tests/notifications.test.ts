import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignmentMessage, daysLate, digestMessage, mailConfig, sendEmail } from '../lib/notifications';

void test('daysLate cuenta solo días de atraso', () => {
  assert.equal(daysLate('2026-11-20', '2026-11-27'), 7);
  assert.equal(daysLate('2026-11-27', '2026-11-27'), 0);
  assert.equal(daysLate('2026-12-01', '2026-11-27'), 0);
  assert.equal(daysLate(null, '2026-11-27'), 0);
  assert.equal(daysLate('2026-11-26T10:00:00Z', '2026-11-27'), 1);
});

void test('el aviso de asignación dice quién, qué, dónde y cuándo, sin saltos de línea en el asunto', () => {
  const m = assignmentMessage({ labName: 'Lab Química', name: 'Ana', orderCode: 'OT-1', task: 'Limpiar\nóptica', assetCode: 'MIC-01', assetName: 'Microscopio', dueAt: '2026-12-05', assignedBy: 'Luis', appUrl: 'https://mantis.example/' });
  assert.ok(!/[\r\n]/.test(m.subject));
  assert.match(m.subject, /MIC-01/);
  for (const piece of ['Hola Ana', 'Luis te asignó', 'OT-1', 'Microscopio', 'dic', 'https://mantis.example/product']) assert.ok(m.body.includes(piece), piece);
});

void test('el resumen no se genera si no hay vencidos y limita la lista', () => {
  const base = { labName: 'Lab', name: 'Ana', today: '2026-11-27', appUrl: 'https://x.test' };
  assert.equal(digestMessage({ ...base, overduePlans: [], overdueOrders: [] }), null);
  const many = Array.from({ length: 20 }, (_, i) => ({ title: `Plan ${i}`, asset: `EQ-${i}`, due: '2026-11-20' }));
  const m = digestMessage({ ...base, overduePlans: many, overdueOrders: [{ title: 'Orden', asset: 'EQ-1', due: '2026-11-26' }] })!;
  assert.match(m.subject, /21 pendientes vencidos/);
  assert.match(m.body, /Órdenes vencidas \(1\)/);
  assert.match(m.body, /Planes preventivos vencidos \(20\)/);
  assert.match(m.body, /y 5 más/);
  assert.match(m.body, /1 día de atraso/);
  assert.match(m.body, /7 días de atraso/);
  assert.match(digestMessage({ ...base, overduePlans: [many[0]], overdueOrders: [] })!.subject, /1 pendiente vencido/);
});

void test('sin proveedor configurado no se envía nada; los avisos quedan guardados', () => {
  assert.equal(mailConfig({}), null);
  assert.equal(mailConfig({ MAIL_PROVIDER: 'resend' }), null);
  assert.equal(mailConfig({ MAIL_PROVIDER: 'resend', RESEND_API_KEY: 'k' }), null);
  assert.deepEqual(mailConfig({ MAIL_PROVIDER: 'console' }), { provider: 'console' });
  assert.equal(mailConfig({ MAIL_PROVIDER: 'resend', RESEND_API_KEY: 'k', MAIL_FROM: 'Mantis <a@b.co>' })?.provider, 'resend');
});

void test('el envío por servicio externo manda lo correcto y reporta fallos', async () => {
  const config = { provider: 'resend' as const, apiKey: 'secreta', from: 'Mantis <avisos@lab.test>' };
  let seen: { url: string; init: RequestInit } | null = null;
  const ok = await sendEmail(config, { to: 'ana@lab.test', subject: 'Asunto', body: 'Cuerpo' }, { fetchImpl: (async (url: string, init: RequestInit) => { seen = { url, init }; return new Response('{}', { status: 200 }); }) as unknown as typeof fetch });
  assert.deepEqual(ok, { ok: true });
  assert.equal(seen!.url, 'https://api.resend.com/emails');
  assert.equal((seen!.init.headers as Record<string, string>).Authorization, 'Bearer secreta');
  assert.deepEqual(JSON.parse(seen!.init.body as string), { from: config.from, to: ['ana@lab.test'], subject: 'Asunto', text: 'Cuerpo' });

  const rejected = await sendEmail(config, { to: 'a@b.co', subject: 's', body: 'b' }, { fetchImpl: (async () => new Response('dominio no verificado', { status: 422 })) as unknown as typeof fetch });
  assert.equal(rejected.ok, false);
  assert.match((rejected as { error: string }).error, /422/);
  const down = await sendEmail(config, { to: 'a@b.co', subject: 's', body: 'b' }, { fetchImpl: (async () => { throw new Error('sin red'); }) as unknown as typeof fetch });
  assert.equal(down.ok, false);
  assert.match((down as { error: string }).error, /sin red/);
});

void test('el modo consola imprime el correo y cuenta como enviado', async () => {
  const lines: string[] = [];
  const r = await sendEmail({ provider: 'console' }, { to: 'ana@lab.test', subject: 'Hola', body: 'Texto' }, { log: l => lines.push(l) });
  assert.deepEqual(r, { ok: true });
  assert.match(lines[0], /ana@lab\.test/);
});
