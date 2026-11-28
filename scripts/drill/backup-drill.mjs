// Simulacro de respaldo y restauración de Mantis (base D1 + archivos R2), todo en local.
//
//   node scripts/drill/backup-drill.mjs [--report ruta.json] [--orders 800]
//
// Qué hace:
//   1. Crea una base y un almacenamiento de origen con datos sintéticos (aplicando las migraciones reales).
//   2. Respalda: vuelca la base a un archivo SQL y copia cada archivo de R2 con una lista de control (SHA-256).
//   3. Simula el desastre: abre una base y un almacenamiento NUEVOS y vacíos.
//   4. Restaura todo desde el respaldo.
//   5. Verifica: mismas filas y mismo contenido por tabla, integridad de SQLite, y que cada evidencia exista
//      en R2 con el mismo SHA-256 que guardó la base.
//   6. Comprueba que la verificación SÍ detecta un archivo dañado (si no, no serviría de nada).
//
// Es un ensayo del MÉTODO con un entorno simulado. El ensayo en la cuenta real de Cloudflare se hace con los
// mismos pasos (ver docs/product/RESPALDOS_Y_CARGA.md) cuando exista el hosting definitivo.
import fs from 'node:fs';
import path from 'node:path';
import { migrate, ms, openEnvironment, rng, sha256, tempDir, writeConfig } from './common.mjs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const ORDERS = Number(arg('orders', 400));
const reportPath = arg('report', '');
const work = tempDir('mantis-drill-');
const config = writeConfig(work);
const log = (...a) => console.log(...a);
const report = { orders: ORDERS, steps: {}, checks: [] };
const check = (name, ok, detail = '') => { report.checks.push({ name, ok: Boolean(ok), detail }); log(`${ok ? 'OK ' : 'FALLA'}  ${name}${detail ? ` — ${detail}` : ''}`); return ok; };

// ---------- 1. Datos de origen ----------
async function seed(db, bucket) {
  const rand = rng(20261127);
  const pick = list => list[Math.floor(rand() * list.length)];
  const now = '2026-11-27T12:00:00.000Z';
  const stmts = [];
  const add = (sql, ...values) => stmts.push(db.prepare(sql).bind(...values));
  const ids = { org: [], lab: [], user: [], asset: [], order: [] };
  for (let o = 0; o < 3; o++) {
    const org = `org-${o}`, lab = `lab-${o}`; ids.org.push(org); ids.lab.push(lab);
    add('INSERT INTO organizations (id,name,slug,status,created_at,updated_at) VALUES (?,?,?,?,?,?)', org, `Organización ${o}`, `org-${o}`, 'active', now, now);
    add('INSERT INTO laboratories (id,organization_id,code,name,location,timezone,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', lab, org, `L${o}`, `Laboratorio ${o}`, 'Sala', 'America/Bogota', 'active', now, now);
    for (let u = 0; u < 6; u++) {
      const id = `user-${o}-${u}`; ids.user.push({ id, org, lab });
      add('INSERT INTO users (id,email,full_name,status,created_at,updated_at) VALUES (?,?,?,?,?,?)', id, `${id}@example.test`, `Usuario ${o}-${u}`, 'active', now, now);
      add('INSERT INTO memberships (id,organization_id,user_id,laboratory_id,role,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', `m-${id}`, org, id, lab, u === 0 ? 'owner' : 'technician', now, now);
    }
  }
  for (let a = 0; a < 300; a++) {
    const o = a % 3, id = `asset-${a}`; ids.asset.push({ id, org: ids.org[o], lab: ids.lab[o] });
    add('INSERT INTO assets (id,laboratory_id,code,name,type,status,data_status,source,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', id, ids.lab[o], `EQ-${a}`, `Equipo ${a}`, pick(['Balanza', 'Centrífuga', 'pH-metro']), 'active', 'validated', 'Inventario', now, now);
    if (a % 2 === 0) add('INSERT INTO meters (id,asset_id,type,unit,current_value,last_reading_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', `meter-${a}`, id, 'hours', 'h', Math.round(rand() * 5000), now, now, now);
    if (a % 2 === 1) {
      add('INSERT INTO preventive_plans (id,asset_id,title,procedure,trigger_type,interval_days,next_due_at,source,data_status,active,current_version,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', `plan-${a}`, id, `Plan ${a}`, 'Procedimiento de prueba', 'calendar', 30, '2026-12-15', 'Manual', 'validated', 1, 1, now, now);
      add('INSERT INTO plan_versions (id,plan_id,version,title,procedure,checklist,trigger_type,interval_days,source,change_note,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', `pv-${a}`, `plan-${a}`, 1, `Plan ${a}`, 'Procedimiento de prueba', JSON.stringify([{ id: 's1', text: 'Paso', kind: 'check', unit: '', required: true }]), 'calendar', 30, 'Manual', 'Versión inicial', now);
    }
  }
  for (let n = 0; n < ORDERS; n++) {
    const asset = ids.asset[n % ids.asset.length], id = `order-${n}`; ids.order.push({ id, asset });
    const done = n % 10 !== 0;
    add('INSERT INTO work_orders (id,organization_id,laboratory_id,asset_id,code,type,status,priority,task,procedure,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', id, asset.org, asset.lab, asset.id, `OT-${n}`, 'preventive', done ? 'validated' : 'open', 'medium', `Tarea ${n}`, 'Procedimiento', now, now);
    if (done) add('INSERT INTO maintenance_executions (id,work_order_id,performed_at,technician_name,work_summary,source,validation_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', `exec-${n}`, id, '2026-11-10T12:00:00-05:00', 'Técnico', 'Trabajo realizado', 'Archivos adjuntos', 'validated', now, now);
    for (let e = 0; e < 4; e++) add('INSERT INTO audit_events (id,organization_id,actor_user_id,entity_type,entity_id,action,occurred_at,payload) VALUES (?,?,?,?,?,?,?,?)', `ev-${n}-${e}`, asset.org, null, 'work_order', id, pick(['order.start', 'order.complete', 'order.validate', 'evidence.added']), now, JSON.stringify({ n, e }));
  }
  for (let i = 0; i < stmts.length; i += 80) await db.batch(stmts.slice(i, i + 80));

  // Archivos reales en R2 con su SHA-256 guardado en la base, como hace la app.
  const evidenceCount = 60;
  for (let k = 0; k < evidenceCount; k++) {
    const order = ids.order[k * 7 % ids.order.length];
    const bytes = new Uint8Array(20_000 + Math.floor(rand() * 180_000));
    for (let b = 0; b < bytes.length; b += 4) { const v = Math.floor(rand() * 4294967296); bytes[b] = v; bytes[b + 1] = v >>> 8; bytes[b + 2] = v >>> 16; bytes[b + 3] = v >>> 24; }
    const key = `${order.asset.org}/evidence-${k}`;
    await bucket.put(key, bytes, { httpMetadata: { contentType: 'image/png' } });
    await db.prepare('INSERT INTO evidence (id,organization_id,work_order_id,asset_id,object_key,file_name,media_type,size_bytes,checksum,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(`evid-${k}`, order.asset.org, order.id, order.asset.id, key, `foto-${k}.png`, 'image/png', bytes.length, sha256(bytes), now).run();
  }
  return { assets: ids.asset.length, orders: ORDERS, evidence: evidenceCount };
}

// ---------- 2. Respaldo ----------
const lit = v => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  if (Array.isArray(v)) return `X'${Buffer.from(v).toString('hex')}'`;
  return `'${String(v).replaceAll("'", "''")}'`;
};
const quoteId = name => `"${name.replaceAll('"', '""')}"`;
const BREAK = '\n--> statement-breakpoint\n';

async function dumpDatabase(db) {
  const objects = (await db.prepare("SELECT type,name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY rowid").all()).results;
  const tables = objects.filter(o => o.type === 'table');
  const deps = new Map();
  for (const t of tables) deps.set(t.name, (await db.prepare(`SELECT DISTINCT "table" AS ref FROM pragma_foreign_key_list(?)`).bind(t.name).all()).results.map(r => r.ref).filter(r => r !== t.name));
  const ordered = []; const seen = new Set();
  const visit = name => { if (seen.has(name) || !deps.has(name)) return; seen.add(name); deps.get(name).forEach(visit); ordered.push(name); };
  tables.forEach(t => visit(t.name));
  const out = tables.map(t => t.sql);
  const counts = {};
  for (const name of ordered) {
    let offset = 0; counts[name] = 0;
    for (;;) {
      const page = (await db.prepare(`SELECT * FROM ${quoteId(name)} ORDER BY rowid LIMIT 1000 OFFSET ?`).bind(offset).all()).results;
      if (!page.length) break;
      for (const row of page) {
        const cols = Object.keys(row);
        out.push(`INSERT INTO ${quoteId(name)} (${cols.map(quoteId).join(',')}) VALUES (${cols.map(c => lit(row[c])).join(',')})`);
      }
      counts[name] += page.length; offset += page.length;
    }
  }
  out.push(...objects.filter(o => o.type !== 'table').map(o => o.sql));
  return { sql: out.join(BREAK), counts };
}

async function backupBucket(bucket, dir) {
  const manifest = []; let cursor;
  do {
    const page = await bucket.list({ cursor, limit: 500 });
    for (const o of page.objects) {
      const obj = await bucket.get(o.key); const bytes = Buffer.from(await obj.arrayBuffer());
      const file = path.join(dir, ...o.key.split('/')); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes);
      manifest.push({ key: o.key, size: bytes.length, sha256: sha256(bytes), contentType: obj.httpMetadata?.contentType ?? 'application/octet-stream' });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  fs.writeFileSync(path.join(dir, '_manifest.json'), JSON.stringify(manifest, null, 1));
  return manifest;
}

// ---------- 3-4. Restauración ----------
async function restoreDatabase(db, sql) {
  const statements = sql.split(BREAK).filter(Boolean);
  const tableStatements = statements.filter(s => /^CREATE TABLE/i.test(s));
  const rest = statements.filter(s => !/^CREATE TABLE/i.test(s));
  const inserts = rest.filter(s => /^INSERT/i.test(s)), others = rest.filter(s => !/^INSERT/i.test(s));
  for (const s of tableStatements) await db.prepare(s).run();
  for (let i = 0; i < inserts.length; i += 100) await db.batch(inserts.slice(i, i + 100).map(s => db.prepare(s)));
  for (const s of others) await db.prepare(s).run();
  return statements.length;
}

async function restoreBucket(bucket, dir, manifest) {
  for (const m of manifest) {
    const bytes = fs.readFileSync(path.join(dir, ...m.key.split('/')));
    if (sha256(bytes) !== m.sha256) throw new Error(`El respaldo de ${m.key} no coincide con su lista de control.`);
    await bucket.put(m.key, bytes, { httpMetadata: { contentType: m.contentType } });
  }
}

// ---------- 5. Verificación ----------
async function fingerprint(db) {
  const tables = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all()).results.map(t => t.name);
  const out = {};
  for (const name of tables) {
    const rows = (await db.prepare(`SELECT * FROM ${quoteId(name)}`).all()).results;
    out[name] = { rows: rows.length, digest: sha256(rows.map(r => sha256(JSON.stringify(r))).sort().join('')) };
  }
  return out;
}
async function verifyBucket(db, bucket) {
  const rows = (await db.prepare('SELECT object_key,checksum FROM evidence WHERE object_key IS NOT NULL').all()).results;
  let missing = 0, mismatched = 0;
  for (const r of rows) {
    const obj = await bucket.get(r.object_key);
    if (!obj) { missing++; continue; }
    if (sha256(Buffer.from(await obj.arrayBuffer())) !== r.checksum) mismatched++;
  }
  return { evidence: rows.length, missing, mismatched };
}

// ---------- Ejecución ----------
let source, target, ok = true;
try {
  let t = performance.now();
  source = await openEnvironment(config, path.join(work, 'origen'));
  const migrations = await migrate(source.db);
  const seeded = await seed(source.db, source.bucket);
  report.steps.crearOrigen = { ms: ms(t), migrations, ...seeded };
  log(`Origen listo: ${migrations} migraciones, ${seeded.assets} equipos, ${seeded.orders} órdenes, ${seeded.evidence} archivos (${ms(t)} ms)`);

  t = performance.now();
  const dump = await dumpDatabase(source.db);
  const backupDir = path.join(work, 'respaldo'); fs.mkdirSync(path.join(backupDir, 'r2'), { recursive: true });
  fs.writeFileSync(path.join(backupDir, 'base.sql'), dump.sql);
  const manifest = await backupBucket(source.bucket, path.join(backupDir, 'r2'));
  const dbBytes = Buffer.byteLength(dump.sql), fileBytes = manifest.reduce((n, m) => n + m.size, 0);
  report.steps.respaldo = { ms: ms(t), baseSqlKB: Math.round(dbBytes / 1024), archivos: manifest.length, archivosKB: Math.round(fileBytes / 1024) };
  log(`Respaldo: base ${Math.round(dbBytes / 1024)} KB, ${manifest.length} archivos ${Math.round(fileBytes / 1024)} KB (${ms(t)} ms)`);
  const before = await fingerprint(source.db);
  const beforeFiles = await verifyBucket(source.db, source.bucket);
  await source.close(); source = null;

  log('--- Desastre simulado: entorno nuevo y vacío ---');
  target = await openEnvironment(config, path.join(work, 'restaurado'));
  const empty = (await target.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").first()).n;
  check('el entorno nuevo empieza vacío', empty === 0 && (await target.bucket.list()).objects.length === 0);

  t = performance.now();
  const statements = await restoreDatabase(target.db, fs.readFileSync(path.join(backupDir, 'base.sql'), 'utf8'));
  await restoreBucket(target.bucket, path.join(backupDir, 'r2'), JSON.parse(fs.readFileSync(path.join(backupDir, 'r2', '_manifest.json'), 'utf8')));
  report.steps.restauracion = { ms: ms(t), sentencias: statements };
  log(`Restauración: ${statements} sentencias y ${manifest.length} archivos (${ms(t)} ms)`);

  const after = await fingerprint(target.db);
  const tableNames = Object.keys(before);
  check('las mismas tablas existen después de restaurar', JSON.stringify(Object.keys(after)) === JSON.stringify(tableNames), `${tableNames.length} tablas`);
  const diffs = tableNames.filter(n => !after[n] || after[n].rows !== before[n].rows || after[n].digest !== before[n].digest);
  check('cada tabla tiene las mismas filas y el mismo contenido', diffs.length === 0, diffs.length ? `distintas: ${diffs.join(', ')}` : `${tableNames.reduce((n, k) => n + before[k].rows, 0)} filas`);
  check('los conteos del volcado coinciden con la base de origen', Object.entries(dump.counts).every(([k, n]) => before[k]?.rows === n));
  // D1 no permite PRAGMA integrity_check; se comprueban a mano las relaciones principales.
  const links = {
    'órdenes → equipos': 'SELECT COUNT(*) AS n FROM work_orders o LEFT JOIN assets a ON a.id=o.asset_id WHERE a.id IS NULL',
    'ejecuciones → órdenes': 'SELECT COUNT(*) AS n FROM maintenance_executions e LEFT JOIN work_orders o ON o.id=e.work_order_id WHERE o.id IS NULL',
    'evidencias → órdenes': 'SELECT COUNT(*) AS n FROM evidence e LEFT JOIN work_orders o ON o.id=e.work_order_id WHERE e.work_order_id IS NOT NULL AND o.id IS NULL',
    'versiones → planes': 'SELECT COUNT(*) AS n FROM plan_versions v LEFT JOIN preventive_plans p ON p.id=v.plan_id WHERE p.id IS NULL',
    'planes → equipos': 'SELECT COUNT(*) AS n FROM preventive_plans p LEFT JOIN assets a ON a.id=p.asset_id WHERE a.id IS NULL',
    'membresías → usuarios': 'SELECT COUNT(*) AS n FROM memberships m LEFT JOIN users u ON u.id=m.user_id WHERE u.id IS NULL',
  };
  const broken = [];
  for (const [name, sql] of Object.entries(links)) if ((await target.db.prepare(sql).first()).n !== 0) broken.push(name);
  check('sin referencias rotas entre tablas', broken.length === 0, broken.length ? broken.join(', ') : `${Object.keys(links).length} relaciones revisadas`);
  const files = await verifyBucket(target.db, target.bucket);
  check('cada evidencia existe en R2 con el SHA-256 guardado en la base', files.missing === 0 && files.mismatched === 0 && files.evidence === beforeFiles.evidence, `${files.evidence} evidencias, ${files.missing} faltan, ${files.mismatched} alteradas`);
  const q = await target.db.prepare("SELECT COUNT(*) AS n FROM work_orders o JOIN assets a ON a.id=o.asset_id JOIN laboratories l ON l.id=a.laboratory_id WHERE o.status='validated'").first();
  check('una consulta real de la app funciona sobre la restauración', q.n > 0, `${q.n} órdenes validadas`);

  // La verificación debe detectar daños; si no, un "OK" no vale nada.
  const first = (await target.db.prepare('SELECT object_key FROM evidence WHERE object_key IS NOT NULL LIMIT 1').first()).object_key;
  await target.bucket.put(first, new Uint8Array([0, 1, 2, 3]));
  const damaged = await verifyBucket(target.db, target.bucket);
  check('la verificación detecta un archivo dañado', damaged.mismatched === 1);
  await target.bucket.delete(first);
  const lost = await verifyBucket(target.db, target.bucket);
  check('la verificación detecta un archivo perdido', lost.missing === 1);
  await target.db.prepare("DELETE FROM work_orders WHERE id='order-1'").run().catch(() => {});
  const afterDelete = await fingerprint(target.db);
  check('la verificación detecta una fila borrada', afterDelete.work_orders.rows !== before.work_orders.rows || afterDelete.audit_events.rows !== before.audit_events.rows);

  ok = report.checks.every(c => c.ok);
} catch (e) {
  ok = false; console.error('El simulacro falló:', e); report.error = String(e);
} finally {
  await source?.close(); await target?.close();
  fs.rmSync(work, { recursive: true, force: true });
}
report.ok = ok;
if (reportPath) fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
log(ok ? '\nRESULTADO: el respaldo se restauró completo y verificado.' : '\nRESULTADO: FALLÓ, revisa las líneas marcadas.');
process.exit(ok ? 0 : 1);
