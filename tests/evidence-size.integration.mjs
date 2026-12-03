// Prueba de integración: las evidencias grandes (fotos de celular) se aceptan hasta 10 MB y no más.
// Existe porque el marco de trabajo limitaba por defecto cualquier envío a 1 MB (error 413) y las pruebas anteriores solo usaban imágenes diminutas.
// Solo contra el servidor local.
//   MANTIS_TEST_URL=http://localhost:5185 node tests/evidence-size.integration.mjs
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Solo se permite el servidor local.');
const stamp = Date.now(); const WS = '/api/product/workspace';

const email = `tamano-${stamp}@example.test`;
const reg = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password: 'Mantis-Local-QA-2026!', fullName: 'QA Tamaño' }) });
assert.equal(reg.status, 201);
const cookie = reg.headers.get('set-cookie').split(';')[0];
const api = async (payload, path = WS) => { const r = await fetch(`${base}${path}`, { method: payload ? 'POST' : 'GET', headers: { cookie, origin: base, ...(payload ? { 'content-type': 'application/json' } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}) }); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };
await api({ action: 'onboard', organizationName: 'QA Tamaño', laboratoryName: 'Lab tamaño', laboratoryCode: 'QT' });
const asset = await api({ action: 'create_asset', code: 'TM-1', name: 'Equipo', type: 'Prueba', meterType: 'none' });
await api({ action: 'report_incident', assetId: asset.assetId, task: 'Prueba de tamaño', priority: 'medium' });
const order = (await api(null, `${WS}?view=work`)).items[0];
const owner = (await api(null, `${WS}?view=work`)).members[0];
await api({ action: 'order_action', operation: 'assign', orderId: order.id, version: order.version, assignedUserId: owner.id });
const fresh = (await api(null, `${WS}?order=${order.id}`)).order;
await api({ action: 'order_action', operation: 'start', orderId: order.id, version: fresh.version });

const upload = async (bytes, type = 'image/jpeg', name = 'foto.jpg') => {
  const form = new FormData(); form.set('orderId', order.id); form.set('file', new Blob([bytes], { type }), name);
  return fetch(`${base}/api/product/evidence`, { method: 'POST', headers: { cookie, origin: base }, body: form });
};
const photo = size => new Uint8Array(randomBytes(size)); // relleno aleatorio del tamaño pedido

for (const [mb, label] of [[0.5, '0,5 MB'], [2, '2 MB (foto típica)'], [6, '6 MB (foto grande)'], [9.5, '9,5 MB (casi el máximo)']]) {
  const r = await upload(photo(Math.round(mb * 1024 * 1024)));
  assert.equal(r.status, 200, `${label}: ${await r.text()}`);
  console.log(`PASS se acepta una evidencia de ${label}`);
}
const tooBig = await upload(photo(11 * 1024 * 1024));
assert.ok([400, 413].includes(tooBig.status), `11 MB debe rechazarse (HTTP ${tooBig.status})`);
console.log(`PASS una evidencia de 11 MB se rechaza (HTTP ${tooBig.status})`);

const files = (await api(null, `/api/product/evidence?order=${order.id}`)).files;
assert.equal(files.length, 4, 'las 4 evidencias válidas quedaron guardadas');
assert.ok(files.some(f => f.size_bytes > 9 * 1024 * 1024));
const first = files.find(f => f.size_bytes > 9 * 1024 * 1024);
const download = await fetch(`${base}/api/product/evidence?id=${first.id}`, { headers: { cookie } });
assert.equal(download.status, 200);
assert.equal((await download.arrayBuffer()).byteLength, first.size_bytes, 'el archivo descargado conserva su tamaño');
console.log('PASS las evidencias grandes se guardan y se descargan completas');
console.log('PASS QA de tamaño de evidencias completa');
