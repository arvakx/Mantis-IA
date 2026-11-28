// Prueba de integración: separación de funciones al validar y edición/desactivación de equipos.
// Solo contra el servidor local (vinext dev); crea datos sintéticos. Nunca apuntes a producción.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/duties-and-assets.integration.mjs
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
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64');
async function attach(who, orderId) {
  const form = new FormData(); form.set('orderId', orderId); form.set('file', new Blob([png], { type: 'image/png' }), 'evidencia.png');
  const r = await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: who.cookie, origin: base }, body: form }); assert.equal(r.status, 200, await r.text());
}

const owner = await account('propietario'), boss = await account('responsable'), tech = await account('tecnico');
await api(owner, { action: 'onboard', organizationName: 'QA Funciones', laboratoryName: 'Lab funciones', laboratoryCode: 'QF' });
await api(boss, { action: 'join', token: (await api(owner, { action: 'invite', role: 'manager' })).token });
await api(tech, { action: 'join', token: (await api(owner, { action: 'invite', role: 'technician' })).token });
const members = (await api(owner, null, `${WS}?view=work`)).members;
const idOf = u => members.find(m => m.email === u.email).id;

const asset = await api(owner, { action: 'create_asset', code: 'PH-01', name: 'Medidor de pH', type: 'Medición', location: 'Sala 3', meterType: 'none' });
await api(owner, { action: 'create_plan', assetId: asset.assetId, title: 'Calibración de pH', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: '2026-10-01', procedure: 'Calibrar con soluciones patrón.', source: 'Manual QA' });

// Ejecuta una orden completa hasta "por validar" con la persona indicada; devuelve la orden.
async function runUntilReview(executor) {
  await api(owner, { action: 'create_order', planId: (await api(owner, null, `${WS}?view=plans`)).items[0].id });
  const read = async () => (await api(owner, null, `${WS}?view=work`)).items[0];
  let o = await read();
  const step = async (who, operation, extra = {}, expected = 200) => { await api(who, { action: 'order_action', operation, orderId: o.id, version: o.version, ...extra }, WS, expected); o = await read(); };
  await step(owner, 'assign', { assignedUserId: idOf(executor) });
  await step(executor, 'start');
  await attach(executor, o.id); o = await read();
  await step(executor, 'complete', { performedDay: '2026-11-10', technicianName: 'Ejecutor QA', workSummary: 'Calibración hecha.' });
  assert.equal(o.status, 'completed'); assert.equal(o.executor_user_id, idOf(executor));
  return { order: () => o, step };
}

// 1) Un técnico ejecuta, el responsable valida: caso normal
let flow = await runUntilReview(tech);
await flow.step(boss, 'validate');
console.log('PASS validación normal (la hace otra persona)');

// 2) Un responsable (no propietario) ejecuta: no puede validar su propia ejecución, ni con motivo
flow = await runUntilReview(boss);
const blocked = await api(boss, { action: 'order_action', operation: 'validate', orderId: flow.order().id, version: flow.order().version, selfValidationReason: 'Soy yo' }, WS, 403);
assert.match(blocked.error, /no puedes validarla/);
await flow.step(owner, 'validate'); // otra persona sí puede
console.log('PASS el responsable no valida lo que ejecutó');

// 3) El propietario ejecuta: solo puede validar con excepción y motivo registrado
flow = await runUntilReview(owner);
const selfOrderId = flow.order().id; // tras validar, la orden sale de "Mi trabajo"
const noReason = await api(owner, { action: 'order_action', operation: 'validate', orderId: flow.order().id, version: flow.order().version }, WS, 400);
assert.match(noReason.error, /motivo/);
await flow.step(owner, 'validate', { selfValidationReason: 'Laboratorio de una sola persona' });
const events = (await api(owner, null, `/api/product/evidence?order=${selfOrderId}`)).events;
const validated = events.find(e => e.action === 'order.validate');
assert.equal(JSON.parse(validated.payload).selfValidation, 'Laboratorio de una sola persona');
console.log('PASS el propietario valida lo propio solo con excepción registrada');

// 4) Equipos: editar
await api(owner, { action: 'create_asset', code: 'PH-02', name: 'Otro medidor', type: 'Medición', location: 'Sala 4', meterType: 'none' });
const getAsset = async (id, extra = '') => (await api(owner, null, `${WS}?view=assets${extra}`)).items.find(a => a.id === id);
let a1 = await getAsset(asset.assetId);
const edit = (who, extra = {}, expected = 200) => api(who, { action: 'update_asset', assetId: asset.assetId, version: a1.version, code: 'ph-01', name: 'Medidor de pH portátil', type: 'Medición', location: 'Sala 3', manufacturer: '', model: '', serialNumber: '', ...extra }, WS, expected);
await edit(tech, {}, 403);
await edit(owner, { name: 'Medidor de pH', code: 'PH-01' }, 400); // sin cambios
await edit(owner, { name: '' }, 400);
await edit(owner, { version: 999 }, 409);
await edit(owner, { code: 'PH-02' }, 409); // código repetido
await edit(owner);
a1 = await getAsset(asset.assetId);
assert.equal(a1.name, 'Medidor de pH portátil'); assert.equal(a1.code, 'PH-01');
const evs = (await api(owner, null, `${WS}?view=assets&asset=${asset.assetId}`)).detail.events;
assert.ok(evs.some(e => e.action === 'asset.updated'));
console.log('PASS editar equipo: permisos, validaciones, versión y código repetido');

// 5) Equipos: desactivar / reactivar
const planId = (await api(owner, null, `${WS}?view=plans`)).items[0].id;
const off = (who, extra = {}, expected = 200) => api(who, { action: 'set_asset_active', assetId: asset.assetId, active: false, ...extra }, WS, expected);
await off(tech, { reason: 'x' }, 403);
await off(owner, {}, 400); // motivo obligatorio
await api(owner, { action: 'report_incident', assetId: asset.assetId, task: 'Pantalla rota', priority: 'medium' });
const open = (await api(owner, null, `${WS}?view=work`)).items.find(i => i.task === 'Pantalla rota');
const blockedOff = await off(owner, { reason: 'Baja' }, 409);
assert.match(blockedOff.error, /orden/);
await api(owner, { action: 'order_action', operation: 'cancel', orderId: open.id, version: open.version, reason: 'Falsa alarma' });
await off(owner, { reason: 'Equipo dado de baja' });
assert.equal(await getAsset(asset.assetId), undefined, 'el equipo desactivado no se lista por defecto');
assert.ok(await getAsset(asset.assetId, '&inactive=1'), 'aparece al ver desactivados');
await api(owner, { action: 'report_incident', assetId: asset.assetId, task: 'No debe', priority: 'medium' }, WS, 409);
await api(owner, { action: 'create_order', planId }, WS, 409); // equipo desactivado
a1 = await getAsset(asset.assetId, '&inactive=1');
await edit(owner, { name: 'No debe' }, 409);
await off(owner, { reason: 'otra vez' }, 409);
await api(owner, { action: 'set_asset_active', assetId: asset.assetId, active: true });
assert.ok(await getAsset(asset.assetId));
await api(owner, { action: 'report_incident', assetId: asset.assetId, task: 'Ya funciona de nuevo', priority: 'medium' });
console.log('PASS desactivar y reactivar equipo');
console.log('PASS QA de separación de funciones y equipos completa');
