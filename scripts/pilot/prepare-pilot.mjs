// Prepara un laboratorio FICTICIO para la prueba con técnicos: cuentas, equipos, planes con lista de verificación
// y una orden asignada a cada técnico. Solo funciona contra el servidor local y escribe las claves en un archivo
// que git ignora (outputs/piloto-credenciales.md). No imprime las claves en pantalla.
//
//   npm run dev -- --port 5185            (en otra terminal)
//   node scripts/pilot/prepare-pilot.mjs [--technicians 4]
//
// Se puede repetir las veces que haga falta: cada ejecución crea un laboratorio nuevo con cuentas nuevas.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const COUNT = Math.max(1, Math.min(6, Number(arg('technicians', 4))));
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Solo se permite el servidor local.');
const WS = '/api/product/workspace';
const stamp = Date.now().toString(36);

const bogota = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const daysAgo = n => bogota.format(new Date(Date.now() - n * 86400000));
const password = () => `Piloto-${randomBytes(4).toString('hex')}-26A`;

async function post(who, payload, expected = 200) {
  const r = await fetch(`${base}${WS}`, { method: 'POST', headers: { cookie: who.cookie, origin: base, 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  const text = await r.text();
  if (r.status !== expected) throw new Error(`${payload.action}: ${r.status} ${text}`);
  return text ? JSON.parse(text) : {};
}
async function get(who, query) {
  const r = await fetch(`${base}${WS}?${query}`, { headers: { cookie: who.cookie, origin: base } });
  if (!r.ok) throw new Error(`GET ${query}: ${r.status}`);
  return r.json();
}
async function account(label, fullName) {
  const email = `${label}-${stamp}@piloto.test`, pass = password();
  const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password: pass, fullName }) });
  if (r.status !== 201) throw new Error(`No se pudo crear la cuenta ${label} (${r.status}). ¿El servidor local está corriendo y migrado?`);
  return { email, password: pass, fullName, cookie: r.headers.get('set-cookie').split(';')[0] };
}

const boss = await account('responsable', 'Responsable Piloto');
await post(boss, { action: 'onboard', organizationName: `Laboratorio Piloto ${stamp}`, laboratoryName: 'Laboratorio de práctica', laboratoryCode: `PIL-${stamp.toUpperCase().slice(-4)}` });

const techs = [];
for (let i = 1; i <= COUNT; i++) {
  const t = await account(`tecnico${i}`, `Técnico ${i}`);
  await post(t, { action: 'join', token: (await post(boss, { action: 'invite', role: 'technician' })).token });
  techs.push(t);
}
const members = (await get(boss, 'view=work')).members;
techs.forEach(t => { t.id = members.find(m => m.email === t.email).id; });

// ---------- Equipos ----------
const equipment = [
  { key: 'balanza', code: 'EQ-P01', name: 'Balanza analítica', type: 'Medición', location: 'Sala 1', meter: null },
  { key: 'centrifuga', code: 'EQ-P02', name: 'Centrífuga de mesa', type: 'Separación', location: 'Sala 2', meter: { type: 'hours', value: 1200 } },
  { key: 'ph', code: 'EQ-P03', name: 'pH-metro portátil', type: 'Medición', location: 'Sala 1', meter: null },
  { key: 'autoclave', code: 'EQ-P04', name: 'Autoclave', type: 'Esterilización', location: 'Sala 3', meter: { type: 'cycles', value: 340 } },
  { key: 'microscopio', code: 'EQ-P05', name: 'Microscopio óptico', type: 'Óptica', location: 'Sala 4', meter: null },
  { key: 'incubadora', code: 'EQ-P06', name: 'Incubadora', type: 'Térmico', location: 'Sala 3', meter: { type: 'hours', value: 800 } },
];
for (const e of equipment) {
  e.id = (await post(boss, { action: 'create_asset', code: e.code, name: e.name, type: e.type, location: e.location, manufacturer: 'Ficticio', model: 'M-1', serialNumber: `SN-${e.code}`, meterType: e.meter?.type ?? 'none', currentValue: e.meter?.value, source: 'Datos de prueba' })).assetId;
  // El equipo parte como "pendiente de revisión"; el responsable lo declara disponible, como haría en la práctica.
  const a = (await get(boss, `view=assets&q=${e.code}`)).items.find(i => i.id === e.id);
  await post(boss, { action: 'availability', assetId: e.id, version: a.version, availability: 'available', note: 'Verificado para la prueba' });
}
const eq = Object.fromEntries(equipment.map(e => [e.key, e]));

// ---------- Planes con lista de verificación ----------
const step = (text, kind = 'check', unit = '', required = true) => ({ text, kind, unit, required });
const plans = [
  { eq: 'balanza', title: 'Verificación y limpieza de la balanza', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: daysAgo(45),
    procedure: '1. Retira el plato y límpialo con un paño sin pelusa.\n2. Revisa que la balanza esté nivelada (burbuja al centro).\n3. Pesa la masa patrón de 100 g y anota el valor.\n4. Deja el equipo limpio y cubierto.',
    checklist: [step('Plato limpio y seco'), step('Balanza nivelada'), step('Peso de la masa patrón de 100 g', 'number', 'g'), step('Observaciones', 'text', '', false)] },
  { eq: 'ph', title: 'Calibración del pH-metro', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: daysAgo(35),
    procedure: '1. Enjuaga el electrodo con agua destilada.\n2. Calibra con las soluciones de pH 4, 7 y 10, en ese orden.\n3. Anota la pendiente que muestra el equipo.\n4. Guarda el electrodo en su solución.',
    checklist: [step('Electrodo enjuagado'), step('Calibrado con pH 4, 7 y 10'), step('Pendiente del electrodo', 'number', '%'), step('Electrodo guardado en su solución')] },
  { eq: 'centrifuga', title: 'Mantenimiento de la centrífuga', triggerType: 'usage', intervalUsage: 500, lastCompletedUsage: 650,
    procedure: '1. Desconecta el equipo.\n2. Limpia la cámara y el rotor con alcohol.\n3. Revisa que no haya grietas en el rotor.\n4. Anota la lectura del horómetro.',
    checklist: [step('Equipo desconectado'), step('Cámara y rotor limpios'), step('Rotor sin grietas'), step('Observaciones', 'text', '', false)] },
  { eq: 'incubadora', title: 'Revisión de la incubadora', triggerType: 'usage', intervalUsage: 300, lastCompletedUsage: 500,
    procedure: '1. Revisa el sello de la puerta.\n2. Mide la temperatura con el termómetro patrón.\n3. Limpia las bandejas.\n4. Anota la lectura del horómetro.',
    checklist: [step('Sello de la puerta en buen estado'), step('Temperatura medida con el termómetro patrón', 'number', '°C'), step('Bandejas limpias')] },
  { eq: 'autoclave', title: 'Inspección del autoclave', triggerType: 'whichever_first', intervalDays: 60, intervalUsage: 100, lastCompletedAt: daysAgo(20), lastCompletedUsage: 250,
    procedure: '1. Revisa el empaque de la puerta.\n2. Limpia la cámara.\n3. Verifica el manómetro.',
    checklist: [step('Empaque de la puerta en buen estado'), step('Cámara limpia'), step('Manómetro en rango')] },
  { eq: 'microscopio', title: 'Limpieza de óptica del microscopio', triggerType: 'calendar', intervalDays: 90, lastCompletedAt: daysAgo(10),
    procedure: '1. Limpia los objetivos con papel óptico.\n2. Revisa la lámpara.\n3. Cubre el equipo.',
    checklist: [step('Objetivos limpios'), step('Lámpara funcionando'), step('Equipo cubierto')] },
];
for (const p of plans) {
  const { eq: key, ...rest } = p;
  await post(boss, { action: 'create_plan', assetId: eq[key].id, source: 'Procedimiento de prueba v1', ...rest });
}
const planIds = Object.fromEntries((await get(boss, 'view=plans')).items.map(i => [i.title, i.id]));

// ---------- Una orden asignada a cada técnico ----------
const assignment = ['Verificación y limpieza de la balanza', 'Calibración del pH-metro', 'Revisión de la incubadora', 'Mantenimiento de la centrífuga', 'Inspección del autoclave', 'Limpieza de óptica del microscopio'];
const orders = [];
for (let i = 0; i < techs.length; i++) {
  const title = assignment[i];
  await post(boss, { action: 'create_order', planId: planIds[title] });
  const order = (await get(boss, `view=work&q=${encodeURIComponent(title)}`)).items.find(o => o.task === title);
  await post(boss, { action: 'order_action', operation: 'assign', orderId: order.id, version: order.version, assignedUserId: techs[i].id });
  orders.push({ tech: techs[i], title, code: order.code });
}

// ---------- Archivo con las claves (ignorado por git) ----------
const eqByTitle = t => ({ 'Verificación y limpieza de la balanza': eq.balanza, 'Calibración del pH-metro': eq.ph, 'Revisión de la incubadora': eq.incubadora, 'Mantenimiento de la centrífuga': eq.centrifuga, 'Inspección del autoclave': eq.autoclave, 'Limpieza de óptica del microscopio': eq.microscopio })[t];
const lines = [
  '# Claves de la prueba con técnicos (DATOS FICTICIOS)', '',
  `Preparado: ${new Date().toLocaleString('es-CO')}. **No subir a git ni compartir fuera de la prueba.** Este archivo está en \`outputs/\`, que git ignora.`, '',
  `Dirección: ${base}/login`, '',
  '## Facilitador (hace de responsable)', '',
  `- Correo: ${boss.email}`, `- Clave: ${boss.password}`, '',
  '## Técnicos', '', '| Técnico | Correo | Clave | Su orden | Equipo | ¿Contador? |', '|---|---|---|---|---|---|',
  ...orders.map(o => { const e = eqByTitle(o.title); return `| ${o.tech.fullName} | ${o.tech.email} | ${o.tech.password} | ${o.code} · ${o.title} | ${e.code} ${e.name} | ${e.meter ? `Sí (${e.meter.type === 'hours' ? 'horas' : 'ciclos'}, lectura actual ${e.meter.value})` : 'No'} |`; }), '',
  '## Equipos del laboratorio', '', ...equipment.map(e => `- ${e.code} · ${e.name} · ${e.location}${e.meter ? ` · contador ${e.meter.type === 'hours' ? 'en horas' : 'en ciclos'} (${e.meter.value})` : ''}`), '',
  '## Para la tarea de corrección', '', 'Cuando el técnico envíe su orden a revisión, entra como responsable, abre la orden y usa **Devolver para corregir** con un motivo claro (por ejemplo: «Falta anotar el valor de la medición»). El técnico debe corregirla y enviarla otra vez.', '',
];
const out = path.resolve(import.meta.dirname, '..', '..', 'outputs');
fs.mkdirSync(out, { recursive: true });
const file = path.join(out, 'piloto-credenciales.md');
fs.writeFileSync(file, lines.join('\n'));
console.log(`Listo: laboratorio ficticio con ${techs.length} técnicos, ${equipment.length} equipos, ${plans.length} planes y ${orders.length} órdenes asignadas.`);
console.log(`Las claves están en: ${file}`);
