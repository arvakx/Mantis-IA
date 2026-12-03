// Prueba de integración: criticidad de equipos, registro de fallas e indicadores de confiabilidad.
// Solo contra el servidor local; crea datos sintéticos.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/reliability.integration.mjs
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
  const text = await r.text(); assert.equal(r.status, expected, `${JSON.stringify(payload)?.slice(0, 110)} → ${text}`); return text ? JSON.parse(text) : {};
}
async function attach(who, orderId) {
  const form = new FormData(); form.set('orderId', orderId); form.set('file', new Blob([png], { type: 'image/png' }), 'foto.png');
  assert.equal((await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: who.cookie, origin: base }, body: form })).status, 200);
}

const owner = await account('fal-propietario'), tech = await account('fal-tecnico');
await api(owner, { action: 'onboard', organizationName: 'QA Fallas', laboratoryName: 'Lab fallas', laboratoryCode: 'QF' });
await api(tech, { action: 'join', token: (await api(owner, { action: 'invite', role: 'technician' })).token });
const techId = (await api(owner, null, `${WS}?view=work`)).members.find(m => m.email === tech.email).id;
const mk = async code => (await api(owner, { action: 'create_asset', code, name: `Equipo ${code}`, type: 'Prueba', location: 'Sala', meterType: 'none' })).assetId;
const a1 = await mk('F-1'), a2 = await mk('F-2'), a3 = await mk('F-3');
const assetRow = async id => (await api(owner, null, `${WS}?view=assets&asset=${id}`)).detail.equipment;

// 1) Criticidad: solo el responsable, con justificación; la regla decide la clase.
const rate = async (id, scores, who = owner, expected = 200, note = 'Se usa en ensayos acreditados; sin respaldo.') => api(who, { action: 'set_criticality', assetId: id, version: (await assetRow(id)).version, scores, note }, WS, expected);
await rate(a1, { quality: 1, safety: 3, operation: 1 }, tech, 403);
await rate(a1, { quality: 1, safety: 4, operation: 1 }, owner, 400);
await rate(a1, { quality: 1, safety: 3, operation: 1 }, owner, 400, '');
assert.equal((await rate(a1, { quality: 1, safety: 3, operation: 1 })).criticality, 'A', 'seguridad 3 → A');
assert.equal((await rate(a2, { quality: 2, safety: 1, operation: 2 })).criticality, 'B');
let eq = await assetRow(a1);
assert.equal(eq.criticality, 'A'); assert.deepEqual(JSON.parse(eq.criticality_scores), { quality: 1, safety: 3, operation: 1 });
assert.equal((await rate(a1, { quality: 1, safety: 1, operation: 1 })).criticality, 'C');
await rate(a1, { quality: 3, safety: 2, operation: 2 });                                    // vuelve a A (suma 7)
const events = (await api(owner, null, `${WS}?view=assets&asset=${a1}`)).detail.events.filter(e => e.action === 'asset.criticality');
assert.equal(events.length, 3, 'cada calificación queda en el historial');
console.log('PASS criticidad: permisos, validación, regla A/B/C e historial');

// 2) Un hallazgo en un equipo A nace con prioridad alta.
await api(tech, { action: 'report_incident', assetId: a1, task: 'No enciende al conectar.', priority: 'medium' });
await api(tech, { action: 'report_incident', assetId: a2, task: 'Ruido en el motor.', priority: 'medium' });
const work = (await api(owner, null, `${WS}?view=work`)).items;
const inc1 = work.find(o => o.asset_code === 'F-1'), inc2 = work.find(o => o.asset_code === 'F-2');
assert.equal(inc1.priority, 'high'); assert.equal(inc2.priority, 'medium'); assert.equal(inc1.criticality, 'A');
assert.equal(work[0].asset_code, 'F-1', 'lo crítico aparece primero');
console.log('PASS prioridad alta automática para equipos críticos');

// 3) Cerrar un hallazgo exige la falla; el tiempo parado se calcula.
const order = async code => (await api(owner, null, `${WS}?view=work`)).items.find(o => o.asset_code === code);
for (const code of ['F-1', 'F-2']) {
  let o = await order(code);
  await api(owner, { action: 'order_action', operation: 'assign', orderId: o.id, version: o.version, assignedUserId: techId });
  o = await order(code); await api(tech, { action: 'order_action', operation: 'start', orderId: o.id, version: o.version });
  await attach(tech, o.id);
}
const close = async (code, extra, expected = 200) => { const o = await order(code); return api(tech, { action: 'order_action', operation: 'complete', orderId: o.id, version: o.version, performedDay: dayOffset(0), technicianName: 'QA', workSummary: 'Reparado.', ...extra }, WS, expected); };
await close('F-1', {}, 400);                                                             // falta la falla
await close('F-1', { failMode: 'no_start', failCause: 'component', failStart: `${dayOffset(-2)}T08:00`, failEnd: `${dayOffset(-3)}T08:00` }, 400);
await close('F-1', { failMode: 'no_start', failCause: 'component', failAffected: 'yes' }, 400);
await close('F-1', { failMode: 'no_start', failCause: 'component', failDescription: 'Fusible quemado', failStart: `${dayOffset(-2)}T08:00`, failEnd: `${dayOffset(-1)}T14:00` });
await close('F-2', { failMode: 'noise', failCause: 'normal_wear' });
const o1 = await order('F-1');
assert.equal(o1.fail_mode, 'no_start'); assert.equal(o1.fail_hours, 30); assert.equal(o1.fail_description, 'Fusible quemado');
console.log('PASS cierre de hallazgo con modo, causa y horas paradas');

// 4) Devolver y corregir no duplica; un preventivo solo registra falla si se marca.
await api(owner, { action: 'order_action', operation: 'return', orderId: o1.id, version: o1.version, reason: 'La parada terminó a las 16:00.' });
let ind = (await api(owner, null, `${WS}?indicators=1&days=30`)).reliability;
assert.equal(ind.failures, 1, 'la devuelta no cuenta mientras se corrige');
await close('F-1', { failMode: 'no_start', failCause: 'component', failStart: `${dayOffset(-2)}T08:00`, failEnd: `${dayOffset(-1)}T16:00` });
await api(owner, { action: 'create_plan', assetId: a3, title: 'Limpieza', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: dayOffset(-5), procedure: 'Limpiar.', source: 'Manual' });
const p3 = (await api(owner, null, `${WS}?view=plans&q=Limpieza`)).items[0];
await api(owner, { action: 'create_order', planId: p3.id });
let o3 = await order('F-3'); await api(owner, { action: 'order_action', operation: 'start', orderId: o3.id, version: o3.version }); await attach(owner, o3.id);
o3 = await order('F-3');
await api(owner, { action: 'order_action', operation: 'complete', orderId: o3.id, version: o3.version, performedDay: dayOffset(0), technicianName: 'QA', workSummary: 'Limpio.', failMode: 'leak', failCause: 'component' });
assert.equal((await order('F-3')).fail_mode, null, 'sin marcar «se encontró una falla» no se registra');
o3 = await order('F-3');
await api(owner, { action: 'order_action', operation: 'return', orderId: o3.id, version: o3.version, reason: 'Sí había una fuga.' });
o3 = await order('F-3');
await api(owner, { action: 'order_action', operation: 'complete', orderId: o3.id, version: o3.version, performedDay: dayOffset(0), technicianName: 'QA', workSummary: 'Limpio; fuga en manguera.', failureFound: 'on', failMode: 'leak', failCause: 'component', failStart: `${dayOffset(0)}T07:00`, failEnd: `${dayOffset(0)}T09:30` });
assert.equal((await order('F-3')).fail_mode, 'leak');
console.log('PASS devolver y corregir sin duplicar; falla opcional en preventivos');

// 5) Indicadores, ficha, hoja de vida y reporte.
ind = (await api(owner, null, `${WS}?indicators=1&days=30`)).reliability;
assert.equal(ind.failures, 3); assert.equal(ind.assets, 3);
assert.equal(ind.mtbfDays, 30);                                    // 3 equipos × 30 días ÷ 3 fallas
assert.equal(ind.mttrHours, 17.3);                                 // (32 + 2,5) ÷ 2 con parada
assert.equal(ind.byAsset.length, 3);
eq = await assetRow(a1); assert.equal(eq.reliability.failures, 1); assert.equal(eq.reliability.mttrHours, 32);
const sheet = await api(owner, null, `${WS}?lifesheet=${a1}`);
assert.equal(sheet.failures.length, 1); assert.match(sheet.criticalityRule, /Seguridad/);
const rep = await api(owner, null, `${WS}?report=reliability&days=30`);
assert.equal(rep.title, 'Fallas y confiabilidad'); assert.equal(rep.data.summary.failures, 3);
assert.deepEqual(rep.data.criticality, { A: 1, B: 1, C: 0, none: 1 });
assert.equal(rep.data.summary.byAsset.find(x => x.code === 'F-1').criticality, 'A');
assert.equal(rep.data.byCause[0].cause, 'component');
assert.equal((await api(owner, null, `${WS}?report=inventory`)).data.assets.find(a => a.code === 'F-1').criticality, 'A');
console.log('PASS indicadores, ficha, hoja de vida, inventario y reporte de confiabilidad');
console.log('Criticidad y fallas: todas las comprobaciones pasaron.');
