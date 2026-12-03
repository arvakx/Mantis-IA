// Crea un laboratorio de demostración en el servidor LOCAL para recorrer la aplicación con datos realistas.
// No toca la web pública. Las cuentas y contraseñas de prueba se guardan en outputs/demo-local/ACCESO.md (no se sube a git).
//   node scripts/demo/seed-local.mjs            (servidor en http://localhost:5185)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw new Error('Solo se permite el servidor local.');
const WS = '/api/product/workspace';
const bog = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const d = n => bog.format(new Date(Date.now() + n * 86400000));
const tag = Date.now().toString(36);
const pass = () => `Demo-${crypto.randomBytes(5).toString('hex')}-Mx9`;
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.4\n%%EOF\n');

async function register(fullName, user) {
  const email = `${user}.${tag}@demo-local.test`, password = pass();
  const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password, fullName }) });
  if (r.status !== 201) throw new Error(await r.text());
  return { fullName, email, password, cookie: r.headers.get('set-cookie').split(';')[0] };
}
const api = async (who, payload, p = WS) => {
  const r = await fetch(base + p, { method: payload ? 'POST' : 'GET', headers: { cookie: who.cookie, origin: base, ...(payload ? { 'content-type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) });
  const t = await r.text(); if (!r.ok) throw new Error(`${JSON.stringify(payload)?.slice(0, 90)} → ${t}`); return t ? JSON.parse(t) : {};
};
const attach = async (who, orderId, bytes, type, name) => {
  const f = new FormData(); f.set('orderId', orderId); f.set('file', new Blob([bytes], { type }), name);
  const r = await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie: who.cookie, origin: base }, body: f });
  if (!r.ok) throw new Error(await r.text());
};

const laura = await register('Laura Gómez', 'laura'), carlos = await register('Carlos Pérez', 'carlos'), sofia = await register('Sofía Ramírez', 'sofia');
await api(laura, { action: 'onboard', organizationName: 'Universidad Aliada (demo local)', laboratoryName: 'Laboratorio de Ensayos', laboratoryCode: 'LE', location: 'Bloque C' });
await api(carlos, { action: 'join', token: (await api(laura, { action: 'invite', role: 'technician' })).token });
await api(sofia, { action: 'join', token: (await api(laura, { action: 'invite', role: 'manager' })).token });
const members = (await api(laura, null, `${WS}?view=work`)).members; const carlosId = members.find(m => m.email === carlos.email).id;

const equipos = [
  ['BAL-01', 'Balanza analítica', 'Balanza', 'Sala de pesaje', 'Mettler Toledo', 'XPR205', 'B812345', true],
  ['BAL-02', 'Balanza de precisión', 'Balanza', 'Sala de pesaje', 'Ohaus', 'PX3202', 'C330981', true],
  ['HOR-01', 'Horno de secado', 'Horno', 'Sala de muestras', 'Memmert', 'UN55', 'M550012', true],
  ['CEN-01', 'Centrífuga de laboratorio', 'Centrífuga', 'Laboratorio de procesos', 'Eppendorf', '5804 R', 'E58040977', false],
  ['PH-01', 'pH-metro de mesa', 'Medidor', 'Laboratorio de procesos', 'Hanna', 'HI5221', 'H5221093', true],
  ['CAM-01', 'Cabina de flujo laminar', 'Cabina', 'Microbiología', 'Esco', 'AVC-4A1', 'ES2019331', false],
  ['COMP-01', 'Compresor de aire', 'Compresor', 'Taller de mantenimiento', 'Atlas Copco', 'GX7', 'AC77120', false],
];
const ids = {};
for (const [code, name, type, location, manufacturer, model, serialNumber, cal] of equipos) {
  ids[code] = (await api(laura, { action: 'create_asset', code, name, type, location, manufacturer, model, serialNumber, meterType: code === 'COMP-01' ? 'hours' : 'none', currentValue: code === 'COMP-01' ? 1840 : undefined, requiresCalibration: cal ? 'on' : undefined, source: 'Inventario 2026' })).assetId;
}
const plan = (code, p) => api(laura, { action: 'create_plan', assetId: ids[code], triggerType: 'calendar', ...p });
await plan('BAL-01', { kind: 'calibration', title: 'Calibración anual', intervalDays: 365, lastCompletedAt: d(-340), procedure: 'Calibración externa en 5 puntos (10 g a 200 g) por laboratorio acreditado.', source: 'PR-MET-01 v2' });
await plan('BAL-01', { kind: 'verification', title: 'Verificación con pesa patrón', intervalDays: 30, lastCompletedAt: d(-12), procedure: 'Pesa patrón E2 de 100 g; registrar lectura y error.', source: 'PR-MET-03 v1' });
await plan('BAL-02', { kind: 'calibration', title: 'Calibración anual', intervalDays: 365, lastCompletedAt: d(-200), procedure: 'Calibración externa en 3 puntos.', source: 'PR-MET-01 v2' });
await plan('HOR-01', { kind: 'verification', title: 'Verificación de temperatura', intervalDays: 90, lastCompletedAt: d(-100), procedure: 'Termómetro patrón en 3 puntos (60, 105 y 150 °C).', source: 'PR-MET-02 v1' });
await plan('HOR-01', { title: 'Limpieza y revisión de empaques', intervalDays: 60, lastCompletedAt: d(-20), procedure: 'Limpiar cámara, revisar empaque de puerta y ventilador.', source: 'Manual Memmert, sección 9', checklist: [{ text: 'Cámara limpia', kind: 'check' }, { text: 'Empaque sin grietas', kind: 'check' }, { text: 'Temperatura indicada a 105 °C', kind: 'number', unit: '°C' }] });
await plan('CEN-01', { title: 'Inspección de rotor y cámara', intervalDays: 90, lastCompletedAt: d(-95), procedure: 'Revisar rotor, corrosión y sellos; limpiar cámara.', source: 'Manual Eppendorf 5804' });
await plan('CAM-01', { title: 'Revisión de filtros y flujo', intervalDays: 180, lastCompletedAt: d(-60), procedure: 'Medir velocidad de flujo y revisar indicador de filtro HEPA.', source: 'Manual Esco' });
await api(laura, { action: 'create_plan', assetId: ids['COMP-01'], title: 'Cambio de aceite y filtro', triggerType: 'usage', intervalUsage: 500, lastCompletedUsage: 1500, procedure: 'Cambiar aceite y filtro de aire.', source: 'Manual Atlas Copco GX' });

const plans = (await api(laura, null, `${WS}?view=plans`)).items;
const planOf = (code, title) => plans.find(p => p.asset_code === code && p.title === title);
const order = async q => (await api(laura, null, `${WS}?view=work&q=${encodeURIComponent(q)}`)).items[0];

// Calibración de la balanza con un punto fuera: queda no conforme y el equipo sale de servicio.
await api(laura, { action: 'create_order', planId: planOf('BAL-01', 'Calibración anual').id });
let o = await order('BAL-01');
await api(laura, { action: 'order_action', operation: 'assign', orderId: o.id, version: o.version, assignedUserId: carlosId });
o = await order('BAL-01'); await api(carlos, { action: 'order_action', operation: 'start', orderId: o.id, version: o.version });
await attach(carlos, o.id, pdf, 'application/pdf', 'certificado-CC-2026-118.pdf');
o = await order('BAL-01');
await api(carlos, { action: 'order_action', operation: 'complete', orderId: o.id, version: o.version, performedDay: d(-1), technicianName: 'Metrología Andina SAS', workSummary: 'Calibración externa en 3 puntos.', calProvider: 'Metrología Andina SAS', calAccreditation: 'ONAC 14-LAC-001', calCertificate: 'CC-2026-118', calCertificateDate: d(-1), calPoints: [{ label: '10 g', unit: 'g', nominal: '10', error: '0,0001', uncertainty: '0,0001', tolerance: '0,0005' }, { label: '100 g', unit: 'g', nominal: '100', error: '-0,0002', uncertainty: '0,0002', tolerance: '0,0005' }, { label: '200 g', unit: 'g', nominal: '200', error: '0,0004', uncertainty: '0,0002', tolerance: '0,0005' }], calImpact: 'Se revisan los ensayos de humedad pesados desde marzo; se repiten los que estén a menos de 0,001 g del límite.' });

// Limpieza del horno: ejecutada y validada por otra persona.
await api(laura, { action: 'create_order', planId: planOf('HOR-01', 'Limpieza y revisión de empaques').id });
o = await order('Limpieza y revisión');
await api(laura, { action: 'order_action', operation: 'assign', orderId: o.id, version: o.version, assignedUserId: carlosId });
o = await order('Limpieza y revisión'); await api(carlos, { action: 'order_action', operation: 'start', orderId: o.id, version: o.version });
await attach(carlos, o.id, png, 'image/png', 'horno-limpio.png');
o = await order('Limpieza y revisión');
await api(carlos, { action: 'order_action', operation: 'complete', orderId: o.id, version: o.version, performedDay: d(0), technicianName: carlos.fullName, workSummary: 'Cámara limpia, empaque en buen estado, 105,2 °C.', checklistResults: JSON.parse(o.checklist).map((s, i) => ({ stepId: s.id, result: i < 2 ? 'pass' : '', value: i === 2 ? '105,2' : '', note: '' })) });
o = await order('Limpieza y revisión'); await api(sofia, { action: 'order_action', operation: 'validate', orderId: o.id, version: o.version });

// Centrífuga vencida, con orden asignada sin empezar; hallazgo en la cabina.
await api(laura, { action: 'create_order', planId: planOf('CEN-01', 'Inspección de rotor y cámara').id, priority: 'high' });
o = await order('Inspección de rotor'); await api(laura, { action: 'order_action', operation: 'assign', orderId: o.id, version: o.version, assignedUserId: carlosId });
await api(carlos, { action: 'report_incident', assetId: ids['CAM-01'], task: 'La alarma de flujo suena de forma intermitente al encender la cabina.', priority: 'high' });

// Criticidad de cada equipo y una falla de ejemplo en el compresor.
const ratings = { 'BAL-01': [[3, 1, 3], 'Ensayos acreditados de humedad; no hay otra balanza analítica.'], 'BAL-02': [[2, 1, 2], 'Ensayos de rutina; la BAL-01 puede reemplazarla.'], 'HOR-01': [[3, 2, 2], 'Secado de muestras para humedad; reparación de varios días.'], 'CEN-01': [[2, 2, 2], 'Separación de muestras; rotor con riesgo moderado.'], 'PH-01': [[2, 1, 1], 'Hay pH-metro portátil de respaldo.'], 'CAM-01': [[2, 3, 2], 'Protege al operador frente a muestras biológicas.'], 'COMP-01': [[1, 1, 2], 'Aire de servicio; no interviene en resultados.'] };
for (const [code, [[quality, safety, operation], note]] of Object.entries(ratings)) {
  const eq = (await api(laura, null, `${WS}?view=assets&asset=${ids[code]}`)).detail.equipment;
  await api(laura, { action: 'set_criticality', assetId: ids[code], version: eq.version, scores: { quality, safety, operation }, note });
}
await api(carlos, { action: 'report_incident', assetId: ids['COMP-01'], task: 'El compresor se apaga por temperatura alta.', priority: 'medium' });
o = await order('COMP-01'); await api(laura, { action: 'order_action', operation: 'assign', orderId: o.id, version: o.version, assignedUserId: carlosId });
o = await order('COMP-01'); await api(carlos, { action: 'order_action', operation: 'start', orderId: o.id, version: o.version });
await attach(carlos, o.id, png, 'image/png', 'ventilador.png');
o = await order('COMP-01');
await api(carlos, { action: 'order_action', operation: 'complete', orderId: o.id, version: o.version, performedDay: d(-1), technicianName: carlos.fullName, workSummary: 'Se cambió el ventilador del enfriador; prueba de 2 h sin apagados.', failMode: 'overheat', failCause: 'component', failDescription: 'Ventilador del enfriador bloqueado.', failStart: `${d(-2)}T09:00`, failEnd: `${d(-1)}T15:30` });

const out = path.resolve(import.meta.dirname, '..', '..', 'outputs', 'demo-local'); fs.mkdirSync(out, { recursive: true });
const file = path.join(out, 'ACCESO.md');
fs.writeFileSync(file, `# Acceso al laboratorio de demostración (solo local)

Dirección: ${base}/login   ·   Creado: ${new Date().toLocaleString('es-CO')}

Estas cuentas existen solo en la base de datos de tu computador. No funcionan en la web pública.

| Persona | Rol | Correo | Contraseña |
|---|---|---|---|
| ${laura.fullName} | Propietaria | ${laura.email} | ${laura.password} |
| ${sofia.fullName} | Responsable | ${sofia.email} | ${sofia.password} |
| ${carlos.fullName} | Técnico | ${carlos.email} | ${carlos.password} |
`);
console.log(`Laboratorio de demostración listo. Accesos en ${path.relative(process.cwd(), file)}`);
