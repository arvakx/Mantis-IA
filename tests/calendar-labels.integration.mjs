// Prueba de integración: calendario del mes y etiquetas de equipo.
// Solo contra el servidor local; crea datos sintéticos.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/calendar-labels.integration.mjs
import assert from 'node:assert/strict';
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Solo se permite el servidor local.');
const stamp = Date.now(); const password = 'Mantis-Local-QA-2026!'; const WS = '/api/product/workspace';
const bogota = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayOffset = n => bogota.format(new Date(Date.now() + n * 86400000));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64');
const today = dayOffset(0), month = today.slice(0, 7);
const nextMonth = (() => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7); })();

async function account(name) {
  const email = `${name}-${stamp}@example.test`;
  const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password, fullName: `QA ${name}` }) });
  assert.equal(r.status, 201, await r.text()); return { email, cookie: r.headers.get('set-cookie').split(';')[0] };
}
async function api(who, payload, path = WS, expected = 200) {
  const r = await fetch(`${base}${path}`, { method: payload ? 'POST' : 'GET', headers: { cookie: who?.cookie ?? '', origin: base, ...(payload ? { 'content-type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const text = await r.text(); assert.equal(r.status, expected, `${path} ${JSON.stringify(payload)?.slice(0, 100)} → ${text}`); return text ? JSON.parse(text) : {};
}

const owner = await account('cal-dueno'), other = await account('cal-otro');
await api(owner, { action: 'onboard', organizationName: 'QA Calendario', laboratoryName: 'Lab calendario', laboratoryCode: 'QK' });
await api(other, { action: 'onboard', organizationName: 'Otro', laboratoryName: 'Otro lab', laboratoryCode: 'OT' });
const mk = async (code, extra = {}) => (await api(owner, { action: 'create_asset', code, name: `Equipo ${code}`, type: 'Prueba', location: 'Sala A', meterType: 'none', ...extra })).assetId;
const a1 = await mk('K-1', { requiresCalibration: 'on' }), a2 = await mk('K-2', { location: 'Sala B' });
await mk('K-3', { requiresCalibration: 'on' }); // requiere calibración y aún no tiene plan
await api(owner, { action: 'create_plan', assetId: a1, kind: 'calibration', title: 'Calibración', triggerType: 'calendar', intervalDays: 365, lastCompletedAt: dayOffset(-400), procedure: 'Externa.', source: 'PR' });
await api(owner, { action: 'create_plan', assetId: a2, title: 'Limpieza semanal', triggerType: 'calendar', intervalDays: 7, lastCompletedAt: dayOffset(-2), procedure: 'Limpiar.', source: 'Manual' });

// 1) Calendario: el vencido va aparte; la limpieza tiene su fecha real y proyecciones; filtros por ubicación.
let cal = await api(owner, null, `${WS}?calendar=${month}`);
assert.equal(cal.month, month); assert.equal(cal.today, today);
assert.equal(cal.overdue.length, 1); assert.equal(cal.overdue[0].assetCode, 'K-1'); assert.equal(cal.overdue[0].kind, 'calibration');
const clean = [...cal.entries, ...(await api(owner, null, `${WS}?calendar=${nextMonth}`)).entries].filter(e => e.assetCode === 'K-2');
assert.equal(clean[0].day, dayOffset(5)); assert.notEqual(clean[0].state, 'projected');
assert.equal(clean[1].day, dayOffset(12)); assert.equal(clean[1].state, 'projected');
assert.ok((await api(owner, null, `${WS}?calendar=${month}&location=Sala%20A`)).entries.every(e => e.location === 'Sala A'));
assert.deepEqual(cal.locations, ['Sala A', 'Sala B']);
assert.equal((await api(owner, null, `${WS}?calendar=no-es-mes`)).month, month, 'un mes inválido abre el mes actual');
assert.equal((await api(other, null, `${WS}?calendar=${month}`)).overdue.length, 0, 'otro laboratorio no ve nada de este');
console.log('PASS calendario: vencidos, fecha real, proyecciones, filtros y aislamiento');

// 2) La orden abierta aparece en su fecha; al ejecutarla, el trabajo aparece «Hecho» el día de ejecución.
const plan = (await api(owner, null, `${WS}?view=plans&q=Limpieza`)).items[0];
await api(owner, { action: 'create_order', planId: plan.id });
cal = await api(owner, null, `${WS}?calendar=${dayOffset(5).slice(0, 7)}`);
const withOrder = cal.entries.find(e => e.assetCode === 'K-2' && e.day === dayOffset(5));
assert.ok(withOrder.orderId && withOrder.orderCode.startsWith('OT-'));
let o = (await api(owner, null, `${WS}?view=work`)).items[0];
await api(owner, { action: 'order_action', operation: 'start', orderId: o.id, version: o.version });
const form = new FormData(); form.set('orderId', o.id); form.set('file', new Blob([png], { type: 'image/png' }), 'foto.png');
assert.equal((await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: owner.cookie, origin: base }, body: form })).status, 200);
o = (await api(owner, null, `${WS}?view=work`)).items[0];
await api(owner, { action: 'order_action', operation: 'complete', orderId: o.id, version: o.version, performedDay: today, technicianName: 'QA', workSummary: 'Limpio.' });
cal = await api(owner, null, `${WS}?calendar=${month}`);
const done = cal.entries.find(e => e.state === 'done');
assert.equal(done.day, today); assert.equal(done.assetCode, 'K-2'); assert.equal(done.orderStatus, 'completed');
console.log('PASS calendario: orden abierta en su fecha y trabajo hecho en el día de ejecución');

// 3) Etiquetas: estado de calibración, NO USAR, filtros, una sola y aislamiento.
let labels = (await api(owner, null, `${WS}?labels=1`)).labels;
assert.deepEqual(labels.map(l => l.code), ['K-1', 'K-2', 'K-3']);
const k1 = labels.find(l => l.code === 'K-1'), k2 = labels.find(l => l.code === 'K-2'), k3 = labels.find(l => l.code === 'K-3');
assert.equal(k1.controlled, true); assert.equal(k1.calibration.status, 'overdue'); assert.equal(k1.warning.stop, true); assert.match(k1.warning.text, /vencida/);
assert.equal(k2.controlled, false); assert.equal(k2.warning.stop, false);
assert.equal(k3.calibration.status, 'no_plan'); assert.equal(k3.warning.stop, false);
assert.match(k1.url, /\/product\?asset=/);
assert.deepEqual((await api(owner, null, `${WS}?labels=1&onlyCalibration=1`)).labels.map(l => l.code), ['K-1', 'K-3']);
assert.deepEqual((await api(owner, null, `${WS}?labels=1&location=Sala%20B`)).labels.map(l => l.code), ['K-2']);
await api(owner, { action: 'availability', assetId: a2, version: (await api(owner, null, `${WS}?view=assets&asset=${a2}`)).detail.equipment.version, availability: 'out_of_service', note: 'Motor dañado' });
labels = (await api(owner, null, `${WS}?labels=1&asset=${a2}`)).labels;
assert.equal(labels.length, 1); assert.match(labels[0].warning.text, /fuera de servicio/);
await api(other, null, `${WS}?labels=1&asset=${a2}`, 404);
console.log('PASS etiquetas: calibración, NO USAR, filtros, una sola y aislamiento');
console.log('Calendario y etiquetas: todas las comprobaciones pasaron.');
