// Prueba de actualización de base de datos: arma una base con la forma ANTIGUA (migraciones 0000–0003, como la web
// pública de noviembre), le carga datos reales de esa época, aplica las migraciones nuevas (0004 en adelante) y
// comprueba que no se pierde ni cambia nada y que los datos viejos quedan bien convertidos.
//
//   node scripts/drill/migration-upgrade.mjs
import fs from 'node:fs';
import path from 'node:path';
import { openEnvironment, root, sha256, tempDir, writeConfig } from './common.mjs';

const BASELINE = 4; // cuántas migraciones tenía la base publicada: 0000 a 0003
const dir = path.join(root, 'drizzle');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const checks = [];
const check = (name, ok, detail = '') => { checks.push(ok); console.log(`${ok ? 'OK ' : 'FALLA'}  ${name}${detail ? ` — ${detail}` : ''}`); };

async function apply(db, list) {
  for (const file of list) {
    for (const statement of fs.readFileSync(path.join(dir, file), 'utf8').split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)) {
      await db.prepare(statement).run();
    }
  }
}
const q = id => `"${id}"`;
async function tables(db) {
  return (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all()).results.map(t => t.name);
}
// Huella del contenido de una tabla usando solo las columnas que tenía antes de actualizar.
async function digest(db, table, columns) {
  const rows = (await db.prepare(`SELECT ${columns.map(q).join(',')} FROM ${q(table)}`).all()).results;
  return { rows: rows.length, hash: sha256(rows.map(r => JSON.stringify(columns.map(c => r[c]))).sort().join('|')) };
}

const work = tempDir('mantis-upgrade-');
const env = await openEnvironment(writeConfig(work), path.join(work, 'estado'));
const { db } = env;
let ok = false;
try {
  console.log(`Base antigua: migraciones ${files.slice(0, BASELINE).join(', ')}`);
  await apply(db, files.slice(0, BASELINE));

  // ---- Datos de esa época ----
  const t = '2026-11-05T15:00:00.000Z';
  const run = (sql, ...v) => db.prepare(sql).bind(...v).run();
  await run('INSERT INTO organizations (id,name,slug,status,created_at,updated_at) VALUES (?,?,?,?,?,?)', 'o1', 'Org Vieja', 'org-vieja', 'active', t, t);
  await run('INSERT INTO laboratories (id,organization_id,code,name,location,timezone,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', 'l1', 'o1', 'LAB', 'Lab Prueba (revisión MVP)', 'Sala', 'America/Bogota', 'active', t, t);
  await run('INSERT INTO users (id,external_identity_id,email,full_name,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', 'u1', 'mantis:acc1', 'revisor@example.test', 'Revisor', 'active', t, t);
  await run('INSERT INTO users (id,external_identity_id,email,full_name,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', 'u2', 'mantis:acc2', 'tecnico@example.test', 'Técnico', 'active', t, t);
  await run('INSERT INTO memberships (id,organization_id,user_id,laboratory_id,role,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', 'm1', 'o1', 'u1', 'l1', 'owner', t, t);
  await run('INSERT INTO memberships (id,organization_id,user_id,laboratory_id,role,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', 'm2', 'o1', 'u2', 'l1', 'technician', t, t);
  for (const [id, code] of [['a1', 'EQ-001'], ['a2', 'EQ-002']]) {
    await run('INSERT INTO assets (id,laboratory_id,code,name,type,status,data_status,source,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', id, 'l1', code, `Equipo ${code}`, 'Medición', 'active', 'validated', 'Inventario', t, t);
  }
  await run('INSERT INTO meters (id,asset_id,type,unit,current_value,last_reading_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', 'mt1', 'a2', 'hours', 'h', 120, t, t, t);
  const plan = (id, asset, title, active, trig) => run('INSERT INTO preventive_plans (id,asset_id,title,procedure,trigger_type,interval_days,interval_usage,source,data_status,active,next_due_at,schedule_basis,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', id, asset, title, `Procedimiento de ${title}`, trig, trig === 'usage' ? null : 30, trig === 'calendar' ? null : 50, 'Manual rev. A', 'validated', active, '2026-12-01', 'completion', t, t);
  await plan('p1', 'a1', 'Inspección de balanza', 1, 'calendar');
  await plan('p2', 'a2', 'Revisión por horas', 1, 'whichever_first');
  await plan('p3', 'a1', 'Plan retirado', 0, 'calendar');
  const order = (id, plan, code, status, task) => run('INSERT INTO work_orders (id,organization_id,laboratory_id,asset_id,preventive_plan_id,code,type,status,priority,task,procedure,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', id, 'o1', 'l1', plan ? (plan === 'p2' ? 'a2' : 'a1') : 'a1', plan, code, plan ? 'preventive' : 'incident', status, 'medium', task, plan ? `Procedimiento de ${task}` : '', t, t);
  await order('w1', 'p1', 'OT-1', 'validated', 'Inspección de balanza');
  await order('w2', 'p2', 'OT-2', 'in_progress', 'Revisión por horas');
  await order('w3', null, 'OT-3', 'open', 'Pantalla rota');
  await order('w4', null, 'OT-4', 'cancelled', 'Falsa alarma');
  await run('INSERT INTO maintenance_executions (id,work_order_id,performed_at,technician_name,work_summary,source,validation_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', 'e1', 'w1', '2026-10-30T12:00:00-05:00', 'Técnico', 'Hecho y verificado.', 'Archivos adjuntos', 'validated', t, t);
  await run('INSERT INTO evidence (id,organization_id,work_order_id,asset_id,object_key,file_name,media_type,size_bytes,checksum,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', 'ev1', 'o1', 'w1', 'a1', 'o1/ev1', 'foto.png', 'image/png', 70, 'abc', t);
  await run('INSERT INTO audit_events (id,organization_id,actor_user_id,entity_type,entity_id,action,occurred_at,payload) VALUES (?,?,?,?,?,?,?,?)', 'au1', 'o1', 'u1', 'work_order', 'w1', 'order.validate', t, '{"from":"completed","to":"validated"}');
  await run('INSERT INTO auth_accounts (id,email,full_name,password_hash,password_salt,password_iterations,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', 'acc1', 'revisor@example.test', 'Revisor', 'h', 's', 100000, 'active', t, t);

  // ---- Huella de lo que había, solo con las columnas antiguas ----
  const before = {};
  for (const name of await tables(db)) {
    const cols = (await db.prepare(`SELECT name FROM pragma_table_info(?)`).bind(name).all()).results.map(c => c.name);
    before[name] = { cols, ...await digest(db, name, cols) };
  }
  console.log(`Datos antiguos cargados en ${Object.keys(before).length} tablas (${Object.values(before).reduce((n, b) => n + b.rows, 0)} filas)`);

  // ---- Actualización ----
  const pending = files.slice(BASELINE);
  console.log(`Aplicando: ${pending.join(', ')}`);
  await apply(db, pending);

  // ---- Verificación ----
  const changed = [];
  for (const [name, b] of Object.entries(before)) {
    const after = await digest(db, name, b.cols);
    if (after.rows !== b.rows || after.hash !== b.hash) changed.push(name);
  }
  check('ninguna fila ni columna anterior cambió ni se perdió', changed.length === 0, changed.length ? `cambiaron: ${changed.join(', ')}` : `${Object.keys(before).length} tablas idénticas`);

  const one = async sql => (await db.prepare(sql).first());
  const plans = (await one('SELECT COUNT(*) AS n FROM preventive_plans')).n;
  const versions = (await one('SELECT COUNT(*) AS n FROM plan_versions')).n;
  check('cada plan existente (también el desactivado) pasó a ser «versión 1»', plans === 3 && versions === 3 && (await one('SELECT COUNT(*) AS n FROM preventive_plans WHERE current_version=1')).n === 3);
  const mismatch = (await one(`SELECT COUNT(*) AS n FROM plan_versions v JOIN preventive_plans p ON p.id=v.plan_id WHERE v.version=1 AND (v.title<>p.title OR v.procedure<>p.procedure OR v.trigger_type<>p.trigger_type OR COALESCE(v.interval_days,-1)<>COALESCE(p.interval_days,-1) OR COALESCE(v.interval_usage,-1)<>COALESCE(p.interval_usage,-1) OR v.source<>p.source)`)).n;
  check('la versión 1 conserva título, procedimiento, criterio, intervalos y fuente', mismatch === 0);
  check('las órdenes de un plan quedan ligadas a su versión 1', (await one("SELECT COUNT(*) AS n FROM work_orders WHERE preventive_plan_id IS NOT NULL AND plan_version=1")).n === 2);
  check('los hallazgos (sin plan) no inventan versión', (await one("SELECT COUNT(*) AS n FROM work_orders WHERE preventive_plan_id IS NULL AND plan_version IS NULL")).n === 2);
  check('las listas de verificación viejas quedan vacías y válidas', (await one("SELECT COUNT(*) AS n FROM work_orders WHERE checklist<>'[]'")).n === 0 && (await one("SELECT COUNT(*) AS n FROM plan_versions WHERE checklist<>'[]'")).n === 0 && (await one("SELECT COUNT(*) AS n FROM maintenance_executions WHERE checklist_results<>'[]'")).n === 0);
  check('todas las personas conservan los avisos por correo activados', (await one('SELECT COUNT(*) AS n FROM memberships WHERE notify_email=1')).n === 2);
  check('las tablas nuevas existen y empiezan vacías', (await one('SELECT (SELECT COUNT(*) FROM notifications)+(SELECT COUNT(*) FROM password_resets) AS n')).n === 0);

  // Las consultas principales de la aplicación funcionan sobre los datos viejos
  const planList = (await db.prepare("SELECT p.*,a.code AS asset_code,(SELECT v.checklist FROM plan_versions v WHERE v.plan_id=p.id AND v.version=p.current_version) AS checklist FROM preventive_plans p JOIN assets a ON a.id=p.asset_id WHERE a.laboratory_id=? AND p.active=1").bind('l1').all()).results;
  const orderList = (await db.prepare("SELECT o.*,e.checklist_results,e.technician_user_id AS executor_user_id FROM work_orders o LEFT JOIN maintenance_executions e ON e.work_order_id=o.id WHERE o.laboratory_id=?").bind('l1').all()).results;
  check('la lista de planes y la de órdenes que usa la aplicación responden', planList.length === 2 && planList.every(p => p.checklist === '[]') && orderList.length === 4);
  const sheet = await one("SELECT COUNT(*) AS n FROM work_orders o LEFT JOIN maintenance_executions e ON e.work_order_id=o.id LEFT JOIN users vu ON vu.id=e.validated_by_user_id WHERE o.asset_id='a1' AND o.status<>'cancelled'");
  check('la hoja de vida y los indicadores se pueden calcular sobre esos datos', sheet.n === 2);

  ok = checks.every(Boolean);
} catch (e) {
  console.error('La prueba de actualización falló:', e);
} finally {
  await env.close();
  fs.rmSync(work, { recursive: true, force: true });
}
console.log(ok ? '\nRESULTADO: la base antigua se actualiza sin perder ni alterar datos.' : '\nRESULTADO: FALLÓ; no publicar hasta resolverlo.');
process.exit(ok ? 0 : 1);
