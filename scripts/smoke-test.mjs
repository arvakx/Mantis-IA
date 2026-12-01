// Comprobación rápida de una versión PUBLICADA de Mantis-IA (también sirve en local).
//
//   node scripts/smoke-test.mjs https://tu-direccion                              nivel ligero: no crea datos
//   node scripts/smoke-test.mjs https://tu-direccion --completo --confirmo-datos-de-prueba
//
// Nivel completo: crea UNA cuenta y UN laboratorio de prueba (marcados «SMOKE») y recorre el flujo entero:
// registro, equipo, plan con lista de verificación, nueva versión, orden, evidencia, ejecución, validación,
// indicadores, hoja de vida, avisos y cambio de contraseña. Esos datos quedan en la base (no se pueden borrar desde aquí).
import { randomBytes } from 'node:crypto';

const target = process.argv[2];
const full = process.argv.includes('--completo');
if (!target || !/^https?:\/\//.test(target)) { console.error('Uso: node scripts/smoke-test.mjs <https://direccion> [--completo --confirmo-datos-de-prueba]'); process.exit(2); }
if (full && !process.argv.includes('--confirmo-datos-de-prueba')) { console.error('El nivel completo crea datos de prueba. Agrega --confirmo-datos-de-prueba para continuar.'); process.exit(2); }
const base = target.replace(/\/$/, '');
const WS = '/api/product/workspace';
let failed = 0;
const step = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? ` — ${detail}` : ''}`); return ok; };
const get = (path, init = {}) => fetch(`${base}${path}`, { redirect: 'manual', ...init });

// ---------- Nivel ligero ----------
for (const path of ['/', '/feria', '/stand']) {
  const r = await get(path);
  step(path + ' abre el MVP', [302, 303, 307, 308].includes(r.status) && r.headers.get('location') === '/product', 'HTTP ' + r.status);
}
for (const [path, expected, mustInclude] of [['/login', 200, 'Mantis-IA'], ['/registro', 200, 'Mantis-IA'], ['/recuperar', 200, 'contraseña'], ['/restablecer', 200, 'contraseña']]) {
  const r = await get(path); const html = await r.text();
  step(`${path} abre`, r.status === expected && html.includes(mustInclude), `HTTP ${r.status}`);
}
const product = await get('/product');
step('/product sin sesión manda a ingresar', [301, 302, 303, 307, 308].includes(product.status) && (product.headers.get('location') ?? '').includes('/login'), `HTTP ${product.status}`);
step('la API sin sesión responde 401', (await get(WS)).status === 401);
step('una página que no existe responde 404', (await get('/esta-pagina-no-existe-xyz')).status === 404);
const tyx = await get('/brand/tyx.png');
step('las imágenes de marca se sirven (Tyx)', tyx.status === 200 && (tyx.headers.get('content-type') ?? '').startsWith('image/'));
const cron = await get('/api/product/notifications', { method: 'POST', headers: { origin: base, 'x-cron-secret': 'incorrecto' } });
step('el programador de avisos no acepta claves incorrectas', cron.status === 404 || cron.status === 401, `HTTP ${cron.status}`);
const crossOrigin = await get('/api/auth/login', { method: 'POST', headers: { origin: 'https://otro-sitio.example', 'content-type': 'application/json' }, body: '{}' });
step('el ingreso rechaza solicitudes de otro sitio', crossOrigin.status === 403, `HTTP ${crossOrigin.status}`);

// ---------- Nivel completo ----------
if (full) {
  const stamp = Date.now();
  const email = `smoke-${stamp}@example.test`;
  const pass1 = `Smoke-${randomBytes(4).toString('hex')}-Aa1`, pass2 = `Nueva-${randomBytes(4).toString('hex')}-Bb2`;
  let cookie = '';
  const call = async (path, body, { expected = 200, headers = {} } = {}) => {
    const r = await fetch(`${base}${path}`, { method: body ? 'POST' : 'GET', headers: { origin: base, ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const text = await r.text(); let json = {}; try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text.slice(0, 120) }; }
    return { ok: r.status === expected, status: r.status, json, setCookie: r.headers.get('set-cookie') };
  };
  const day = n => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(Date.now() + n * 86400000));
  console.log('\n--- Flujo completo (datos de prueba «SMOKE») ---');

  const reg = await call('/api/auth/register', { email, password: pass1, fullName: 'SMOKE Prueba' }, { expected: 201 });
  if (!step('crear cuenta', reg.ok, `HTTP ${reg.status}`)) process.exit(1);
  cookie = reg.setCookie.split(';')[0];
  const onboard = await call(WS, { action: 'onboard', organizationName: `SMOKE ${stamp}`, laboratoryName: 'SMOKE laboratorio', laboratoryCode: `SM${String(stamp).slice(-5)}` });
  if (!step('crear laboratorio', onboard.ok, `HTTP ${onboard.status}`)) process.exit(1);
  const asset = await call(WS, { action: 'create_asset', code: 'SMK-1', name: 'Equipo de prueba', type: 'Prueba', meterType: 'none' });
  step('crear equipo', asset.ok && asset.json.assetId);
  const plan = await call(WS, { action: 'create_plan', assetId: asset.json.assetId, title: 'SMOKE plan', triggerType: 'calendar', intervalDays: 30, lastCompletedAt: day(-40), procedure: 'Paso 1, paso 2.', source: 'Prueba', checklist: [{ text: 'Revisar', kind: 'check' }, { text: 'Medir', kind: 'number', unit: 'bar' }] });
  step('crear plan con lista de verificación', plan.ok);
  const planRow = (await call(`${WS}?view=plans`)).json.items?.[0];
  const edit = await call(WS, { action: 'update_plan', planId: planRow?.id, expectedVersion: 1, title: 'SMOKE plan', triggerType: 'calendar', intervalDays: 60, procedure: 'Paso 1, paso 2, paso 3.', source: 'Prueba', changeNote: 'Cambio de prueba', checklist: JSON.parse(planRow?.checklist ?? '[]') });
  step('editar plan (versión 2)', edit.ok && edit.json.version === 2);
  const order = await call(WS, { action: 'create_order', planId: planRow?.id });
  step('crear orden desde el plan', order.ok);
  let o = (await call(`${WS}?view=work`)).json.items?.[0];
  const me = (await call(`${WS}?view=work`)).json.members?.[0];
  const act = async (operation, extra = {}) => { const r = await call(WS, { action: 'order_action', operation, orderId: o.id, version: o.version, ...extra }); o = (await call(`${WS}?order=${o.id}`)).json.order; return r; };
  step('asignar e iniciar', (await act('assign', { assignedUserId: me?.id })).ok && (await act('start')).ok);
  const form = new FormData(); form.set('orderId', o.id);
  form.set('file', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' }), 'smoke.png');
  const up = await fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { origin: base, cookie }, body: form });
  step('subir una evidencia (almacén de archivos)', up.status === 200, `HTTP ${up.status}`);
  o = (await call(`${WS}?order=${o.id}`)).json.order;
  const ids = JSON.parse(o.checklist).map(s => s.id);
  step('enviar a revisión con la lista respondida', (await act('complete', { performedDay: day(-1), technicianName: 'SMOKE', workSummary: 'Prueba', checklistResults: [{ stepId: ids[0], result: 'pass' }, { stepId: ids[1], value: '4,5' }] })).ok);
  const self = await act('validate');
  step('quien ejecutó no valida sin motivo (separación de funciones)', self.status === 400, `HTTP ${self.status}`);
  step('validar con excepción registrada del Propietario', (await act('validate', { selfValidationReason: 'Prueba de humo' })).ok);
  const ind = await call(`${WS}?indicators=1&days=30`);
  step('indicadores', ind.ok && ind.json.indicators?.onTime?.withDeadline >= 1);
  const sheet = await call(`${WS}?lifesheet=${asset.json.assetId}`);
  step('hoja de vida', sheet.ok && sheet.json.orders?.length >= 1 && sheet.json.evidence?.length >= 1);
  const inbox = await call(`${WS}?notifications=1`);
  step('bandeja de avisos', inbox.ok, inbox.json.configured ? `servicio de correo: ${inbox.json.provider}` : 'sin servicio de correo (los avisos quedan en espera)');
  const pw = await call('/api/auth/password', { current: pass1, next: pass2 });
  step('cambiar contraseña', pw.ok);
  const logout = await call('/api/auth/logout', {});
  const login = await call('/api/auth/login', { email, password: pass2 });
  step('cerrar sesión e ingresar con la contraseña nueva', logout.ok && login.ok);
}

console.log(failed ? `\n${failed} comprobación(es) fallaron.` : '\nTodas las comprobaciones pasaron.');
process.exit(failed ? 1 : 0);
