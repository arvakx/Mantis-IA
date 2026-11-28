// Prueba de integración del versionado de planes y las listas de verificación.
// Se ejecuta solo contra el servidor local (vinext dev) y crea datos sintéticos. Nunca apuntes a producción.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/plan-versions.integration.mjs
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

const owner = await account('responsable'), tech = await account('tecnico'), outsider = await account('externo');
await api(owner, { action: 'onboard', organizationName: 'QA Versiones', laboratoryName: 'Lab versiones', laboratoryCode: 'QV' });
// El técnico entra con invitación.
const invite = await api(owner, { action: 'invite', role: 'technician' });
await api(tech, { action: 'join', token: invite.token });
const asset = await api(owner, { action: 'create_asset', code: 'MIC-01', name: 'Microscopio', type: 'Óptica', location: 'Sala 2', meterType: 'none' });

// 1) Plan con lista de verificación: nace como versión 1
const steps1 = [
  { text: 'Limpiar la óptica', kind: 'check' },
  { text: 'Presión del compresor', kind: 'number', unit: 'bar' },
  { text: 'Observaciones', kind: 'text', required: false },
];
await api(owner, { action: 'create_plan', assetId: asset.assetId, title: 'Limpieza de microscopio', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: '2026-10-01', procedure: 'Limpiar según manual.', source: 'Manual rev. A', checklist: steps1 });
let plans = await api(owner, null, `${WS}?view=plans`); const plan = plans.items[0];
assert.equal(plan.current_version, 1);
assert.equal(JSON.parse(plan.checklist).length, 3);
assert.equal(plan.next_due_at, '2026-10-31');
let hist = await api(owner, null, `${WS}?planVersions=${plan.id}`);
assert.equal(hist.versions.length, 1); assert.equal(hist.versions[0].change_note, 'Versión inicial');
assert.equal((await api(outsider, null, `${WS}?planVersions=${plan.id}`)).versions, undefined); // sin laboratorio no ve nada
console.log('PASS plan nuevo = versión 1 con su lista de verificación');

// 2) Una orden guarda la versión y copia la lista
await api(owner, { action: 'create_order', planId: plan.id });
let work = await api(owner, null, `${WS}?view=work`); let order = work.items[0];
assert.equal(order.plan_version, 1); assert.equal(JSON.parse(order.checklist).length, 3);
const originalProcedure = order.procedure;

// 3) Editar: validaciones y permisos
const edit = (who, extra = {}, expected = 200) => api(who, {
  action: 'update_plan', planId: plan.id, expectedVersion: 1, title: 'Limpieza de microscopio', triggerType: 'calendar', intervalDays: 60,
  procedure: 'Limpiar según manual rev. B, incluyendo el objetivo 100x.', source: 'Manual rev. B', changeNote: 'El fabricante pasó la limpieza a 60 días.',
  checklist: [...JSON.parse(plan.checklist), { text: 'Revisar objetivo 100x', kind: 'check' }], ...extra,
}, WS, expected);
await edit(tech, {}, 403);
await edit(owner, { changeNote: '' }, 400);
await edit(owner, { title: 'Limpieza de microscopio', triggerType: 'calendar', intervalDays: 30, procedure: 'Limpiar según manual.', source: 'Manual rev. A', checklist: JSON.parse(plan.checklist), changeNote: 'nada' }, 400); // sin cambios reales
await edit(owner, { expectedVersion: 7 }, 409);
await edit(owner, { intervalDays: 0 }, 400);
await edit(owner, { checklist: 'no-es-lista' }, 400);
const saved = await edit(owner); assert.equal(saved.version, 2);
await edit(owner, {}, 409); // la versión esperada ya quedó vieja
console.log('PASS edición: permisos, nota obligatoria, sin cambios vacíos, choque de versiones');

// 4) Resultado: versión 2, vencimiento sin mover, historial completo, orden abierta intacta
plans = await api(owner, null, `${WS}?view=plans`);
assert.equal(plans.items[0].current_version, 2); assert.equal(plans.items[0].interval_days, 60);
assert.equal(plans.items[0].next_due_at, '2026-10-31', 'el vencimiento en curso no debe moverse');
assert.equal(JSON.parse(plans.items[0].checklist).length, 4);
hist = await api(owner, null, `${WS}?planVersions=${plan.id}`);
assert.deepEqual(hist.versions.map(v => v.version), [2, 1]);
assert.equal(hist.versions[0].change_note, 'El fabricante pasó la limpieza a 60 días.');
assert.equal(hist.versions[1].interval_days, 30, 'la versión 1 no se modifica');
assert.equal(JSON.parse(hist.versions[1].checklist).length, 3);
work = await api(owner, null, `${WS}?view=work`); order = work.items[0];
assert.equal(order.plan_version, 1); assert.equal(order.procedure, originalProcedure); assert.equal(JSON.parse(order.checklist).length, 3);
const events = (await api(owner, null, `${WS}?view=assets&asset=${asset.assetId}`)).detail.events;
assert.ok(events.some(e => e.action === 'plan.updated'));
console.log('PASS versión 2 vigente, versión 1 intacta, orden abierta conserva su versión, vencimiento sin mover');

// 5) Ejecutar con lista: pasos obligatorios, número, "no cumple" con nota
const techId = work.members.find(m => m.email === tech.email).id;
const mutate = (who, operation, extra = {}, expected = 200) => api(who, { action: 'order_action', operation, orderId: order.id, version: order.version, ...extra }, WS, expected);
const refresh = async () => { order = (await api(owner, null, `${WS}?view=work`)).items.find(i => i.id === order.id); };
await mutate(owner, 'assign', { assignedUserId: techId }); await refresh();
await mutate(tech, 'start'); await refresh();
const ids = JSON.parse(order.checklist).map(s => s.id);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64');
const form = new FormData(); form.set('orderId', order.id); form.set('file', new Blob([png], { type: 'image/png' }), 'evidencia.png');
const up = await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: tech.cookie, origin: base }, body: form }); assert.equal(up.status, 200, await up.text());
await refresh();
const done = { performedDay: '2026-11-05', technicianName: 'Técnico QA', workSummary: 'Limpieza realizada.' };
const sinLista = await api(tech, { action: 'order_action', operation: 'complete', orderId: order.id, version: order.version, ...done }, WS, 400);
assert.match(sinLista.error, /Paso 1/); assert.match(sinLista.error, /Paso 2/);
const results = (extra = {}) => [{ stepId: ids[0], result: 'pass', ...extra.s1 }, { stepId: ids[1], value: '5,2', ...extra.s2 }];
const bad = await api(tech, { action: 'order_action', operation: 'complete', orderId: order.id, version: order.version, ...done, checklistResults: results({ s1: { result: 'fail' } }) }, WS, 400);
assert.match(bad.error, /nota/);
const nan = await api(tech, { action: 'order_action', operation: 'complete', orderId: order.id, version: order.version, ...done, checklistResults: results({ s2: { value: 'abc' } }) }, WS, 400);
assert.match(nan.error, /no es un número/);
await api(tech, { action: 'order_action', operation: 'complete', orderId: order.id, version: order.version, ...done, checklistResults: results({ s1: { result: 'fail', note: 'Lente rayado' } }) });
await refresh();
const saved1 = JSON.parse(order.checklist_results);
assert.equal(saved1.length, 3); assert.equal(saved1[0].result, 'fail'); assert.equal(saved1[0].note, 'Lente rayado'); assert.equal(saved1[1].value, '5,2');
await mutate(owner, 'validate');
console.log('PASS lista: obligatorios, número, no cumple con nota, resultados guardados');

// 6) Al validar, la frecuencia nueva (60 días) rige desde la ejecución
plans = await api(owner, null, `${WS}?view=plans`);
assert.equal(plans.items[0].next_due_at, '2027-01-04');
console.log('PASS el siguiente vencimiento usa la frecuencia nueva');

// 7) Orden nueva = versión 2 con 4 pasos
await api(owner, { action: 'create_order', planId: plan.id });
work = await api(owner, null, `${WS}?view=work`);
assert.equal(work.items[0].plan_version, 2); assert.equal(JSON.parse(work.items[0].checklist).length, 4);

// 8) Desactivar: motivo obligatorio, deja de listarse y de crear órdenes, historial se conserva
await api(tech, { action: 'set_plan_active', planId: plan.id, active: false, reason: 'x' }, WS, 403);
await api(owner, { action: 'set_plan_active', planId: plan.id, active: false }, WS, 400);
await api(owner, { action: 'set_plan_active', planId: plan.id, active: false, reason: 'Equipo dado de baja del programa' });
await api(owner, { action: 'set_plan_active', planId: plan.id, active: false, reason: 'otra vez' }, WS, 409);
assert.equal((await api(owner, null, `${WS}?view=plans`)).items.length, 0);
await api(owner, { action: 'create_order', planId: plan.id }, WS, 404);
await edit(owner, { expectedVersion: 2, changeNote: 'no debe poder' }, 404);
assert.equal((await api(owner, null, `${WS}?planVersions=${plan.id}`)).versions.length, 2);
await api(owner, { action: 'set_plan_active', planId: plan.id, active: true });
assert.equal((await api(owner, null, `${WS}?view=plans`)).items.length, 1);
console.log('PASS desactivar y reactivar conservan el historial');
console.log('PASS QA de versionado completa');
