// Prueba de integración de la recuperación y el cambio de contraseña.
// Solo contra el servidor local; crea cuentas sintéticas.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/account-recovery.integration.mjs
import assert from 'node:assert/strict';
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Solo se permite el servidor local.');
const stamp = Date.now(); const WS = '/api/product/workspace';
const password = 'Mantis-Local-QA-2026!', newPassword = 'Otra-Clave-Segura-2027x';
// Cada ejecución simula una dirección distinta para no chocar con los límites de intentos.
const ip = `10.${stamp % 250}.${(stamp >> 3) % 250}.${(stamp >> 5) % 250}`;
const headers = extra => ({ origin: base, 'content-type': 'application/json', 'x-forwarded-for': ip, ...extra });

async function call(path, body, { cookie, expected = 200, method = body ? 'POST' : 'GET' } = {}) {
  const r = await fetch(`${base}${path}`, { method, headers: headers(cookie ? { cookie } : {}), ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await r.text(); assert.equal(r.status, expected, `${path}: ${text}`);
  return { json: text ? JSON.parse(text) : {}, setCookie: r.headers.get('set-cookie') };
}
async function account(name) {
  const email = `${name}-${stamp}@example.test`;
  const { setCookie } = await call('/api/auth/register', { email, password, fullName: `QA ${name}` }, { expected: 201 });
  return { email, cookie: setCookie.split(';')[0] };
}
const login = async (email, pass, expected = 200) => (await call('/api/auth/login', { email, password: pass }, { expected })).setCookie?.split(';')[0];

const owner = await account('propietario'), boss = await account('responsable'), tech = await account('tecnico'), outsider = await account('externo');
await call(WS, { action: 'onboard', organizationName: 'QA Claves', laboratoryName: 'Lab claves', laboratoryCode: 'QK' }, { cookie: owner.cookie });
await call(WS, { action: 'join', token: (await call(WS, { action: 'invite', role: 'manager' }, { cookie: owner.cookie })).json.token }, { cookie: boss.cookie });
await call(WS, { action: 'join', token: (await call(WS, { action: 'invite', role: 'technician' }, { cookie: owner.cookie })).json.token }, { cookie: tech.cookie });
await call(WS, { action: 'onboard', organizationName: 'Otro', laboratoryName: 'Otro lab', laboratoryCode: 'OT' }, { cookie: outsider.cookie });
const members = (await call(`${WS}?view=work`, null, { cookie: owner.cookie })).json.members;
const idOf = u => members.find(m => m.email === u.email).id;

// 1) "Olvidé mi contraseña": respuesta idéntica exista o no la cuenta, y con límite de intentos
const known = await call('/api/auth/forgot', { email: tech.email });
const unknown = await call('/api/auth/forgot', { email: `nadie-${stamp}@example.test` });
assert.deepEqual(known.json, unknown.json, 'no debe revelar si la cuenta existe');
await call('/api/auth/forgot', { email: 'no-es-un-correo' }, { expected: 400 });
await call('/api/auth/forgot', { email: tech.email });
await call('/api/auth/forgot', { email: tech.email });
await call('/api/auth/forgot', { email: tech.email }, { expected: 429 }); // el 4.º intento seguido con el mismo correo se bloquea
console.log('PASS olvidé mi contraseña: misma respuesta exista o no la cuenta, correo inválido y límite de intentos');

// 2) Código entregado por el responsable: quién puede y quién no
const issue = (who, user, expected = 200) => call(WS, { action: 'issue_reset', userId: idOf(user) }, { cookie: who.cookie, expected });
await issue(tech, boss, 403);               // un técnico no entrega códigos
await issue(owner, owner, 403);             // nadie para sí mismo
await issue(boss, owner, 403);              // un responsable no restablece al propietario
await issue(boss, boss, 403);
await call(WS, { action: 'issue_reset', userId: 'no-existe' }, { cookie: owner.cookie, expected: 404 });
await call(WS, { action: 'issue_reset', userId: idOf(owner) }, { cookie: outsider.cookie, expected: 404 }); // otro laboratorio
const byBoss = (await issue(boss, tech)).json;             // un responsable sí puede con un técnico
assert.ok(byBoss.token && byBoss.link.includes('/restablecer?token='));
const byOwner = (await issue(owner, tech)).json;            // y el propietario también; el código anterior queda anulado
const asBoss = (await issue(owner, boss)).json;             // el propietario puede restablecer a un responsable
assert.ok(asBoss.token);
console.log('PASS entregar un código: permisos por rol y aislamiento entre laboratorios');

// 3) Usar el código
const techSession = await login(tech.email, password);
const reset = (token, pass, expected = 200) => call('/api/auth/reset', { token, password: pass }, { expected });
await reset(byBoss.token, newPassword, 400);                // anulado por el código nuevo
await reset('codigo-que-no-existe-0000000000', newPassword, 400);
await reset(byOwner.token, 'corta', 400);                   // contraseña débil
await reset(byOwner.token, newPassword);
await reset(byOwner.token, newPassword, 400);               // un código sirve una sola vez
await login(tech.email, password, 401);                     // la contraseña anterior ya no sirve
await call(`${WS}?view=work`, null, { cookie: techSession, expected: 401 }); // y se cerraron sus sesiones
const afterReset = await login(tech.email, newPassword);
await call(`${WS}?view=work`, null, { cookie: afterReset });
console.log('PASS usar el código: contraseña débil, un solo uso, anulación del anterior y sesiones cerradas');

// 4) Cambiar la contraseña estando dentro
const sessionA = afterReset, sessionB = await login(tech.email, newPassword);
const change = (cookie, current, next, expected = 200) => call('/api/auth/password', { current, next }, { cookie, expected });
await call('/api/auth/password', { current: newPassword, next: 'Mas-Claves-Seguras-2028y' }, { expected: 401 }); // sin sesión
await change(sessionA, 'incorrecta-1234567', 'Mas-Claves-Seguras-2028y', 400);
await change(sessionA, newPassword, 'corta', 400);
await change(sessionA, newPassword, newPassword, 400);
const third = 'Mas-Claves-Seguras-2028y';
await change(sessionA, newPassword, third);
await call(`${WS}?view=work`, null, { cookie: sessionA });                    // esta sesión sigue
await call(`${WS}?view=work`, null, { cookie: sessionB, expected: 401 });     // las demás se cierran
await login(tech.email, newPassword, 401);
await login(tech.email, third);
console.log('PASS cambiar contraseña: valida la actual, cierra las otras sesiones y conserva esta');
// 5) Registro abierto: una misma conexión no puede crear cuentas sin límite
const crowd = `10.77.${stamp % 250}.${(stamp >> 2) % 250}`;
for (let i = 0; i < 10; i++) {
  const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { origin: base, 'content-type': 'application/json', 'x-forwarded-for': crowd }, body: JSON.stringify({ email: `masivo${i}-${stamp}@example.test`, password, fullName: `QA masivo ${i}` }) });
  assert.equal(r.status, 201, await r.text());
}
const blocked = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { origin: base, 'content-type': 'application/json', 'x-forwarded-for': crowd }, body: JSON.stringify({ email: `masivo11-${stamp}@example.test`, password, fullName: 'QA masivo 11' }) });
assert.equal(blocked.status, 429);
console.log('PASS registro abierto: máximo 10 cuentas por conexión cada 15 minutos');
console.log('PASS QA de recuperación y cambio de contraseña completa');
