// Prueba de integración: copiar planes a otros equipos, ver/reactivar planes desactivados y hoja de vida del equipo.
// Solo contra el servidor local; crea datos sintéticos.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/plans-and-sheet.integration.mjs
import assert from 'node:assert/strict';
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Solo se permite el servidor local.');
const stamp = Date.now(); const password = 'Mantis-Local-QA-2026!'; const WS = '/api/product/workspace';
const bogota = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayOffset = n => bogota.format(new Date(Date.now() + n * 86400000));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64');

async function account(name) {
  const email = `${name}-${stamp}@example.test`;
  const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password, fullName: `QA ${name}` }) });
  assert.equal(r.status, 201, await r.text()); return { email, cookie: r.headers.get('set-cookie').split(';')[0] };
}
async function api(who, payload, path = WS, expected = 200) {
  const r = await fetch(`${base}${path}`, { method: payload ? 'POST' : 'GET', headers: { cookie: who?.cookie ?? '', origin: base, ...(payload ? { 'content-type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const text = await r.text(); assert.equal(r.status, expected, text); return text ? JSON.parse(text) : {};
}

const owner = await account('propietario'), tech = await account('tecnico'), outsider = await account('externo');
await api(owner, { action: 'onboard', organizationName: 'QA Copias', laboratoryName: 'Lab copias', laboratoryCode: 'QC' });
await api(tech, { action: 'join', token: (await api(owner, { action: 'invite', role: 'technician' })).token });
await api(outsider, { action: 'onboard', organizationName: 'Otro', laboratoryName: 'Otro lab', laboratoryCode: 'OT' });
const techId = (await api(owner, null, `${WS}?view=work`)).members.find(m => m.email === tech.email).id;

const mk = async (code, extra = {}) => (await api(owner, { action: 'create_asset', code, name: `Equipo ${code}`, type: 'Prueba', meterType: 'none', ...extra })).assetId;
const a1 = await mk('CP-1'), a2 = await mk('CP-2'), a3 = await mk('CP-3'), a4 = await mk('CP-4', { meterType: 'hours', currentValue: 100 });
const checklist = [{ text: 'Limpiar', kind: 'check' }, { text: 'Medir presión', kind: 'number', unit: 'bar' }];
await api(owner, { action: 'create_plan', assetId: a1, title: 'Limpieza general', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: dayOffset(-10), procedure: 'Limpiar y medir.', source: 'Manual QA', checklist });
const plansOf = async (q = '', extra = '') => (await api(owner, null, `${WS}?view=plans&q=${encodeURIComponent(q)}${extra}`)).items;
const source = (await plansOf('Limpieza general'))[0];

// 1) Copiar a otros equipos
const copy = (who, extra, expected = 200) => api(who, { action: 'copy_plan', planId: source.id, ...extra }, WS, expected);
await copy(tech, { assetIds: [a2] }, 403);
await copy(owner, { assetIds: [] }, 400);
await copy(owner, { assetIds: [a1] }, 400);                                  // solo el mismo equipo = nada que copiar
await copy(owner, { assetIds: Array.from({ length: 51 }, (_, i) => `x${i}`) }, 400);
await copy(owner, { assetIds: [a2], lastCompletedAt: dayOffset(5) }, 400);   // fecha en el futuro
await api(owner, { action: 'copy_plan', planId: 'no-existe', assetIds: [a2] }, WS, 404);
await api(outsider, { action: 'copy_plan', planId: source.id, assetIds: [a2] }, WS, 404); // otro laboratorio no ve este plan
const done = await copy(owner, { assetIds: [a2, a3, a4, 'no-existe'], lastCompletedAt: dayOffset(-20) });
assert.equal(done.created, 3); assert.equal(done.skipped.length, 1);
const all = await plansOf('Limpieza general');
assert.equal(all.length, 4);
const copyOnA2 = all.find(p => p.asset_code === 'CP-2');
assert.equal(copyOnA2.current_version, 1); assert.equal(copyOnA2.next_due_at, dayOffset(10), 'vence 30 días después de la fecha base indicada');
assert.equal(JSON.parse(copyOnA2.checklist).length, 2, 'la lista de verificación viaja con el plan');
const hist = await api(owner, null, `${WS}?planVersions=${copyOnA2.id}`);
assert.match(hist.versions[0].change_note, /Copiado del plan/);
const again = await copy(owner, { assetIds: [a2, a3] });
assert.equal(again.created, 0); assert.equal(again.skipped.length, 2, 'no duplica un plan con el mismo nombre');
console.log('PASS copiar un plan: permisos, límites, fecha base, lista de verificación y sin duplicados');

// Un plan por uso no se copia a equipos sin contador
await api(owner, { action: 'create_plan', assetId: a4, title: 'Revisión por horas', triggerType: 'usage', intervalUsage: 50, lastCompletedUsage: 0, procedure: 'Revisar.', source: 'Manual QA' });
const usagePlan = (await plansOf('Revisión por horas'))[0];
const usageCopy = await api(owner, { action: 'copy_plan', planId: usagePlan.id, assetIds: [a3] });
assert.equal(usageCopy.created, 0); assert.match(usageCopy.skipped[0].reason, /contador/);
console.log('PASS un plan por uso no se copia a equipos sin contador');

// 2) Ver y reactivar planes desactivados
const gone = copyOnA2.id;
await api(owner, { action: 'set_plan_active', planId: gone, active: false, reason: 'Equipo fuera del programa' });
assert.ok(!(await plansOf('Limpieza general')).some(p => p.id === gone));
const inactive = await plansOf('Limpieza general', '&inactive=1');
assert.deepEqual(inactive.map(p => p.id), [gone]);
assert.ok(!inactive[0].active);
await api(owner, { action: 'set_plan_active', planId: gone, active: true });
assert.equal((await plansOf('Limpieza general')).length, 4);
assert.equal((await plansOf('Limpieza general', '&inactive=1')).length, 0);
console.log('PASS ver planes desactivados y reactivarlos');

// 3) Hoja de vida: una orden ejecutada y validada con lista, evidencia y validador
await api(owner, { action: 'create_order', planId: source.id });
let order = (await api(owner, null, `${WS}?view=work&q=Limpieza`)).items.find(o => o.asset_code === 'CP-1');
const step = async (who, operation, extra = {}) => { await api(who, { action: 'order_action', operation, orderId: order.id, version: order.version, ...extra }); order = (await api(owner, null, `${WS}?order=${order.id}`)).order; };
await step(owner, 'assign', { assignedUserId: techId }); await step(tech, 'start');
const form = new FormData(); form.set('orderId', order.id); form.set('file', new Blob([png], { type: 'image/png' }), 'resultado-limpieza.png');
assert.equal((await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: tech.cookie, origin: base }, body: form })).status, 200);
order = (await api(owner, null, `${WS}?order=${order.id}`)).order;
const ids = JSON.parse(order.checklist).map(s => s.id);
await step(tech, 'complete', { performedDay: dayOffset(-1), technicianName: 'Técnico QA', workSummary: 'Limpieza completa.', partsUsed: 'Paño', checklistResults: [{ stepId: ids[0], result: 'pass' }, { stepId: ids[1], value: '5,2' }] });
await step(owner, 'validate');

const sheet = await api(tech, null, `${WS}?lifesheet=${a1}`); // cualquier miembro puede consultarla
assert.equal(sheet.equipment.code, 'CP-1'); assert.equal(sheet.laboratory, 'Lab copias');
assert.equal(sheet.plans.length, 1);
const executed = sheet.orders.find(o => o.id === order.id);
assert.equal(executed.status, 'validated'); assert.equal(executed.validated_by, 'QA propietario'); assert.equal(executed.technician_name, 'Técnico QA');
assert.equal(executed.plan_version, 1); assert.equal(JSON.parse(executed.checklist_results)[1].value, '5,2');
assert.equal(sheet.evidence.filter(e => e.work_order_id === order.id)[0].file_name, 'resultado-limpieza.png');
assert.ok(sheet.events.some(e => e.action === 'plan.approved'));
assert.equal(sheet.generatedBy, 'QA tecnico');
await api(outsider, null, `${WS}?lifesheet=${a1}`, 404);
await api(owner, null, `${WS}?lifesheet=no-existe`, 404);
const withMeter = await api(owner, null, `${WS}?lifesheet=${a4}`);
assert.equal(withMeter.plans.length, 2); assert.equal(withMeter.equipment.meter_id !== null, true);
console.log('PASS hoja de vida: datos completos, validador, evidencias, acceso por laboratorio');
console.log('PASS QA de copiar planes, planes desactivados y hoja de vida completa');
