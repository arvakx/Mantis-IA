// Prueba de carga de Mantis con un volumen realista, contra el servidor LOCAL.
//
//   npm run dev -- --port 5185        (en otra terminal, con las migraciones aplicadas)
//   node scripts/drill/load-test.mjs [--size small|medium|large] [--keep] [--report ruta.json]
//
// Crea un laboratorio nuevo "Lab Carga" con datos sintéticos (equipos, planes, usuarios, órdenes de ~2 años,
// evidencias y auditoría), mide los tiempos de cada pantalla y de varios usuarios a la vez, y al final borra lo que creó
// (salvo que pases --keep). Solo acepta localhost: nunca apuntes esto a producción.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ms, percentile, rng, root, tempDir, writeConfig } from './common.mjs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const flag = name => process.argv.includes(`--${name}`);
const SIZES = {
  small: { assets: 80, plans: 160, users: 5, orders: 1200 },
  medium: { assets: 300, plans: 600, users: 15, orders: 5000 },
  large: { assets: 1500, plans: 3000, users: 60, orders: 24000 },
};
const sizeName = arg('size', 'medium'); const size = SIZES[sizeName];
if (!size) throw new Error('--size debe ser small, medium o large.');
const base = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw new Error('Solo se permite el servidor local.');
const WS = '/api/product/workspace';
const log = (...a) => console.log(...a);
const stamp = Date.now();
const report = { size: sizeName, ...size, seed: {}, endpoints: [], concurrent: {}, checks: [] };
const check = (name, ok, detail = '') => { report.checks.push({ name, ok: Boolean(ok), detail }); log(`${ok ? 'OK ' : 'FALLA'}  ${name}${detail ? ` — ${detail}` : ''}`); return ok; };

// ---------- Cuenta y laboratorio ----------
const email = `carga-${stamp}@example.test`;
const reg = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password: 'Mantis-Local-QA-2026!', fullName: 'QA Carga' }) });
if (reg.status !== 201) throw new Error(`No se pudo registrar la cuenta de prueba (${reg.status}). ¿El servidor local está corriendo y migrado?`);
const cookie = reg.headers.get('set-cookie').split(';')[0];
const call = async (pathname, init = {}) => fetch(`${base}${pathname}`, { ...init, headers: { cookie, origin: base, ...init.headers } });
const onboard = await call(WS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'onboard', organizationName: 'Org Carga', laboratoryName: 'Lab Carga', laboratoryCode: 'CARGA' }) });
if (!onboard.ok) throw new Error(`No se pudo crear el laboratorio: ${await onboard.text()}`);
const { workspace } = await (await call(`${WS}?view=work`)).json();
const ids = { org: workspace.organizationId, lab: workspace.laboratoryId, owner: workspace.userId };

// ---------- Datos sintéticos ----------
function buildSeed() {
  const rand = rng(stamp % 100000), pick = list => list[Math.floor(rand() * list.length)];
  const DAY = 86400000, today = new Date('2026-11-27T12:00:00Z').getTime();
  const iso = offsetDays => new Date(today - offsetDays * DAY).toISOString();
  const day = offsetDays => iso(offsetDays).slice(0, 10);
  const q = v => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replaceAll("'", "''")}'`);
  const out = [];
  const insert = (table, cols, rows) => {
    for (let i = 0; i < rows.length; i += 40) out.push(`INSERT INTO ${table} (${cols.join(',')}) VALUES ${rows.slice(i, i + 40).map(r => `(${r.map(q).join(',')})`).join(',')};`);
  };
  const t0 = iso(730);
  const users = [{ id: ids.owner }];
  const userRows = [], memberRows = [];
  for (let u = 1; u < size.users; u++) {
    const id = `ld${stamp}-u${u}`; users.push({ id });
    userRows.push([id, `carga-u${u}-${stamp}@example.test`, `Técnico Carga ${u}`, 'active', t0, t0]);
    memberRows.push([`ld${stamp}-m${u}`, ids.org, id, ids.lab, u <= 2 ? 'manager' : 'technician', t0, t0]);
  }
  insert('users', ['id', 'email', 'full_name', 'status', 'created_at', 'updated_at'], userRows);
  insert('memberships', ['id', 'organization_id', 'user_id', 'laboratory_id', 'role', 'created_at', 'updated_at'], memberRows);

  const types = ['Balanza analítica', 'Centrífuga', 'pH-metro', 'Autoclave', 'Microscopio', 'Espectrofotómetro', 'Incubadora', 'Cabina de bioseguridad'];
  const assetRows = [], meterRows = [], readingRows = [], assets = [];
  for (let a = 0; a < size.assets; a++) {
    const id = `ld${stamp}-a${a}`; assets.push({ id, metered: a % 2 === 0 });
    assetRows.push([id, ids.lab, `EQ-${String(a).padStart(4, '0')}`, `${pick(types)} ${a}`, pick(types), pick(['Hach', 'Eppendorf', 'Mettler', 'Thermo']), `M-${a}`, `SN-${stamp % 1000}-${a}`, `Sala ${1 + (a % 12)}`, pick(['available', 'available', 'available', 'pending_review', 'out_of_service']), 0, 'active', 'validated', 'Inventario', iso(700), iso(30)]);
    if (a % 2 === 0) {
      meterRows.push([`ld${stamp}-mt${a}`, id, 'hours', 'h', 24 * 80 + a, iso(3), iso(700), iso(3)]);
      for (let r = 0; r < 24; r++) readingRows.push([`ld${stamp}-r${a}-${r}`, `ld${stamp}-mt${a}`, 100 * r + a, iso(700 - r * 30), ids.owner, 'Lectura', '', 'validated', iso(700 - r * 30)]);
    }
  }
  insert('assets', ['id', 'laboratory_id', 'code', 'name', 'type', 'manufacturer', 'model', 'serial_number', 'location', 'availability', 'version', 'status', 'data_status', 'source', 'created_at', 'updated_at'], assetRows);
  insert('meters', ['id', 'asset_id', 'type', 'unit', 'current_value', 'last_reading_at', 'created_at', 'updated_at'], meterRows);
  insert('meter_readings', ['id', 'meter_id', 'value', 'recorded_at', 'responsible_user_id', 'source', 'note', 'data_status', 'created_at'], readingRows);

  const checklist = JSON.stringify([{ id: 's1', text: 'Limpiar y revisar', kind: 'check', unit: '', required: true }, { id: 's2', text: 'Medir', kind: 'number', unit: 'bar', required: true }]);
  const planRows = [], versionRows = [], plans = [];
  for (let p = 0; p < size.plans; p++) {
    const asset = assets[p % assets.length], id = `ld${stamp}-p${p}`; plans.push({ id, asset });
    const days = pick([30, 60, 90, 180, 365]);
    planRows.push([id, asset.id, `Mantenimiento preventivo ${p}`, 'Limpiar, inspeccionar y registrar resultados.', 'completion', 30, 'calendar', days, day(Math.floor(rand() * 120) - 60), 'Manual del fabricante rev. A', 'validated', 1, 1, iso(700), iso(60)]);
    versionRows.push([`ld${stamp}-pv${p}`, id, 1, `Mantenimiento preventivo ${p}`, 'Limpiar, inspeccionar y registrar resultados.', checklist, 'calendar', days, 'completion', 'Manual del fabricante rev. A', 'Versión inicial', ids.owner, iso(700)]);
  }
  insert('preventive_plans', ['id', 'asset_id', 'title', 'procedure', 'schedule_basis', 'reading_max_age_days', 'trigger_type', 'interval_days', 'next_due_at', 'source', 'data_status', 'active', 'current_version', 'created_at', 'updated_at'], planRows);
  insert('plan_versions', ['id', 'plan_id', 'version', 'title', 'procedure', 'checklist', 'trigger_type', 'interval_days', 'schedule_basis', 'source', 'change_note', 'created_by_user_id', 'created_at'], versionRows);

  const orderRows = [], execRows = [], evidenceRows = [], auditRows = [];
  const openStates = ['open', 'assigned', 'in_progress', 'blocked', 'completed'];
  for (let n = 0; n < size.orders; n++) {
    const plan = plans[n % plans.length], id = `ld${stamp}-o${n}`;
    const age = Math.floor((1 - n / size.orders) * 700) + 1;               // las más nuevas, al final
    const isOpen = n >= size.orders * 0.96;                                  // ~4 % abiertas
    const status = isOpen ? pick(openStates) : (rand() < 0.97 ? 'validated' : 'cancelled');
    const worker = users[1 + Math.floor(rand() * (users.length - 1))] ?? users[0];
    orderRows.push([id, ids.org, ids.lab, plan.asset.id, plan.id, `OT-${String(n).padStart(6, '0')}`, 'preventive', status, pick(['low', 'medium', 'medium', 'high', 'critical']), `Mantenimiento preventivo ${n % plans.length}`, 'Limpiar, inspeccionar y registrar resultados.', day(age - 10), status === 'open' ? null : worker.id, ids.owner, 1, checklist, status === 'validated' ? 4 : 1, iso(age), iso(Math.max(0, age - 3))]);
    if (status === 'validated' || status === 'completed') {
      execRows.push([`ld${stamp}-e${n}`, id, `${day(age - 2)}T12:00:00-05:00`, worker.id, 'Técnico Carga', 'Trabajo realizado según procedimiento.', 'Archivos adjuntos a la orden', 1, status === 'validated' ? 'validated' : 'pending', JSON.stringify([{ stepId: 's1', result: 'pass', value: '', note: '' }, { stepId: 's2', result: '', value: '5,2', note: '' }]), iso(age - 2), iso(age - 2)]);
      evidenceRows.push([`ld${stamp}-ev${n}`, ids.org, id, plan.asset.id, `${ids.org}/ld${stamp}-ev${n}`, `foto-${n}.jpg`, 'image/jpeg', 180000, `fake${n}`, worker.id, iso(age - 2)]);
    }
    for (const [k, action] of ['order.created', 'order.assign', 'order.start', 'evidence.added', 'order.complete'].entries()) {
      auditRows.push([`ld${stamp}-au${n}-${k}`, ids.org, worker.id, 'work_order', id, action, iso(Math.max(0, age - k)), JSON.stringify({ code: `OT-${n}`, reason: k === 1 ? 'Asignación' : '' })]);
    }
  }
  insert('work_orders', ['id', 'organization_id', 'laboratory_id', 'asset_id', 'preventive_plan_id', 'code', 'type', 'status', 'priority', 'task', 'procedure', 'due_at', 'assigned_user_id', 'requested_by_user_id', 'plan_version', 'checklist', 'version', 'created_at', 'updated_at'], orderRows);
  insert('maintenance_executions', ['id', 'work_order_id', 'performed_at', 'technician_user_id', 'technician_name', 'work_summary', 'source', 'resets_plan', 'validation_status', 'checklist_results', 'created_at', 'updated_at'], execRows);
  insert('evidence', ['id', 'organization_id', 'work_order_id', 'asset_id', 'object_key', 'file_name', 'media_type', 'size_bytes', 'checksum', 'uploaded_by_user_id', 'created_at'], evidenceRows);
  insert('audit_events', ['id', 'organization_id', 'actor_user_id', 'entity_type', 'entity_id', 'action', 'occurred_at', 'payload'], auditRows);
  return { sql: out.join('\n'), assetId: assets[Math.floor(assets.length / 2)].id, planId: plans[0].id, orderId: `ld${stamp}-o${size.orders - 1}`, counts: { users: size.users, assets: assetRows.length, readings: readingRows.length, plans: planRows.length, orders: orderRows.length, executions: execRows.length, evidence: evidenceRows.length, audit: auditRows.length } };
}

const tmp = tempDir('mantis-load-');
const configPath = writeConfig(tmp);
// Se llama a wrangler con node directamente (sin shell) para que las comillas de --command funcionen igual en Windows.
const wranglerBin = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const wrangler = args => execFileSync(process.execPath, [wranglerBin, 'd1', 'execute', 'DB', '--local', '--config', configPath, '--persist-to', path.join(root, '.wrangler', 'state'), ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });

let seed;
try {
  let t = performance.now();
  seed = buildSeed();
  const file = path.join(tmp, 'seed.sql'); fs.writeFileSync(file, seed.sql);
  log(`Sembrando ${JSON.stringify(seed.counts)} (${Math.round(Buffer.byteLength(seed.sql) / 1024)} KB de SQL)…`);
  wrangler(['--file', file, '--yes']);
  report.seed = { ms: ms(t), ...seed.counts };
  log(`Datos listos en ${(ms(t) / 1000).toFixed(1)} s`);

  const counted = JSON.parse(wrangler(['--command', `SELECT (SELECT COUNT(*) FROM work_orders WHERE laboratory_id='${ids.lab}') AS orders, (SELECT COUNT(*) FROM assets WHERE laboratory_id='${ids.lab}') AS assets`, '--json']));
  const row = counted[0].results[0];
  check('los datos sembrados están en la base', row.orders === seed.counts.orders && row.assets === seed.counts.assets, `${row.orders} órdenes, ${row.assets} equipos`);

  // ---------- Pantallas, una por una ----------
  const endpoints = [
    ['Mi trabajo (órdenes abiertas)', `${WS}?view=work`, j => j.items.length],
    ['Mi trabajo filtrado por estado', `${WS}?view=work&status=assigned`, j => j.items.length],
    ['Mi trabajo con búsqueda', `${WS}?view=work&q=Mantenimiento`, j => j.items.length],
    ['Historial, página 1', `${WS}?view=history`, j => j.items.length],
    ['Historial, página 150 (offset profundo)', `${WS}?view=history&page=150`, j => j.items.length],
    ['Historial con búsqueda por código', `${WS}?view=history&q=OT-0042`, j => j.items.length],
    ['Equipos, página 1', `${WS}?view=assets`, j => j.items.length],
    ['Equipos con búsqueda', `${WS}?view=assets&q=Autoclave`, j => j.items.length],
    ['Ficha de un equipo (planes y actividad)', `${WS}?view=assets&asset=${seed.assetId}`, j => j.detail?.plans.length ?? 0],
    ['Planificación, página 1', `${WS}?view=plans`, j => j.items.length],
    ['Planificación con búsqueda', `${WS}?view=plans&q=Mantenimiento preventivo 4`, j => j.items.length],
    ['Una orden', `${WS}?order=${seed.orderId}`, j => (j.order ? 1 : 0)],
    ['Historial de versiones de un plan', `${WS}?planVersions=${seed.planId}`, j => j.versions.length],
    ['Evidencias y actividad de una orden', `/api/product/evidence?order=${seed.orderId}`, j => j.events.length],
  ];
  const timeOnce = async (url, count) => { const s = performance.now(); const r = await call(url); const body = await r.json(); return { ms: performance.now() - s, status: r.status, rows: count(body) }; };
  for (const [name, url, count] of endpoints) {
    await timeOnce(url, count); // calentamiento
    const samples = []; let status = 200, rows = 0;
    for (let i = 0; i < 15; i++) { const r = await timeOnce(url, count); samples.push(r.ms); status = r.status; rows = r.rows; }
    samples.sort((a, b) => a - b);
    const entry = { name, status, rows, p50: Math.round(percentile(samples, 50)), p95: Math.round(percentile(samples, 95)), max: Math.round(samples.at(-1)) };
    report.endpoints.push(entry);
    log(`${name.padEnd(44)} p50 ${String(entry.p50).padStart(5)} ms   p95 ${String(entry.p95).padStart(5)} ms   máx ${String(entry.max).padStart(5)} ms   (${rows} filas)`);
  }
  const slowest = report.endpoints.reduce((m, e) => (e.p95 > m.p95 ? e : m));
  check('todas las pantallas responden 200', report.endpoints.every(e => e.status === 200));
  check('ninguna pantalla pasa de 1,5 s en el percentil 95', slowest.p95 < 1500, `la más lenta: ${slowest.name}, ${slowest.p95} ms`);

  // ---------- Exportación grande ----------
  t = performance.now();
  const exp = await call(`${WS}?view=history&export=1`);
  const csv = await exp.text(); const exportMs = ms(t);
  const lines = csv.trim().split('\r\n').length - 1;
  report.export = { ms: exportMs, rows: lines, KB: Math.round(csv.length / 1024) };
  log(`Exportar historial a CSV: ${lines} filas, ${Math.round(csv.length / 1024)} KB en ${(exportMs / 1000).toFixed(1)} s`);
  check('la exportación trae todo el historial', exp.status === 200 && lines >= seed.counts.orders * 0.9, `${lines} filas`);
  check('la exportación tarda menos de 20 s', exportMs < 20000, `${(exportMs / 1000).toFixed(1)} s`);

  // ---------- Varios usuarios a la vez ----------
  const WORKERS = size.users, SECONDS = 20;
  const mix = endpoints.filter(([name]) => !name.includes('página 150'));
  const latencies = [], errors = [];
  const stop = Date.now() + SECONDS * 1000;
  t = performance.now();
  await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
    let i = w;
    while (Date.now() < stop) {
      const [name, url] = mix[i++ % mix.length];
      const s = performance.now();
      try { const r = await call(url); await r.text(); latencies.push(performance.now() - s); if (!r.ok) errors.push(String(name) + ": " + String(r.status)); }
      catch (e) { errors.push(String(name) + ": " + String(e?.message ?? e)); }
    }
  }));
  latencies.sort((a, b) => a - b);
  report.concurrent = { users: WORKERS, seconds: SECONDS, requests: latencies.length, errors: errors.length, rps: +(latencies.length / SECONDS).toFixed(1), p50: Math.round(percentile(latencies, 50)), p95: Math.round(percentile(latencies, 95)), max: Math.round(latencies.at(-1) ?? 0) };
  log(`${WORKERS} usuarios a la vez durante ${SECONDS} s: ${latencies.length} peticiones, ${report.concurrent.rps}/s, p50 ${report.concurrent.p50} ms, p95 ${report.concurrent.p95} ms, ${errors.length} errores`);
  check('cero errores con usuarios simultáneos', errors.length === 0, errors.slice(0, 3).join('; '));
  check('con usuarios simultáneos el percentil 95 queda bajo 4 s', report.concurrent.p95 < 4000, `${report.concurrent.p95} ms`);

  // ---------- Escritura bajo carga ----------
  t = performance.now();
  const plansList = await (await call(`${WS}?view=plans`)).json();
  const writeTimes = [];
  for (const p of plansList.items.slice(0, 10)) {
    const s = performance.now();
    const r = await call(WS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'create_order', planId: p.id }) });
    writeTimes.push(performance.now() - s); if (r.status !== 200 && r.status !== 409) errors.push(`create_order: ${r.status}`);
  }
  writeTimes.sort((a, b) => a - b);
  report.writes = { count: writeTimes.length, p50: Math.round(percentile(writeTimes, 50)), max: Math.round(writeTimes.at(-1)) };
  log(`Crear órdenes con la base llena: p50 ${report.writes.p50} ms, máx ${report.writes.max} ms`);
  check('crear órdenes sigue siendo ágil (máx < 1,5 s)', report.writes.max < 1500, `${report.writes.max} ms`);
} catch (e) {
  report.error = String(e); console.error('La prueba de carga falló:', e);
} finally {
  if (!flag('keep')) {
    try {
      wrangler(['--command', `DELETE FROM organizations WHERE id='${ids.org}'`]);
      wrangler(['--command', `DELETE FROM users WHERE email LIKE 'carga-%${stamp}@example.test'`]);
      log('Datos de la prueba borrados.');
    } catch (e) { console.error('No se pudieron borrar los datos de prueba (puedes ignorarlo, son ficticios):', String(e.message).slice(0, 200)); }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
report.ok = !report.error && report.checks.every(c => c.ok);
if (arg('report', '')) fs.writeFileSync(arg('report', ''), JSON.stringify(report, null, 2));
log(report.ok ? '\nRESULTADO: el sistema aguanta el volumen y la concurrencia probados.' : '\nRESULTADO: hay puntos por revisar (líneas marcadas con FALLA).');
process.exit(report.ok ? 0 : 1);
