// Prueba de integración de los avisos por correo (bandeja de salida, asignación, resumen de vencidos).
// Solo contra el servidor local (vinext dev), SIN servicio de correo configurado: los avisos quedan pendientes.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/notifications.integration.mjs
import assert from 'node:assert/strict';
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Solo se permite el servidor local.');
const stamp = Date.now(); const password = 'Mantis-Local-QA-2026!';
const WS = '/api/product/workspace';

async function account(name) {
  const email = `${name}-${stamp}@example.test`;
  const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password, fullName: `QA ${name}` }) });
  assert.equal(r.status, 201, await r.text()); return { email, cookie: r.headers.get('set-cookie').split(';')[0] };
}
async function api(who, payload, path = WS, expected = 200) {
  const r = await fetch(`${base}${path}`, { method: payload ? 'POST' : 'GET', headers: { cookie: who?.cookie ?? '', origin: base, ...(payload ? { 'content-type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const text = await r.text(); assert.equal(r.status, expected, text); return text ? JSON.parse(text) : {};
}

const owner = await account('propietario'), tech = await account('tecnico'), viewer = await account('observador'), outsider = await account('externo');
await api(owner, { action: 'onboard', organizationName: 'QA Avisos', laboratoryName: 'Lab avisos', laboratoryCode: 'QA1' });
await api(tech, { action: 'join', token: (await api(owner, { action: 'invite', role: 'technician' })).token });
await api(viewer, { action: 'join', token: (await api(owner, { action: 'invite', role: 'viewer' })).token });
await api(outsider, { action: 'onboard', organizationName: 'Otro', laboratoryName: 'Otro lab', laboratoryCode: 'OT1' });
const members = (await api(owner, null, `${WS}?view=work`)).members;
const idOf = u => members.find(m => m.email === u.email).id;
const inbox = who => api(who, null, `${WS}?notifications=1`);

// Un plan ya vencido y su orden
const asset = await api(owner, { action: 'create_asset', code: 'AV-01', name: 'Autoclave', type: 'Esterilización', location: 'Sala 1', meterType: 'none' });
await api(owner, { action: 'create_plan', assetId: asset.assetId, title: 'Verificación de autoclave', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: '2026-09-01', procedure: 'Verificar ciclo.', source: 'Manual QA' });
await api(owner, { action: 'create_order', planId: (await api(owner, null, `${WS}?view=plans`)).items[0].id });
let order = (await api(owner, null, `${WS}?view=work`)).items[0];
const refresh = async () => { order = (await api(owner, null, `${WS}?view=work`)).items[0]; };
const assign = async (who, to, expected = 200) => { await api(who, { action: 'order_action', operation: 'assign', orderId: order.id, version: order.version, assignedUserId: idOf(to) }, WS, expected); await refresh(); };

assert.deepEqual((await inbox(owner)).counts, { pending: 0, sent: 0, failed: 0 });

// 1) Al asignar se guarda un aviso para la persona asignada (no se envía: no hay servicio de correo)
await assign(owner, tech);
let box = await inbox(owner);
assert.equal(box.configured, false); assert.equal(box.provider, null);
assert.equal(box.counts.pending, 1);
assert.equal(box.recent[0].kind, 'assignment'); assert.equal(box.recent[0].to_email, tech.email); assert.equal(box.recent[0].status, 'pending');
assert.match(box.recent[0].subject, /Verificación de autoclave/);
console.log('PASS asignar guarda un aviso pendiente para quien recibe la orden');

// 2) Asignarse a uno mismo no avisa; quien desactivó los avisos no recibe
await assign(owner, owner);
assert.equal((await inbox(owner)).counts.pending, 1);
const mine = await api(tech, null, `${WS}?view=work`); assert.equal(mine.notifyEmail, true);
await api(tech, { action: 'set_notifications', enabled: false });
assert.equal((await api(tech, null, `${WS}?view=work`)).notifyEmail, false);
await assign(owner, tech);
assert.equal((await inbox(owner)).counts.pending, 1, 'con los avisos desactivados no se crea otro');
await api(tech, { action: 'set_notifications', enabled: true });
console.log('PASS sin avisos a uno mismo ni a quien los desactivó');

// 3) Resumen de vencidos: propietario (plan + orden) y técnico (su orden); el observador no
const first = await api(owner, { action: 'generate_digest' });
assert.equal(first.created, 2, JSON.stringify(first));
box = await inbox(owner);
const digests = box.recent.filter(n => n.kind === 'overdue_digest');
assert.equal(digests.length, 2);
const ownerDigest = digests.find(d => d.to_email === owner.email), techDigest = digests.find(d => d.to_email === tech.email);
assert.match(ownerDigest.subject, /2 pendientes vencidos/);
assert.match(techDigest.subject, /1 pendiente vencido/);
assert.ok(!digests.some(d => d.to_email === viewer.email));
const again = await api(owner, { action: 'generate_digest' });
assert.equal(again.created, 0, 'repetir el mismo día no duplica');
console.log('PASS resumen diario: contenido por persona, sin observadores y sin duplicados');

// 4) Enviar sin proveedor: nada sale, todo queda en espera
const sent = await api(owner, { action: 'send_notifications' });
assert.equal(sent.configured, false); assert.equal(sent.sent, 0); assert.ok(sent.waiting >= 3);
assert.equal((await inbox(owner)).counts.sent, 0);
console.log('PASS sin servicio de correo los avisos esperan sin perderse');

// 5) Permisos, aislamiento y programador
await api(tech, null, `${WS}?notifications=1`, 403);
await api(tech, { action: 'generate_digest' }, WS, 403);
await api(tech, { action: 'send_notifications' }, WS, 403);
assert.deepEqual((await inbox(outsider)).counts, { pending: 0, sent: 0, failed: 0 });
const cron = await fetch(`${base}/api/product/notifications`, { method: 'POST', headers: { origin: base, 'x-cron-secret': 'cualquiera' } });
assert.equal(cron.status, 404); // el programador no está configurado en local
console.log('PASS permisos, aislamiento entre laboratorios y programador cerrado por defecto');
console.log('PASS QA de avisos completa');
