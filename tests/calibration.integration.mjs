// Prueba de integración: calibraciones y verificaciones de punta a punta.
// Solo contra el servidor local; crea datos sintéticos.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/calibration.integration.mjs
import assert from 'node:assert/strict';
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Solo se permite el servidor local.');
const stamp = Date.now(); const password = 'Mantis-Local-QA-2026!'; const WS = '/api/product/workspace';
const bogota = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayOffset = n => bogota.format(new Date(Date.now() + n * 86400000));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

async function account(name) {
  const email = `${name}-${stamp}@example.test`;
  const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password, fullName: `QA ${name}` }) });
  assert.equal(r.status, 201, await r.text()); return { email, cookie: r.headers.get('set-cookie').split(';')[0] };
}
async function api(who, payload, path = WS, expected = 200) {
  const r = await fetch(`${base}${path}`, { method: payload ? 'POST' : 'GET', headers: { cookie: who?.cookie ?? '', origin: base, ...(payload ? { 'content-type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const text = await r.text(); assert.equal(r.status, expected, `${JSON.stringify(payload)?.slice(0, 120)} → ${text}`); return text ? JSON.parse(text) : {};
}
async function attach(who, orderId, bytes, type, name) {
  const form = new FormData(); form.set('orderId', orderId); form.set('file', new Blob([bytes], { type }), name);
  const r = await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: who.cookie, origin: base }, body: form });
  assert.equal(r.status, 200, await r.text());
}

const owner = await account('cal-propietario'), tech = await account('cal-tecnico');
await api(owner, { action: 'onboard', organizationName: 'QA Metrología', laboratoryName: 'Lab metrología', laboratoryCode: 'QM' });
await api(tech, { action: 'join', token: (await api(owner, { action: 'invite', role: 'technician' })).token });
const techId = (await api(owner, null, `${WS}?view=work`)).members.find(m => m.email === tech.email).id;

const balanza = (await api(owner, { action: 'create_asset', code: 'BAL-01', name: 'Balanza analítica', type: 'Balanza', meterType: 'none', requiresCalibration: 'on' })).assetId;
const horno = (await api(owner, { action: 'create_asset', code: 'HOR-01', name: 'Horno de secado', type: 'Horno', meterType: 'none' })).assetId;
const assetRow = async id => (await api(owner, null, `${WS}?view=assets&asset=${id}`)).items.find(a => a.id === id);
const indicator = async () => (await api(owner, null, `${WS}?indicators=1&days=30`)).calibration;

// 1) Equipo marcado sin plan: «sin plan de calibración»; el que no lo requiere no muestra nada.
assert.equal((await assetRow(balanza)).calibration.status, 'no_plan');
assert.equal((await assetRow(horno)).calibration.status, 'none');
let ind = await indicator();
assert.equal(ind.total, 1); assert.equal(ind.current, 0); assert.equal(ind.noPlan, 1);
console.log('PASS equipo que requiere calibración y aún no tiene plan');

// 2) Plan de calibración: queda vigente y el indicador sube a 100 %.
await api(tech, { action: 'create_plan', assetId: balanza, kind: 'calibration', title: 'Calibración anual', triggerType: 'calendar', intervalDays: 365, lastCompletedAt: dayOffset(-30), procedure: 'Calibración externa en 5 puntos.', source: 'PR-MET-01 v2' }, WS, 403);
await api(owner, { action: 'create_plan', assetId: balanza, kind: 'calibration', title: 'Calibración anual', triggerType: 'calendar', intervalDays: 365, lastCompletedAt: dayOffset(-30), procedure: 'Calibración externa en 5 puntos.', source: 'PR-MET-01 v2' });
const plan = (await api(owner, null, `${WS}?view=plans&q=Calibraci%C3%B3n%20anual`)).items[0];
assert.equal(plan.kind, 'calibration'); assert.equal(plan.lead_days, 30, 'una calibración avisa con 30 días por defecto');
const row = await assetRow(balanza);
assert.equal(row.calibration.status, 'current'); assert.equal(row.calibration.nextDue, dayOffset(335));
ind = await indicator(); assert.equal(ind.percent, 100);
// Un plan de verificación en otro equipo lo marca solo como sujeto a calibración.
await api(owner, { action: 'create_plan', assetId: horno, kind: 'verification', title: 'Verificación de temperatura', triggerType: 'calendar', intervalDays: 90, lastCompletedAt: dayOffset(-100), procedure: 'Termómetro patrón en 3 puntos.', source: 'PR-MET-02' });
assert.equal((await assetRow(horno)).calibration.status, 'overdue');
ind = await indicator(); assert.equal(ind.total, 2); assert.equal(ind.percent, 50); assert.equal(ind.overdue, 1);
console.log('PASS plan de calibración vigente, verificación vencida e indicador 50 %');

// 3) Orden de calibración: el técnico la ejecuta.
await api(owner, { action: 'create_order', planId: plan.id });
const order = async () => (await api(owner, null, `${WS}?view=work&q=Calibraci%C3%B3n%20anual`)).items[0];
let o = await order(); assert.equal(o.plan_kind, 'calibration');
await api(owner, { action: 'order_action', operation: 'assign', orderId: o.id, version: o.version, assignedUserId: techId });
o = await order(); await api(tech, { action: 'order_action', operation: 'start', orderId: o.id, version: o.version });
await attach(tech, o.id, png, 'image/png', 'foto.png');
const good = [{ label: '10 g', unit: 'g', nominal: '10', error: '0,0001', uncertainty: '0,0001', tolerance: '0,0005' }, { label: '100 g', unit: 'g', nominal: '100', error: '-0,0002', uncertainty: '0,0002', tolerance: '0,0005' }];
const bad = [good[0], { label: '200 g', unit: 'g', nominal: '200', error: '0,0006', uncertainty: '0,0002', tolerance: '0,0005' }];
const complete = (extra, expected = 200) => order().then(cur => api(tech, { action: 'order_action', operation: 'complete', orderId: cur.id, version: cur.version, performedDay: dayOffset(0), technicianName: 'Metrología SAS', workSummary: 'Calibración en 5 puntos.', calProvider: 'Metrología SAS', calAccreditation: 'ONAC 14-LAC-001', calCertificate: 'CC-2026-118', calCertificateDate: dayOffset(-1), calPoints: good, ...extra }, WS, expected));
await complete({}, 400);                                                   // falta el certificado en PDF
await attach(tech, o.id, pdf, 'application/pdf', 'certificado.pdf');
await complete({ calCertificate: '' }, 400);                               // falta el número de certificado
await complete({ calCertificateDate: dayOffset(3) }, 400);                 // fecha del certificado en el futuro
await complete({ calPoints: [{ error: 'x', uncertainty: '1', tolerance: '1' }] }, 400);
await complete({ calPoints: bad }, 400);                                   // no conforme sin evaluación del impacto
await complete({ calPoints: bad, calResult: 'conforming', calImpact: 'Se revisan los ensayos de humedad del último mes; se repiten los afectados.' });
o = await order();
assert.equal(o.status, 'completed'); assert.equal(o.cal_result, 'non_conforming', 'con puntos, la regla decide aunque se pida «conforme»');
assert.equal(JSON.parse(o.cal_points).length, 2);
const eq = (await api(owner, null, `${WS}?view=assets&asset=${balanza}`)).detail.equipment;
assert.equal(eq.availability, 'out_of_service'); assert.match(eq.availability_note, /no conforme en la orden/);
assert.equal(eq.calibration.status, 'non_conforming');
console.log('PASS calibración no conforme: exige PDF y datos, decide la regla y saca el equipo de servicio');

// 4) El responsable la devuelve; el técnico corrige (estaba mal digitado) y vuelve a enviar: el registro se reemplaza, no se duplica.
await api(owner, { action: 'order_action', operation: 'return', orderId: o.id, version: o.version, reason: 'El punto de 200 g está mal digitado.' });
assert.equal((await assetRow(balanza)).calibration.status, 'current', 'un resultado devuelto ya no cuenta');
await complete({ calPoints: good, calAdjusted: 'on', calImpact: '' });
o = await order(); assert.equal(o.cal_result, 'conforming'); assert.equal(o.cal_adjusted, 1);
assert.equal((await api(owner, null, `${WS}?view=assets&asset=${balanza}`)).detail.equipment.availability, 'out_of_service', 'volver a servicio es decisión del responsable');
await api(owner, { action: 'order_action', operation: 'validate', orderId: o.id, version: o.version });
const sheet = await api(owner, null, `${WS}?lifesheet=${balanza}`);
assert.equal(sheet.calibrations.length, 1); assert.equal(sheet.calibrations[0].result, 'conforming'); assert.equal(sheet.calibrations[0].certificate_number, 'CC-2026-118');
assert.match(sheet.decisionRule, /\|error\| \+ U/);
assert.equal(sheet.calibration.status, 'current'); assert.equal(sheet.calibration.nextDue, dayOffset(365), 'el plan se reprograma desde la ejecución validada');
assert.ok(sheet.events.some(e => e.action === 'asset.availability' && JSON.parse(e.payload).automatic === true));
console.log('PASS devolver, corregir, validar: un solo registro, plan reprogramado y hoja de vida completa');

// 5) Verificación sin puntos (cualitativa): el resultado se indica a mano; sin PDF obligatorio.
const vPlan = (await api(owner, null, `${WS}?view=plans&q=Verificaci%C3%B3n%20de%20temperatura`)).items[0];
await api(owner, { action: 'create_order', planId: vPlan.id });
let v = (await api(owner, null, `${WS}?view=work&q=Verificaci%C3%B3n%20de%20temperatura`)).items[0];
await api(owner, { action: 'order_action', operation: 'start', orderId: v.id, version: v.version });
await attach(owner, v.id, png, 'image/png', 'termometro.png');
v = (await api(owner, null, `${WS}?view=work&q=Verificaci%C3%B3n%20de%20temperatura`)).items[0];
const vComplete = (extra, expected = 200) => api(owner, { action: 'order_action', operation: 'complete', orderId: v.id, version: v.version, performedDay: dayOffset(0), technicianName: 'QA', workSummary: 'Verificado con termómetro patrón.', ...extra }, WS, expected);
await vComplete({}, 400);                                                  // sin puntos ni resultado
await vComplete({ calResult: 'conforming' });
assert.equal((await api(owner, null, `${WS}?view=work&q=Verificaci%C3%B3n%20de%20temperatura`)).items[0].cal_result, 'conforming');
console.log('PASS verificación cualitativa con resultado indicado a mano');

// 6) Editar el equipo: quitar la marca se registra en el historial.
const eqRow = await assetRow(horno);
await api(owner, { action: 'update_asset', assetId: horno, version: eqRow.version, code: 'HOR-01', name: 'Horno de secado', type: 'Horno', requiresCalibration: false });
assert.equal((await assetRow(horno)).requires_calibration, 0);
assert.notEqual((await assetRow(horno)).calibration.status, 'none', 'con un plan de verificación activo sigue bajo control aunque se quite la marca');
console.log('PASS editar la marca de calibración del equipo');
console.log('Calibraciones: todas las comprobaciones pasaron.');
