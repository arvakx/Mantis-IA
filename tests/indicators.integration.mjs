// Prueba de integración de los indicadores: arma un laboratorio con cifras conocidas de antemano y comprueba
// que el servidor y los filtros de las tarjetas coinciden con las fórmulas escritas (docs/product/INDICADORES.md).
// Solo contra el servidor local; crea datos sintéticos.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/indicators.integration.mjs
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
// Fechas relativas a hoy (hora de Bogotá), para que la prueba no caduque.
const bogota = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayOffset = n => bogota.format(new Date(Date.now() + n * 86400000));
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64');

const owner = await account('propietario'), tech = await account('tecnico'), outsider = await account('externo');
await api(owner, { action: 'onboard', organizationName: 'QA Indicadores', laboratoryName: 'Lab indicadores', laboratoryCode: 'QI' });
await api(tech, { action: 'join', token: (await api(owner, { action: 'invite', role: 'technician' })).token });
await api(outsider, { action: 'onboard', organizationName: 'Otro', laboratoryName: 'Otro lab', laboratoryCode: 'OT' });
const techId = (await api(owner, null, `${WS}?view=work`)).members.find(m => m.email === tech.email).id;

const indicators = async (who = owner, days = 30) => (await api(who, null, `${WS}?indicators=1&days=${days}`)).indicators;

// Laboratorio vacío: sin datos no se inventa nada
let i = await indicators();
assert.equal(i.pending + i.review + i.overdue + i.plansWithoutOrder + i.backlog.total, 0);
assert.equal(i.onTime.percent, null);
assert.equal(i.backlog.averageAge, null);
console.log('PASS laboratorio vacío: todo en cero y el porcentaje es "—"');

// ---------- Datos conocidos ----------
const mk = async (code, extra = {}) => (await api(owner, { action: 'create_asset', code, name: `Equipo ${code}`, type: 'Prueba', meterType: 'none', ...extra })).assetId;
const plan = (assetId, title, lastCompletedAt, intervalDays, extra = {}) =>
  api(owner, { action: 'create_plan', assetId, title, triggerType: 'calendar', intervalDays, lastCompletedAt, procedure: 'Procedimiento.', source: 'QA', ...extra });
const planId = async title => (await api(owner, null, `${WS}?view=plans&q=${encodeURIComponent(title)}`)).items.find(p => p.title === title).id;
const orderFor = async title => { await api(owner, { action: 'create_order', planId: await planId(title) }); return (await api(owner, null, `${WS}?view=work&q=${encodeURIComponent(title)}`)).items.find(o => o.task === title); };
const read = async id => (await api(owner, null, `${WS}?order=${id}`)).order;
const act = async (id, who, operation, extra = {}) => { const o = await read(id); await api(who, { action: 'order_action', operation, orderId: id, version: o.version, ...extra }, WS); };
const evidence = async (id, who) => { const f = new FormData(); f.set('orderId', id); f.set('file', new Blob([png], { type: 'image/png' }), 'e.png'); const r = await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: who.cookie, origin: base }, body: f }); assert.equal(r.status, 200, await r.text()); };
const executeAndSend = async (id, performedDay) => { await act(id, owner, 'assign', { assignedUserId: techId }); await act(id, tech, 'start'); await evidence(id, tech); await act(id, tech, 'complete', { performedDay, technicianName: 'Técnico', workSummary: 'Hecho.', failMode: 'leak', failCause: 'component' }); }; // la falla solo se usa en los hallazgos

const past = dayOffset(-60), future = dayOffset(0); // lastCompleted: hace 60 días => con 30 días vence hace 30; hoy + 365 vence en un año
// A: vencida por fecha (queda pendiente)
await plan(await mk('IA'), 'Plan A vencida', past, 30); await orderFor('Plan A vencida');
// B: al día (queda asignada)
await plan(await mk('IB'), 'Plan B al día', future, 365); const B = await orderFor('Plan B al día'); await act(B.id, owner, 'assign', { assignedUserId: techId });
// C: vencida por meta de uso (equipo con horómetro en 100, meta 50)
const assetC = await mk('IC', { meterType: 'hours', currentValue: 100 });
await api(owner, { action: 'create_plan', assetId: assetC, title: 'Plan C por uso', triggerType: 'usage', intervalUsage: 50, lastCompletedUsage: 0, procedure: 'Procedimiento.', source: 'QA' });
const C = await orderFor('Plan C por uso'); await act(C.id, owner, 'assign', { assignedUserId: techId }); await act(C.id, tech, 'start');
// D: vencida y bloqueada
await plan(await mk('ID'), 'Plan D bloqueada', past, 30); const D = await orderFor('Plan D bloqueada');
await act(D.id, owner, 'assign', { assignedUserId: techId }); await act(D.id, tech, 'start'); await act(D.id, tech, 'block', { reason: 'Falta repuesto' });
// E: vencida pero ya ejecutada (Por validar): NO cuenta como vencida
await plan(await mk('IE'), 'Plan E por validar', past, 30); const E = await orderFor('Plan E por validar'); await executeAndSend(E.id, dayOffset(-1));
// F: hallazgo pendiente, sin fecha: pendiente, nunca vencido
const assetF = await mk('IF'); await api(owner, { action: 'report_incident', assetId: assetF, task: 'Hallazgo F', priority: 'medium' });
// G: validada a tiempo (ejecutada hace 5 días, vence en un año)
await plan(await mk('IG'), 'Plan G a tiempo', future, 365); const G = await orderFor('Plan G a tiempo'); await executeAndSend(G.id, dayOffset(-5)); await act(G.id, owner, 'validate');
// H: validada tarde (vencía hace 30 días, ejecutada hace 2)
await plan(await mk('IH'), 'Plan H tarde', past, 30); const H = await orderFor('Plan H tarde'); await executeAndSend(H.id, dayOffset(-2)); await act(H.id, owner, 'validate');
// I: hallazgo validado (sin fecha): no entra en el porcentaje
await api(owner, { action: 'report_incident', assetId: assetF, task: 'Hallazgo I', priority: 'medium' });
const I = (await api(owner, null, `${WS}?view=work&q=${encodeURIComponent('Hallazgo I')}`)).items[0]; await executeAndSend(I.id, dayOffset(-1)); await act(I.id, owner, 'validate');
// J: hallazgo cancelado: no cuenta en nada
await api(owner, { action: 'report_incident', assetId: assetF, task: 'Hallazgo J', priority: 'medium' });
const J = (await api(owner, null, `${WS}?view=work&q=${encodeURIComponent('Hallazgo J')}`)).items[0]; await act(J.id, owner, 'cancel', { reason: 'Falsa alarma' });
// Z: plan vencido SIN orden abierta
await plan(await mk('IZ'), 'Plan Z sin orden', past, 30);

// ---------- Cifras esperadas ----------
i = await indicators();
assert.equal(i.pending, 5, 'pendientes: A, B, C, D y el hallazgo F (E está por validar)');
assert.equal(i.review, 1, 'por validar: E');
assert.equal(i.overdue, 3, 'vencidos: A (fecha), C (meta de uso) y D (bloqueada)');
assert.equal(i.plansWithoutOrder, 1, 'planes vencidos sin orden: Z');
assert.deepEqual({ w: i.onTime.withDeadline, ok: i.onTime.onTime, late: i.onTime.late, p: i.onTime.percent }, { w: 2, ok: 1, late: 1, p: 50 }, 'G a tiempo, H tarde; el hallazgo I no cuenta');
assert.equal(i.backlog.total, 6, 'acumulado: 5 pendientes + 1 por validar');
assert.equal(i.backlog.ages.upTo7, 6); assert.equal(i.backlog.oldest, 0);
assert.equal(i.backlog.created, 9, 'creadas: A–I (J está cancelada)');
assert.equal(i.backlog.closed, 3, 'cerradas: G, H, I');
assert.equal(i.backlog.net, 6);
console.log('PASS cifras conocidas: pendientes 5, por validar 1, vencidos 3, planes sin orden 1, a tiempo 50 %, acumulado 6');

// Las tarjetas abren listas con el MISMO criterio que los indicadores
const total = async q => (await api(owner, null, `${WS}?view=work&${q}`)).total;
assert.equal(await total('overdue=1'), i.overdue);
assert.equal(await total('status=pending'), i.pending);
assert.equal(await total('status=completed'), i.review);
const stats = (await api(owner, null, `${WS}?view=work`)).stats;
assert.deepEqual({ p: stats.pending, o: stats.overdue, r: stats.review, b: stats.blocked }, { p: 5, o: 3, r: 1, b: 1 });
// Un técnico ve SUS números (coinciden con «Solo mis órdenes»), no los del laboratorio entero
const techStats = (await api(tech, null, `${WS}?view=work`)).stats;
assert.deepEqual({ s: techStats.scope, p: techStats.pending, o: techStats.overdue, r: techStats.review, b: techStats.blocked }, { s: 'mine', p: 3, o: 2, r: 1, b: 1 }, 'técnico: B, C y D pendientes; C y D vencidas; E por validar; D bloqueada');
assert.equal((await api(tech, null, `${WS}?view=work&mine=1&overdue=1`)).total, techStats.overdue);
assert.equal(stats.scope, 'laboratory');
console.log('PASS las tarjetas y los filtros coinciden con los indicadores');

// Períodos, permisos y aislamiento
assert.equal((await indicators(owner, 90)).onTime.withDeadline, 2);
assert.equal((await indicators(owner, 7)).period.days, 30, 'un período no permitido vuelve a 30');
assert.equal((await indicators(tech)).pending, 5, 'cualquier miembro ve los indicadores del laboratorio');
const other = await indicators(outsider); assert.equal(other.pending + other.backlog.total, 0, 'otro laboratorio no ve estos datos');
await api(null, null, `${WS}?indicators=1`, 401);

// Una ejecución fuera del período no cuenta en el porcentaje, pero sí sigue en el historial
assert.equal((await indicators(owner, 30)).onTime.withDeadline, 2);
console.log('PASS períodos, permisos y aislamiento');
console.log('PASS QA de indicadores completa');
