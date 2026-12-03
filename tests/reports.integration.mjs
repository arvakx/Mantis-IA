// Prueba de integración: reportes para auditoría (inventario, programa, cumplimiento, calibraciones).
// Solo contra el servidor local; crea datos sintéticos.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/reports.integration.mjs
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
  const text = await r.text(); assert.equal(r.status, expected, `${path} ${JSON.stringify(payload)?.slice(0, 100)} → ${text}`); return text ? JSON.parse(text) : {};
}
const report = (who, q, expected = 200) => api(who, null, `${WS}?${q}`, expected);

const owner = await account('rep-propietario'), viewer = await account('rep-observador'), checker = await account('rep-revisor'), other = await account('rep-externo');
await api(owner, { action: 'onboard', organizationName: 'QA Reportes', laboratoryName: 'Lab reportes', laboratoryCode: 'QR' });
await api(viewer, { action: 'join', token: (await api(owner, { action: 'invite', role: 'viewer' })).token });
await api(checker, { action: 'join', token: (await api(owner, { action: 'invite', role: 'manager' })).token });
await api(other, { action: 'onboard', organizationName: 'Otro', laboratoryName: 'Otro lab', laboratoryCode: 'OT' });
await api(other, { action: 'create_asset', code: 'AJENO-1', name: 'Equipo ajeno', type: 'Horno', location: 'Sala A', meterType: 'none' });

const mk = async (code, extra = {}) => (await api(owner, { action: 'create_asset', code, name: `Equipo ${code}`, type: 'Balanza', location: 'Sala A', meterType: 'none', ...extra })).assetId;
const a1 = await mk('R-1', { requiresCalibration: 'on' }), a2 = await mk('R-2', { location: 'Sala B', type: 'Horno' }), a3 = await mk('R-3', { location: 'Sala B' });
await api(owner, { action: 'set_asset_active', assetId: a3, active: false, reason: 'Dado de baja' });
await api(owner, { action: 'create_plan', assetId: a1, kind: 'calibration', title: 'Calibración anual', triggerType: 'calendar', intervalDays: 365, lastCompletedAt: dayOffset(-300), procedure: 'Externa.', source: 'PR-1' });
await api(owner, { action: 'create_plan', assetId: a2, title: 'Limpieza mensual', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: dayOffset(-40), procedure: 'Limpiar.', source: 'Manual' });

// Una orden ejecutada tarde (vencía hace 10 días) y validada por otra persona.
const plan2 = (await api(owner, null, `${WS}?view=plans&q=Limpieza%20mensual`)).items[0];
await api(owner, { action: 'create_order', planId: plan2.id });
let o = (await api(owner, null, `${WS}?view=work&q=Limpieza%20mensual`)).items[0];
await api(owner, { action: 'order_action', operation: 'start', orderId: o.id, version: o.version });
const form = new FormData(); form.set('orderId', o.id); form.set('file', new Blob([png], { type: 'image/png' }), 'foto.png');
assert.equal((await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: owner.cookie, origin: base }, body: form })).status, 200);
o = (await api(owner, null, `${WS}?view=work&q=Limpieza%20mensual`)).items[0];
await api(owner, { action: 'order_action', operation: 'complete', orderId: o.id, version: o.version, performedDay: dayOffset(0), technicianName: 'QA', workSummary: 'Limpio.' });
o = (await api(owner, null, `${WS}?view=work&q=Limpieza%20mensual`)).items[0];
await api(checker, { action: 'order_action', operation: 'validate', orderId: o.id, version: o.version });

// 1) Errores y permisos
await report(owner, 'report=otro', 400);
await report(null, 'report=inventory', 401);
await report(viewer, 'report=inventory');                       // un observador también puede generar reportes
console.log('PASS tipo inválido, sesión obligatoria y observador con acceso');

// 2) Inventario: solo este laboratorio; desactivados solo si se piden; filtros de ubicación y tipo.
let inv = (await report(owner, 'report=inventory')).data;
assert.deepEqual(inv.assets.map(a => a.code), ['R-1', 'R-2'], 'sin desactivados ni equipos de otro laboratorio');
assert.equal(inv.summary.underControl, 1); assert.equal(inv.summary.calibrationCurrent, 1);
assert.equal(inv.assets[0].calibration.status, 'current'); assert.equal(inv.assets[1].nextMaintenance, dayOffset(30), 'el plan se reprogramó desde la ejecución validada');
assert.equal(inv.assets[1].lastValidated.slice(0, 10), dayOffset(0));
inv = (await report(owner, 'report=inventory&inactive=1')).data;
assert.deepEqual(inv.assets.map(a => a.code), ['R-1', 'R-2', 'R-3']);
inv = (await report(owner, 'report=inventory&location=Sala%20B&assetType=Horno')).data;
assert.deepEqual(inv.assets.map(a => a.code), ['R-2']);
console.log('PASS inventario con filtros, desactivados y aislamiento entre laboratorios');

// 3) Programa: la calibración vence en 65 días; la limpieza mensual se proyecta.
const sch = await report(owner, 'report=schedule&months=3');
assert.equal(sch.filters.from, dayOffset(0));
const entries = sch.data.months.flatMap(m => m.entries);
const cal = entries.filter(e => e.assetCode === 'R-1');
assert.equal(cal.length, 1); assert.equal(cal[0].day, dayOffset(65)); assert.equal(cal[0].projected, false); assert.equal(cal[0].kind, 'calibration');
const clean = entries.filter(e => e.assetCode === 'R-2').map(e => e.day);
assert.deepEqual(clean.slice(0, 2), [dayOffset(30), dayOffset(60)]);
assert.equal(sch.data.overdue.length, 0);
console.log('PASS programa: vencimiento real, proyecciones y tipo de plan');

// 4) Cumplimiento: la orden validada salió tarde; el indicador lo refleja.
const comp = await report(owner, 'report=compliance&days=30');
assert.equal(comp.data.validated.length, 1); assert.equal(comp.data.validated[0].onTime, false);
assert.equal(comp.data.validated[0].validated_by, 'QA rep-revisor');
assert.equal(comp.data.indicators.onTime.percent, 0); assert.equal(comp.data.calibration.percent, 100);
assert.ok(comp.formulas.onTime && comp.formulas.calibration, 'las fórmulas viajan con el reporte');
assert.equal((await report(owner, 'report=compliance&days=30&location=Sala%20A')).data.validated.length, 0, 'el filtro de ubicación también aplica al cumplimiento');
console.log('PASS cumplimiento: a tiempo / tarde, validó, fórmulas y filtro');

// 5) Calibraciones: sin registros todavía, el equipo aparece con su estado.
const calRep = (await report(owner, 'report=calibrations&days=365')).data;
assert.equal(calRep.records.length, 0); assert.equal(calRep.equipment.length, 1); assert.equal(calRep.equipment[0].calibration.status, 'current');
console.log('PASS calibraciones: estado metrológico de los equipos');

// 6) Cada reporte generado queda registrado con sus filtros.
const opts = await api(owner, null, `${WS}?reportOptions=1`);
assert.ok(opts.recent.length >= 5);
assert.equal(JSON.parse(opts.recent[0].payload).type, 'calibrations');
assert.deepEqual(opts.locations, ['Sala A', 'Sala B']); assert.deepEqual(opts.types, ['Balanza', 'Horno']);
assert.equal(opts.assets.length, 3);
assert.ok(!(await api(other, null, `${WS}?reportOptions=1`)).recent.some(r => JSON.parse(r.payload).type === 'calibrations'), 'otro laboratorio no ve el registro');
console.log('PASS registro de reportes generados y opciones de filtro');
console.log('Reportes: todas las comprobaciones pasaron.');
