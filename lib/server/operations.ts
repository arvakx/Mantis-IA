import 'server-only';
import { env } from 'cloudflare:workers';
import { getMantisUser } from '@/lib/auth/session';
import { hasValidOrigin } from '@/lib/auth/request';
import { sha256, createSessionToken } from '@/lib/auth/password';
import { findProductWorkspace } from '@/lib/server/product-access';
import { canTransitionWorkOrder, workOrderStatusLabel, type WorkOrderStatus } from '@/lib/work-order-lifecycle';
import { optionalNumber, validDay, dayInZone, planAssessment, nextFixedDate, parseAssetCsv, csvCell, type OperationalPlan } from '@/lib/product-domain';
import { calculatePreventiveSchedule } from '@/lib/preventive-maintenance';
import { computeIndicators, hasDeadline, isOnTime, isOverdueOrder, isPending, periodStart, PERIODS, FORMULAS } from '@/lib/indicators';
import { issueResetToken } from '@/lib/auth/recovery';
import { canIssueReset } from '@/lib/auth/reset-rules';
import { assignmentMessage, digestMessage, mailConfig, sendEmail, type DigestItem } from '@/lib/notifications';
import { sanitizeChecklist, parseChecklist, normalizeResults, checklistProblems, changedFields, ChecklistError, type ChecklistStep, type PlanSnapshot } from '@/lib/plan-versioning';
import { CRITICALITY_RULE, RELIABILITY_FORMULAS, ReliabilityError, criticalityClass, orderPriority, readFailure, readScores, reliability } from '@/lib/reliability';
import { buildCalendar, labelStatus, validMonth, monthRange } from '@/lib/calendar';
import { readReportFilters, projectSchedule, REPORT_INFO, type ReportFilters, type SchedulePlan } from '@/lib/reports';
import { CALIBRATION_FORMULA, CalibrationError, DECISION_RULE, PLAN_KINDS, calibrationStatus, decideResult, isCalibrationCurrent, isCalibrationKind, planKindLabel, sanitizePoints, statusLabel, type CalibrationResult, type CalibrationStatus, type PlanKind } from '@/lib/calibration';

// Filas de D1 sin tipo fijo: el esquema vive en la base de datos.
// oxlint-disable-next-line typescript/no-explicit-any
type Row = Record<string, any>;
class Problem extends Error { constructor(message: string, public status = 400) { super(message); } }
const db = () => { if (!env.DB) throw new Problem('Base de datos no disponible.', 503); return env.DB; };
const stmt = (sql: string, values: unknown[] = []) => db().prepare(sql).bind(...values);
const rows = async (sql: string, values: unknown[] = []) => (await stmt(sql, values).all<Row>()).results;
const first = (sql: string, values: unknown[] = []) => stmt(sql, values).first<Row>();
const now = () => new Date().toISOString();
function text(value: unknown, max = 160) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
function required(value: unknown, label: string, max = 160) { const s = text(value, max); if (!s) throw new Problem(`Completa ${label}.`); return s; }
function assert(ok: unknown, message: string, status = 400): asserts ok { if (!ok) throw new Problem(message, status); }
/** Casilla de formulario marcada («on») o booleano verdadero desde la API. */
const checked = (value: unknown) => value === true || value === 'on' || value === '1' || value === 'true';
const planKindOf = (value: unknown): PlanKind => ((PLAN_KINDS as readonly unknown[]).includes(value) ? value as PlanKind : 'maintenance');
function failure(e: unknown) {
  if (e instanceof Problem) return Response.json({ error: e.message }, { status: e.status });
  if (e instanceof Error && /UNIQUE constraint/.test(e.message)) return Response.json({ error: 'Ya existe un registro con ese código. Actualiza la lista.' }, { status: 409 });
  console.error('Mantis operation failed', e); return Response.json({ error: 'No fue posible guardar. Tus datos anteriores se conservan; vuelve a intentarlo.' }, { status: 500 });
}
function checklistOf(value: unknown): ChecklistStep[] {
  try { return sanitizeChecklist(value); } catch (e) { if (e instanceof ChecklistError) throw new Problem(e.message); throw e; }
}
async function identity() { const user = await getMantisUser(); assert(user, 'Inicia sesión.', 401); return user; }
async function scope() {
  const user = await identity(); const workspace = await findProductWorkspace(user);
  assert(workspace, 'Configura o únete a un laboratorio.', 409); return { user, workspace };
}
type Scope = Awaited<ReturnType<typeof scope>>['workspace'];
function manager(w: Scope) { assert(w.role === 'owner' || w.role === 'manager', 'Solo el responsable puede realizar esta acción.', 403); }
function writer(w: Scope) { assert(w.role !== 'viewer', 'Acceso de solo lectura.', 403); }
function audit(w: Scope, entity: string, id: string, action: string, payload: unknown, guard = '', values: unknown[] = []) {
  return stmt(`INSERT INTO audit_events (id,organization_id,actor_user_id,entity_type,entity_id,action,occurred_at,payload) SELECT ?,?,?,?,?,?,?,? ${guard}`, [crypto.randomUUID(), w.organizationId, w.userId, entity, id, action, now(), JSON.stringify(payload), ...values]);
}
async function assetIn(w: Scope, id: string) { const a = await first('SELECT * FROM assets WHERE id=? AND laboratory_id=?', [id, w.laboratoryId]); assert(a, 'Equipo no encontrado.', 404); return a; }
const assetSelect = `SELECT a.*,m.id AS meter_id,m.type AS meter_type,m.unit,m.current_value,m.last_reading_at FROM assets a LEFT JOIN meters m ON m.asset_id=a.id`;
const planSelect = `SELECT p.*,a.code AS asset_code,a.name AS asset_name,a.location,m.current_value,m.unit,m.last_reading_at,(SELECT v.checklist FROM plan_versions v WHERE v.plan_id=p.id AND v.version=p.current_version) AS checklist FROM preventive_plans p JOIN assets a ON a.id=p.asset_id LEFT JOIN meters m ON m.asset_id=a.id`;
const orderSelect = `SELECT o.*,a.code AS asset_code,a.name AS asset_name,a.location,a.availability,a.criticality,f.failure_mode AS fail_mode,f.cause AS fail_cause,f.description AS fail_description,f.down_start AS fail_start,f.down_end AS fail_end,f.downtime_hours AS fail_hours,f.affected_tests AS fail_affected,f.affected_detail AS fail_affected_detail,u.full_name AS assigned_name,m.current_value,m.unit,p.trigger_type,e.performed_at,e.work_summary,e.observations,e.parts_used,e.source AS execution_source,e.technician_name,e.meter_value AS execution_meter,e.validation_status,e.checklist_results,e.technician_user_id AS executor_user_id,p.kind AS plan_kind,c.provider AS cal_provider,c.provider_accreditation AS cal_accreditation,c.certificate_number AS cal_certificate,c.certificate_date AS cal_certificate_date,c.points AS cal_points,c.result AS cal_result,c.adjusted AS cal_adjusted,c.impact_assessment AS cal_impact FROM work_orders o JOIN assets a ON a.id=o.asset_id LEFT JOIN users u ON u.id=o.assigned_user_id LEFT JOIN meters m ON m.asset_id=a.id LEFT JOIN preventive_plans p ON p.id=o.preventive_plan_id LEFT JOIN maintenance_executions e ON e.work_order_id=o.id LEFT JOIN calibration_records c ON c.work_order_id=o.id LEFT JOIN failure_records f ON f.work_order_id=o.id`;

/** Fallas registradas (ejecución enviada o validada) con fecha de ejecución entre from y to. `extra` filtra equipos (alias a). */
function failureRows(laboratoryId: string, from: string, to: string, extra = '', extraValues: unknown[] = []) {
  return rows(`SELECT f.*,a.code AS asset_code,a.name AS asset_name,a.criticality,o.code AS order_code,o.type AS order_type,e.performed_at,e.validation_status,e.technician_name FROM failure_records f JOIN work_orders o ON o.id=f.work_order_id JOIN assets a ON a.id=f.asset_id JOIN maintenance_executions e ON e.work_order_id=f.work_order_id WHERE f.laboratory_id=? AND e.validation_status IN ('pending','validated') AND substr(e.performed_at,1,10)>=? AND substr(e.performed_at,1,10)<=? ${extra} ORDER BY e.performed_at DESC LIMIT 5000`, [laboratoryId, from, to, ...extraValues]);
}

/**
 * Estado metrológico por equipo. Con `assetIds` mira solo esos equipos (máximo 50; activos o no);
 * sin ellos, todos los equipos activos del laboratorio (para el indicador).
 */
async function calibrationInfo(laboratoryId: string, timezone: string, assetIds?: string[], includeInactive = false) {
  const today = dayInZone(new Date(), timezone);
  const ids = assetIds?.slice(0, 50);
  const filter = ids ? `AND a.id IN (${ids.map(() => '?').join(',') || "''"})` : includeInactive ? '' : "AND a.status='active'";
  const values = [laboratoryId, ...(ids ?? [])];
  const [assetRows, plans, results] = await Promise.all([
    rows(`SELECT a.id,a.requires_calibration FROM assets a WHERE a.laboratory_id=? ${filter}`, values),
    rows(`${planSelect} WHERE a.laboratory_id=? AND p.active=1 AND p.kind IN ('calibration','verification') ${filter}`, values),
    // Último resultado no devuelto (pendiente de validar o validado), del más antiguo al más reciente.
    rows(`SELECT c.asset_id,c.result FROM calibration_records c JOIN maintenance_executions e ON e.work_order_id=c.work_order_id JOIN assets a ON a.id=c.asset_id WHERE a.laboratory_id=? AND e.validation_status IN ('pending','validated') ${filter} ORDER BY COALESCE(c.certificate_date,substr(e.performed_at,1,10)),c.updated_at`, values),
  ]);
  const last = new Map<string, CalibrationResult>(); for (const r of results) last.set(r.asset_id, r.result);
  const info = new Map<string, { status: CalibrationStatus; label: string; nextDue: string | null; lastResult: CalibrationResult | null }>();
  for (const a of assetRows) {
    const own = plans.filter(p => p.asset_id === a.id);
    const status = calibrationStatus({ requires: Boolean(a.requires_calibration), planStates: own.map(p => planAssessment(p as OperationalPlan, today).state), lastResult: last.get(a.id) ?? null });
    const nextDue = own.map(p => p.next_due_at as string | null).filter((d): d is string => Boolean(d)).sort()[0] ?? null;
    info.set(a.id, { status, label: statusLabel[status], nextDue, lastResult: last.get(a.id) ?? null });
  }
  return info;
}

const PENDING_SQL = "('open','assigned','in_progress','blocked')";
/** Órdenes abiertas (no validadas ni canceladas) con la lectura actual de su equipo: base de tarjetas e indicadores. */
const openOrderRows = (laboratoryId: string) => rows("SELECT o.status,o.due_at,o.due_meter_value,o.created_at,o.assigned_user_id,m.current_value FROM work_orders o LEFT JOIN meters m ON m.asset_id=o.asset_id WHERE o.laboratory_id=? AND o.status NOT IN ('validated','cancelled')", [laboratoryId]);
const VERSION_INSERT = 'INSERT INTO plan_versions (id,plan_id,version,title,procedure,checklist,trigger_type,interval_usage,interval_days,schedule_basis,source,change_note,created_by_user_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)';

export async function GET(request: Request) {
  try {
    const user = await identity(); const w = await findProductWorkspace(user);
    if (!w) return Response.json({ user, workspace: null });
    const url = new URL(request.url), view = url.searchParams.get('view') ?? 'work';
    const versionsOf = text(url.searchParams.get('planVersions'), 80);
    if (versionsOf) {
      const versions = await rows('SELECT v.id,v.version,v.title,v.procedure,v.checklist,v.trigger_type,v.interval_usage,v.interval_days,v.schedule_basis,v.source,v.change_note,v.created_at,u.full_name AS author FROM plan_versions v JOIN preventive_plans p ON p.id=v.plan_id JOIN assets a ON a.id=p.asset_id LEFT JOIN users u ON u.id=v.created_by_user_id WHERE v.plan_id=? AND a.laboratory_id=? ORDER BY v.version DESC', [versionsOf, w.laboratoryId]);
      assert(versions.length, 'Plan no encontrado.', 404);
      return Response.json({ versions }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (url.searchParams.has('calendar')) return Response.json(await calendarData(w, url.searchParams), { headers: { 'Cache-Control': 'no-store' } });
    if (url.searchParams.has('labels')) return Response.json(await labelsData(w, url.searchParams, url.origin), { headers: { 'Cache-Control': 'no-store' } });
    if (url.searchParams.get('reportOptions') === '1') return Response.json(await reportOptions(w), { headers: { 'Cache-Control': 'no-store' } });
    if (url.searchParams.has('report')) {
      const filters = readReportFilters(url.searchParams, dayInZone(new Date(), w.timezone));
      assert(filters, 'Tipo de reporte no válido.', 400);
      const data = await buildReport(w, filters);
      // Cada reporte generado queda registrado: quién, cuándo y con qué filtros.
      await audit(w, 'laboratory', w.laboratoryId, 'report.generated', { type: filters.type, title: REPORT_INFO[filters.type].title, filters }).run();
      return Response.json({ type: filters.type, title: REPORT_INFO[filters.type].title, filters, data, laboratory: w.laboratoryName, organization: w.organizationName, generatedBy: user.fullName, generatedAt: now(), timezone: w.timezone, formulas: { ...FORMULAS, calibration: CALIBRATION_FORMULA, ...RELIABILITY_FORMULAS }, criticalityRule: CRITICALITY_RULE, decisionRule: DECISION_RULE }, { headers: { 'Cache-Control': 'no-store' } });
    }
    assert(['work', 'assets', 'plans', 'history'].includes(view), 'Vista no válida.', 400);
    const oneOrder = text(url.searchParams.get('order'), 80);
    if (oneOrder) {
      const order = await first(`${orderSelect} WHERE o.id=? AND o.laboratory_id=?`, [oneOrder, w.laboratoryId]);
      assert(order, 'Orden no encontrada.', 404);
      return Response.json({ order }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const sheetOf = text(url.searchParams.get('lifesheet'), 80);
    if (sheetOf) {
      // Hoja de vida del equipo: todo lo registrado, listo para imprimir o para una auditoría.
      const equipment = await first(`${assetSelect} WHERE a.id=? AND a.laboratory_id=?`, [sheetOf, w.laboratoryId]);
      assert(equipment, 'Equipo no encontrado.', 404);
      const [plans, orders, evidence, events, readings, calibrations, calibration, failures] = await Promise.all([
        rows('SELECT p.id,p.title,p.kind,p.trigger_type,p.interval_days,p.interval_usage,p.schedule_basis,p.next_due_at,p.next_due_usage,p.last_completed_at,p.last_completed_usage,p.current_version,p.active,p.source FROM preventive_plans p WHERE p.asset_id=? ORDER BY p.active DESC,p.title', [sheetOf]),
        rows("SELECT o.id,o.code,o.type,(SELECT kind FROM preventive_plans WHERE id=o.preventive_plan_id) AS plan_kind,o.task,o.status,o.created_at,o.due_at,o.plan_version,o.checklist,o.block_reason,e.performed_at,e.technician_name,e.work_summary,e.parts_used,e.observations,e.meter_value,e.validation_status,e.validated_at,e.checklist_results,vu.full_name AS validated_by FROM work_orders o LEFT JOIN maintenance_executions e ON e.work_order_id=o.id LEFT JOIN users vu ON vu.id=e.validated_by_user_id WHERE o.asset_id=? AND o.laboratory_id=? AND o.status<>'cancelled' ORDER BY COALESCE(e.performed_at,o.created_at) DESC LIMIT 300", [sheetOf, w.laboratoryId]),
        rows('SELECT work_order_id,file_name,size_bytes,checksum FROM evidence WHERE asset_id=? ORDER BY created_at LIMIT 1500', [sheetOf]),
        rows('SELECT action,occurred_at,payload FROM audit_events WHERE organization_id=? AND entity_id=? ORDER BY occurred_at DESC LIMIT 60', [w.organizationId, sheetOf]),
        rows('SELECT r.value,r.recorded_at,r.note FROM meter_readings r JOIN meters m ON m.id=r.meter_id WHERE m.asset_id=? ORDER BY r.recorded_at DESC LIMIT 20', [sheetOf]),
        rows("SELECT c.*,o.code AS order_code,e.performed_at,e.technician_name,e.validation_status,vu.full_name AS validated_by,e.validated_at FROM calibration_records c JOIN work_orders o ON o.id=c.work_order_id JOIN maintenance_executions e ON e.work_order_id=c.work_order_id LEFT JOIN users vu ON vu.id=e.validated_by_user_id WHERE c.asset_id=? AND c.laboratory_id=? AND e.validation_status<>'rejected' ORDER BY COALESCE(c.certificate_date,substr(e.performed_at,1,10)) DESC LIMIT 100", [sheetOf, w.laboratoryId]),
        calibrationInfo(w.laboratoryId, w.timezone, [sheetOf]).then(m => m.get(sheetOf) ?? null),
        failureRows(w.laboratoryId, '2000-01-01', '9999-12-31', 'AND f.asset_id=?', [sheetOf]),
      ]);
      return Response.json({ equipment, plans, orders, evidence, events, readings, calibrations, calibration, failures, criticalityRule: CRITICALITY_RULE, decisionRule: DECISION_RULE, laboratory: w.laboratoryName, organization: w.organizationName, generatedBy: user.fullName, generatedAt: now() }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const today = dayInZone(new Date(), w.timezone);
    if (url.searchParams.get('indicators') === '1') {
      const asked = Number(url.searchParams.get('days'));
      const days = (PERIODS as readonly number[]).includes(asked) ? asked : 30;
      const from = periodStart(today, days);
      const [open, validated, created, closed, plans] = await Promise.all([
        openOrderRows(w.laboratoryId),
        rows("SELECT o.due_at,o.due_meter_value,e.performed_at,e.meter_value FROM work_orders o JOIN maintenance_executions e ON e.work_order_id=o.id WHERE o.laboratory_id=? AND o.status='validated' AND substr(e.performed_at,1,10)>=? AND substr(e.performed_at,1,10)<=?", [w.laboratoryId, from, today]),
        first("SELECT COUNT(*) AS n FROM work_orders WHERE laboratory_id=? AND status<>'cancelled' AND substr(created_at,1,10)>=?", [w.laboratoryId, from]),
        first("SELECT COUNT(*) AS n FROM work_orders o JOIN maintenance_executions e ON e.work_order_id=o.id WHERE o.laboratory_id=? AND o.status='validated' AND substr(e.validated_at,1,10)>=?", [w.laboratoryId, from]),
        rows(`${planSelect} WHERE a.laboratory_id=? AND p.active=1 AND a.status='active' AND NOT EXISTS (SELECT 1 FROM work_orders wo WHERE wo.preventive_plan_id=p.id AND wo.status NOT IN ('validated','cancelled')) LIMIT 5000`, [w.laboratoryId]),
      ]);
      const plansWithoutOrder = plans.filter(p => planAssessment(p as OperationalPlan, today).state === 'overdue').length;
      const indicators = computeIndicators({ open: open as never, validated: validated as never, plansWithoutOrder, created: Number(created?.n ?? 0), closed: Number(closed?.n ?? 0), today, days });
      // Calibración al día: se mide hoy, no depende del período elegido.
      const metro = [...(await calibrationInfo(w.laboratoryId, w.timezone)).values()].filter(c => c.status !== 'none');
      const count = (s: CalibrationStatus) => metro.filter(c => c.status === s).length;
      const upToDate = metro.filter(c => isCalibrationCurrent(c.status)).length;
      const calibration = { total: metro.length, current: upToDate, percent: metro.length ? Math.round((upToDate / metro.length) * 1000) / 10 : null, overdue: count('overdue'), nonConforming: count('non_conforming'), noPlan: count('no_plan'), unknown: count('unknown'), dueSoon: count('due_soon') };
      const activeAssets = Number((await first("SELECT COUNT(*) AS n FROM assets WHERE laboratory_id=? AND status='active'", [w.laboratoryId]))?.n ?? 0);
      const reliabilityData = reliability(await failureRows(w.laboratoryId, from, today) as never, days, activeAssets);
      return Response.json({ indicators, calibration, reliability: reliabilityData, formulas: { ...FORMULAS, calibration: CALIBRATION_FORMULA, ...RELIABILITY_FORMULAS } }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (url.searchParams.get('notifications') === '1') {
      manager(w);
      const counts = await first("SELECT COALESCE(SUM(status='pending'),0) AS pending, COALESCE(SUM(status='sent'),0) AS sent, COALESCE(SUM(status='failed'),0) AS failed FROM notifications WHERE laboratory_id=?", [w.laboratoryId]);
      const recent = await rows('SELECT id,kind,to_email,subject,status,attempts,last_error,created_at,sent_at FROM notifications WHERE laboratory_id=? ORDER BY created_at DESC LIMIT 15', [w.laboratoryId]);
      return Response.json({ configured: Boolean(mailConfig(mailEnv())), provider: mailConfig(mailEnv())?.provider ?? null, counts, recent }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const q = text(url.searchParams.get('q'), 100), assetId = text(url.searchParams.get('asset'), 80);
    const page = Math.max(1, Math.min(100000, Math.floor(Number(url.searchParams.get('page')) || 1))), size = 25;
    const search = `%${q.replace(/[!%_]/g, '!$&')}%`;
    const members = await rows('SELECT u.id,u.full_name,u.email,m.role FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.laboratory_id=? AND u.status=? ORDER BY u.full_name', [w.laboratoryId, 'active']);
    // Un técnico ve sus propios números (coinciden con «Solo mis órdenes»); los demás roles ven los del laboratorio.
    const ownScope = w.role === 'technician';
    const openRows = (await openOrderRows(w.laboratoryId)).filter(o => !ownScope || o.assigned_user_id === w.userId);
    const stats = { scope: ownScope ? 'mine' : 'laboratory', total: openRows.length, pending: openRows.filter(o => isPending(o.status)).length, overdue: openRows.filter(o => isOverdueOrder(o as never, today)).length, blocked: openRows.filter(o => o.status === 'blocked').length, review: openRows.filter(o => o.status === 'completed').length };
    let items: Row[] = [], total = 0;
    if (view === 'assets') {
      const inactive = url.searchParams.get('inactive') === '1';
      const where = `a.laboratory_id=? AND a.status=? AND (a.code LIKE ? ESCAPE '!' OR a.name LIKE ? ESCAPE '!' OR a.location LIKE ? ESCAPE '!' OR a.serial_number LIKE ? ESCAPE '!') ${assetId ? 'AND a.id=?' : ''}`;
      const values = [w.laboratoryId, inactive ? 'inactive' : 'active', search, search, search, search, ...(assetId ? [assetId] : [])];
      items = await rows(`${assetSelect} WHERE ${where} ORDER BY a.code LIMIT ? OFFSET ?`, [...values, size, (page - 1) * size]);
      const metro = await calibrationInfo(w.laboratoryId, w.timezone, items.map(i => i.id as string));
      items = items.map(i => ({ ...i, calibration: metro.get(i.id) ?? null }));
      total = Number((await first(`SELECT COUNT(*) AS n FROM assets a WHERE ${where}`, values))?.n ?? 0);
    } else if (view === 'plans') {
      const plansInactive = url.searchParams.get('inactive') === '1';
      const where = `a.laboratory_id=? AND p.active=? AND a.status='active' AND (a.code LIKE ? ESCAPE '!' OR a.name LIKE ? ESCAPE '!' OR p.title LIKE ? ESCAPE '!') ${assetId ? 'AND a.id=?' : ''}`;
      const values = [w.laboratoryId, plansInactive ? 0 : 1, search, search, search, ...(assetId ? [assetId] : [])];
      items = await rows(`${planSelect} WHERE ${where} ORDER BY p.next_due_at IS NULL,p.next_due_at,a.code LIMIT ? OFFSET ?`, [...values, size, (page - 1) * size]);
      items = items.map(p => ({ ...p, assessment: planAssessment(p as OperationalPlan, dayInZone(new Date(), w.timezone)) }));
      total = Number((await first(`SELECT COUNT(*) AS n FROM preventive_plans p JOIN assets a ON a.id=p.asset_id WHERE ${where}`, values))?.n ?? 0);
    } else {
      const status = text(url.searchParams.get('status'));
      const overdue = url.searchParams.get('overdue') === '1';
      const mine = url.searchParams.get('mine') === '1';
      const where = `o.laboratory_id=? AND (a.code LIKE ? ESCAPE '!' OR a.name LIKE ? ESCAPE '!' OR o.task LIKE ? ESCAPE '!' OR o.code LIKE ? ESCAPE '!') ${view === 'history' ? "AND o.status IN ('validated','cancelled')" : "AND o.status NOT IN ('validated','cancelled')"} ${status === 'pending' ? `AND o.status IN ${PENDING_SQL}` : status ? 'AND o.status=?' : ''} ${overdue ? `AND o.status IN ${PENDING_SQL} AND (substr(o.due_at,1,10)<? OR (o.due_meter_value IS NOT NULL AND m.current_value>=o.due_meter_value))` : ''} ${mine ? 'AND o.assigned_user_id=?' : ''} ${assetId ? 'AND o.asset_id=?' : ''}`;
      const values = [w.laboratoryId, search, search, search, search, ...(status && status !== 'pending' ? [status] : []), ...(overdue ? [today] : []), ...(mine ? [w.userId] : []), ...(assetId ? [assetId] : [])];
      const order = `ORDER BY CASE o.status WHEN 'completed' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END, CASE o.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 ELSE 2 END,o.due_at IS NULL,o.due_at,o.created_at`;
      if (url.searchParams.get('export') === '1') {
        // Export iterates bounded pages instead of materializing the full history.
        const body = new ReadableStream({ async start(controller) {
          const enc = new TextEncoder(); controller.enqueue(enc.encode('\uFEFFCódigo,Equipo,Tarea,Estado,Vencimiento,Responsable,Ejecución,Trabajo realizado\r\n'));
          try { let offset = 0; while (true) {
            const chunk = await rows(`${orderSelect} WHERE ${where} ${order} LIMIT 250 OFFSET ?`, [...values, offset]);
            if (!chunk.length) break;
            controller.enqueue(enc.encode(chunk.map(r => [r.code,r.asset_code,r.task,workOrderStatusLabel(r.status as WorkOrderStatus),r.due_at,r.technician_name ?? r.assigned_name,r.performed_at,r.work_summary].map(csvCell).join(',')).join('\r\n') + '\r\n'));
            offset += chunk.length;
          } controller.close(); } catch (e) { controller.error(e); }
        }});
        return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="mantis-trabajos.csv"', 'Cache-Control': 'no-store' } });
      }
      items = await rows(`${orderSelect} WHERE ${where} ${order} LIMIT ? OFFSET ?`, [...values, size, (page - 1) * size]);
      total = Number((await first(`SELECT COUNT(*) AS n FROM work_orders o JOIN assets a ON a.id=o.asset_id LEFT JOIN meters m ON m.asset_id=o.asset_id WHERE ${where}`, values))?.n ?? 0);
    }
    let detail = null;
    if (assetId) {
      await assetIn(w, assetId);
      const equipment = await first(`${assetSelect} WHERE a.id=?`, [assetId]);
      const plans = await rows(`${planSelect} WHERE p.asset_id=? AND p.active=1 ORDER BY p.title LIMIT 100`, [assetId]);
      const events = await rows('SELECT action,occurred_at,payload FROM audit_events WHERE organization_id=? AND entity_id=? ORDER BY occurred_at DESC LIMIT 20', [w.organizationId, assetId]);
      const calibration = (await calibrationInfo(w.laboratoryId, w.timezone, [assetId])).get(assetId) ?? null;
      const yearAgo = periodStart(dayInZone(new Date(), w.timezone), 365);
      const assetReliability = reliability(await failureRows(w.laboratoryId, yearAgo, dayInZone(new Date(), w.timezone), 'AND f.asset_id=?', [assetId]) as never, 365, 1);
      detail = { equipment: equipment ? { ...equipment, calibration, reliability: assetReliability } : equipment, plans: plans.map(p => ({ ...p, assessment: planAssessment(p as OperationalPlan, dayInZone(new Date(), w.timezone)) })), events };
    }
    const mine = await first('SELECT notify_email FROM memberships WHERE user_id=? AND laboratory_id=?', [w.userId, w.laboratoryId]);
    return Response.json({ user, workspace: w, items, total, page, size, members, stats, detail, notifyEmail: Boolean(mine?.notify_email) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) { return failure(e); }
}

// ---------- Calendario y etiquetas ----------
async function calendarData(w: Scope, q: URLSearchParams) {
  const today = dayInZone(new Date(), w.timezone);
  const month = validMonth(q.get('calendar')) ?? today.slice(0, 7);
  const { first, last } = monthRange(month);
  const location = text(q.get('location')), assetType = text(q.get('assetType'));
  const af = `a.laboratory_id=? AND a.status='active' ${location ? 'AND a.location=?' : ''} ${assetType ? 'AND a.type=?' : ''}`;
  const av: unknown[] = [w.laboratoryId, ...(location ? [location] : []), ...(assetType ? [assetType] : [])];
  const [plans, openOrders, done, locations, types] = await Promise.all([
    rows(`${planSelect} WHERE ${af} AND p.active=1 LIMIT 5000`, av),
    rows(`SELECT o.id,o.code,o.status,o.preventive_plan_id,o.assigned_user_id,u.full_name AS assigned_name FROM work_orders o JOIN assets a ON a.id=o.asset_id LEFT JOIN users u ON u.id=o.assigned_user_id WHERE ${af} AND o.preventive_plan_id IS NOT NULL AND o.status NOT IN ('validated','cancelled')`, av),
    rows(`SELECT o.id,o.code,o.task,o.type,p.kind,e.performed_at,e.validation_status,a.id AS asset_id,a.code AS asset_code,a.name AS asset_name,a.location,o.assigned_user_id,e.technician_name FROM work_orders o JOIN maintenance_executions e ON e.work_order_id=o.id JOIN assets a ON a.id=o.asset_id LEFT JOIN preventive_plans p ON p.id=o.preventive_plan_id WHERE ${af} AND e.validation_status IN ('pending','validated') AND substr(e.performed_at,1,10)>=? AND substr(e.performed_at,1,10)<=? LIMIT 5000`, [...av, first, last]),
    rows("SELECT DISTINCT location FROM assets WHERE laboratory_id=? AND status='active' AND location<>'' ORDER BY location LIMIT 300", [w.laboratoryId]),
    rows("SELECT DISTINCT type FROM assets WHERE laboratory_id=? AND status='active' AND type<>'' ORDER BY type LIMIT 300", [w.laboratoryId]),
  ]);
  const planStates = Object.fromEntries(plans.map(pl => [pl.id, planAssessment(pl as OperationalPlan, today).state]));
  const calendar = buildCalendar({ month, today, plans: plans as never, planStates, openOrders: openOrders as never, done: done as never });
  return { ...calendar, locations: locations.map(r => r.location), types: types.map(r => r.type), userId: w.userId };
}

async function labelsData(w: Scope, q: URLSearchParams, origin: string) {
  const one = text(q.get('asset'), 80), location = text(q.get('location')), assetType = text(q.get('assetType'));
  const onlyCalibration = q.get('onlyCalibration') === '1';
  const af = one ? 'a.laboratory_id=? AND a.id=?' : `a.laboratory_id=? AND a.status='active' ${location ? 'AND a.location=?' : ''} ${assetType ? 'AND a.type=?' : ''}`;
  const av: unknown[] = one ? [w.laboratoryId, one] : [w.laboratoryId, ...(location ? [location] : []), ...(assetType ? [assetType] : [])];
  const [assets, metro, certs] = await Promise.all([
    rows(`SELECT a.id,a.code,a.name,a.type,a.location,a.status,a.availability,a.criticality,a.requires_calibration FROM assets a WHERE ${af} ORDER BY a.code LIMIT 500`, av),
    calibrationInfo(w.laboratoryId, w.timezone, one ? [one] : undefined, Boolean(one)),
    // Último certificado no devuelto de cada equipo (calibración externa o verificación).
    rows(`SELECT c.asset_id,c.kind,c.certificate_number,COALESCE(c.certificate_date,substr(e.performed_at,1,10)) AS done_on,c.result,e.validation_status FROM calibration_records c JOIN maintenance_executions e ON e.work_order_id=c.work_order_id JOIN assets a ON a.id=c.asset_id WHERE ${af} AND e.validation_status IN ('pending','validated') ORDER BY COALESCE(c.certificate_date,substr(e.performed_at,1,10)),c.updated_at`, av),
  ]);
  const lastCert = new Map(certs.map(c => [c.asset_id as string, c]));
  const labels = assets.map(a => {
    const cal = metro.get(a.id) ?? null;
    const controlled = Boolean(cal && cal.status !== 'none');
    const cert = lastCert.get(a.id) ?? null;
    return { id: a.id, code: a.code, name: a.name, type: a.type, location: a.location, criticality: a.criticality, controlled, calibration: cal, lastCertificate: cert ? { number: cert.certificate_number, date: cert.done_on, kind: cert.kind, result: cert.result, validated: cert.validation_status === 'validated' } : null, warning: labelStatus({ availability: a.availability, status: a.status, calibration: cal?.status ?? null }), url: `${origin}/product?asset=${a.id}` };
  }).filter(l => !onlyCalibration || l.controlled);
  assert(!one || labels.length, 'Equipo no encontrado.', 404);
  return { labels, laboratory: w.laboratoryName, organization: w.organizationName, generatedAt: now() };
}

// ---------- Reportes para auditoría ----------
async function reportOptions(w: Scope) {
  const [locations, types, assets, recent] = await Promise.all([
    rows("SELECT DISTINCT location FROM assets WHERE laboratory_id=? AND location<>'' ORDER BY location LIMIT 300", [w.laboratoryId]),
    rows("SELECT DISTINCT type FROM assets WHERE laboratory_id=? AND type<>'' ORDER BY type LIMIT 300", [w.laboratoryId]),
    rows('SELECT id,code,name,status FROM assets WHERE laboratory_id=? ORDER BY status,code LIMIT 3000', [w.laboratoryId]),
    rows("SELECT a.occurred_at,a.payload,u.full_name FROM audit_events a LEFT JOIN users u ON u.id=a.actor_user_id WHERE a.organization_id=? AND a.entity_id=? AND a.action='report.generated' ORDER BY a.occurred_at DESC LIMIT 10", [w.organizationId, w.laboratoryId]),
  ]);
  return { locations: locations.map(r => r.location), types: types.map(r => r.type), assets, recent };
}

async function buildReport(w: Scope, f: ReportFilters) {
  const lab = w.laboratoryId;
  const af = `a.laboratory_id=? ${f.inactive ? "AND a.status IN ('active','inactive')" : "AND a.status='active'"} ${f.location ? 'AND a.location=?' : ''} ${f.assetType ? 'AND a.type=?' : ''}`;
  const av: unknown[] = [lab, ...(f.location ? [f.location] : []), ...(f.assetType ? [f.assetType] : [])];
  const today = dayInZone(new Date(), w.timezone);
  const inScope = async () => new Set((await rows(`SELECT a.id FROM assets a WHERE ${af}`, av)).map(r => r.id as string));

  if (f.type === 'inventory') {
    const [items, plans, last, metro] = await Promise.all([
      rows(`${assetSelect} WHERE ${af} ORDER BY a.status,a.code LIMIT 3000`, av),
      rows(`SELECT p.asset_id,p.kind,p.next_due_at FROM preventive_plans p JOIN assets a ON a.id=p.asset_id WHERE ${af} AND p.active=1`, av),
      rows(`SELECT o.asset_id,MAX(e.performed_at) AS last FROM work_orders o JOIN maintenance_executions e ON e.work_order_id=o.id JOIN assets a ON a.id=o.asset_id WHERE ${af} AND e.validation_status='validated' GROUP BY o.asset_id`, av),
      calibrationInfo(lab, w.timezone, undefined, f.inactive),
    ]);
    const lastBy = new Map(last.map(r => [r.asset_id as string, r.last as string]));
    const assets = items.map(a => {
      const own = plans.filter(p => p.asset_id === a.id && p.kind === 'maintenance');
      const nextMaintenance = own.map(p => p.next_due_at as string | null).filter((d): d is string => Boolean(d)).sort()[0] ?? null;
      return { id: a.id, code: a.code, name: a.name, criticality: a.criticality, type: a.type, location: a.location, manufacturer: a.manufacturer, model: a.model, serial: a.serial_number, status: a.status, availability: a.availability, maintenancePlans: own.length, nextMaintenance, calibration: metro.get(a.id) ?? null, lastValidated: lastBy.get(a.id) ?? null };
    });
    const underControl = assets.filter(a => a.calibration && a.calibration.status !== 'none');
    return { assets, summary: { total: assets.length, active: assets.filter(a => a.status === 'active').length, outOfService: assets.filter(a => a.availability === 'out_of_service').length, withoutMaintenancePlan: assets.filter(a => a.status === 'active' && a.maintenancePlans === 0).length, underControl: underControl.length, calibrationCurrent: underControl.filter(a => isCalibrationCurrent(a.calibration!.status)).length } };
  }

  if (f.type === 'schedule') {
    const plans = await rows(`${planSelect} WHERE ${af} AND p.active=1 LIMIT 5000`, av);
    return projectSchedule(plans as unknown as SchedulePlan[], f.from, f.to);
  }

  if (f.type === 'compliance') {
    const range = [f.from, f.to];
    const [open, validated, created, closed, plans, overdueRows, metro, ids] = await Promise.all([
      rows(`SELECT o.status,o.due_at,o.due_meter_value,o.created_at,o.assigned_user_id,m.current_value FROM work_orders o JOIN assets a ON a.id=o.asset_id LEFT JOIN meters m ON m.asset_id=o.asset_id WHERE ${af} AND o.status NOT IN ('validated','cancelled')`, av),
      rows(`SELECT o.code,o.task,o.type,o.due_at,o.due_meter_value,a.code AS asset_code,a.name AS asset_name,e.performed_at,e.meter_value,e.technician_name,e.validated_at,vu.full_name AS validated_by,p.kind AS plan_kind FROM work_orders o JOIN assets a ON a.id=o.asset_id JOIN maintenance_executions e ON e.work_order_id=o.id LEFT JOIN users vu ON vu.id=e.validated_by_user_id LEFT JOIN preventive_plans p ON p.id=o.preventive_plan_id WHERE ${af} AND o.status='validated' AND substr(e.performed_at,1,10)>=? AND substr(e.performed_at,1,10)<=? ORDER BY e.performed_at LIMIT 5000`, [...av, ...range]),
      first(`SELECT COUNT(*) AS n FROM work_orders o JOIN assets a ON a.id=o.asset_id WHERE ${af} AND o.status<>'cancelled' AND substr(o.created_at,1,10)>=?`, [...av, f.from]),
      first(`SELECT COUNT(*) AS n FROM work_orders o JOIN assets a ON a.id=o.asset_id JOIN maintenance_executions e ON e.work_order_id=o.id WHERE ${af} AND o.status='validated' AND substr(e.validated_at,1,10)>=?`, [...av, f.from]),
      rows(`${planSelect} WHERE ${af} AND p.active=1 AND NOT EXISTS (SELECT 1 FROM work_orders wo WHERE wo.preventive_plan_id=p.id AND wo.status NOT IN ('validated','cancelled')) LIMIT 5000`, av),
      rows(`SELECT o.code,o.task,o.status,o.due_at,o.due_meter_value,o.created_at,a.code AS asset_code,a.name AS asset_name,u.full_name AS assigned_name,m.current_value FROM work_orders o JOIN assets a ON a.id=o.asset_id LEFT JOIN users u ON u.id=o.assigned_user_id LEFT JOIN meters m ON m.asset_id=o.asset_id WHERE ${af} AND o.status IN ('open','assigned','in_progress','blocked') ORDER BY o.due_at LIMIT 5000`, av),
      calibrationInfo(lab, w.timezone),
      inScope(),
    ]);
    const plansWithoutOrder = plans.filter(p => planAssessment(p as OperationalPlan, today).state === 'overdue').length;
    const indicators = computeIndicators({ open: open as never, validated: validated as never, plansWithoutOrder, created: Number(created?.n ?? 0), closed: Number(closed?.n ?? 0), today, days: f.days });
    const metroIn = [...metro.entries()].filter(([id, c]) => ids.has(id) && c.status !== 'none').map(([, c]) => c);
    const upToDate = metroIn.filter(c => isCalibrationCurrent(c.status)).length;
    return {
      indicators,
      calibration: { total: metroIn.length, current: upToDate, percent: metroIn.length ? Math.round((upToDate / metroIn.length) * 1000) / 10 : null },
      validated: validated.map(o => ({ ...o, onTime: hasDeadline(o as never) ? isOnTime(o as never) : null })),
      overdue: overdueRows.filter(o => isOverdueOrder(o as never, today)),
    };
  }

  if (f.type === 'reliability') {
    const extra = `${f.location ? 'AND a.location=?' : ''} ${f.assetType ? 'AND a.type=?' : ''}`;
    const extraValues = [...(f.location ? [f.location] : []), ...(f.assetType ? [f.assetType] : [])];
    const [failures, scopeAssets] = await Promise.all([
      failureRows(lab, f.from, f.to, extra, extraValues),
      rows(`SELECT a.id,a.code,a.name,a.location,a.criticality FROM assets a WHERE ${af} ORDER BY a.code`, av),
    ]);
    const summary = reliability(failures as never, f.days, scopeAssets.length);
    const crit = new Map(scopeAssets.map(a => [a.id as string, a.criticality as string | null]));
    const byCause = [...failures.reduce((m, x) => m.set(x.cause, (m.get(x.cause) ?? 0) + 1), new Map<string, number>()).entries()].sort((x, y) => y[1] - x[1]).map(([cause, n]) => ({ cause, failures: n }));
    return {
      summary: { ...summary, byAsset: summary.byAsset.map(x => ({ ...x, criticality: crit.get(x.assetId) ?? null })) },
      byCause, failures,
      criticality: { A: scopeAssets.filter(a => a.criticality === 'A').length, B: scopeAssets.filter(a => a.criticality === 'B').length, C: scopeAssets.filter(a => a.criticality === 'C').length, none: scopeAssets.filter(a => !a.criticality).length },
      unratedCritical: scopeAssets.filter(a => !a.criticality).map(a => ({ code: a.code, name: a.name, location: a.location })),
    };
  }

  // Calibraciones y verificaciones
  const [records, metro, ids, assets, nonConforming] = await Promise.all([
    rows(`SELECT c.*,o.code AS order_code,a.code AS asset_code,a.name AS asset_name,e.performed_at,e.validation_status,e.technician_name,vu.full_name AS validated_by,e.validated_at FROM calibration_records c JOIN work_orders o ON o.id=c.work_order_id JOIN assets a ON a.id=c.asset_id JOIN maintenance_executions e ON e.work_order_id=c.work_order_id LEFT JOIN users vu ON vu.id=e.validated_by_user_id WHERE ${af} AND e.validation_status<>'rejected' AND COALESCE(c.certificate_date,substr(e.performed_at,1,10))>=? AND COALESCE(c.certificate_date,substr(e.performed_at,1,10))<=? ORDER BY COALESCE(c.certificate_date,substr(e.performed_at,1,10)),a.code LIMIT 3000`, [...av, f.from, f.to]),
    calibrationInfo(lab, w.timezone),
    inScope(),
    rows(`SELECT a.id,a.code,a.name,a.location,a.availability FROM assets a WHERE ${af} ORDER BY a.code`, av),
    rows(`SELECT c.asset_id,c.impact_assessment,c.certificate_number,o.code AS order_code FROM calibration_records c JOIN work_orders o ON o.id=c.work_order_id JOIN assets a ON a.id=c.asset_id JOIN maintenance_executions e ON e.work_order_id=c.work_order_id WHERE ${af} AND c.result='non_conforming' AND e.validation_status<>'rejected' ORDER BY c.updated_at`, av),
  ]);
  const impact = new Map(nonConforming.map(r => [r.asset_id as string, r]));
  const severity: CalibrationStatus[] = ['non_conforming', 'overdue', 'no_plan', 'unknown', 'due_soon', 'current'];
  const equipment = assets.filter(a => ids.has(a.id) && metro.get(a.id) && metro.get(a.id)!.status !== 'none')
    .map(a => ({ ...a, calibration: metro.get(a.id)!, impact: metro.get(a.id)!.status === 'non_conforming' ? impact.get(a.id) ?? null : null }))
    .sort((x, y) => severity.indexOf(x.calibration.status) - severity.indexOf(y.calibration.status) || String((x as Row).code).localeCompare(String((y as Row).code)));
  return { records, equipment, summary: { records: records.length, conforming: records.filter(r => r.result === 'conforming').length, nonConforming: records.filter(r => r.result === 'non_conforming').length, underControl: equipment.length, current: equipment.filter(e => isCalibrationCurrent(e.calibration.status)).length } };
}

export async function POST(request: Request) {
  try {
    assert(hasValidOrigin(request), 'Origen no permitido.', 403);
    assert(Number(request.headers.get('content-length') ?? 0) <= 1_200_000, 'Solicitud demasiado grande.', 413);
    const body = await request.text(); assert(body.length <= 1_200_000, 'Solicitud demasiado grande.', 413);
    const p = JSON.parse(body) as Row; const user = await identity(); const w = await findProductWorkspace(user);
    const ts = now();
    if (p.action === 'onboard' || p.action === 'join') {
      assert(!w, 'Tu cuenta ya pertenece a un laboratorio.', 409);
      let u = await first('SELECT id FROM users WHERE external_identity_id=?', [user.userId]);
      if (!u) {
        const id = crypto.randomUUID();
        await stmt('INSERT INTO users (id,external_identity_id,email,full_name,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', [id,user.userId,user.email,user.fullName,'active',ts,ts]).run(); u = { id };
      }
      if (p.action === 'join') {
        const invite = await first('SELECT * FROM invitations WHERE token_hash=? AND used_by IS NULL AND expires_at>?', [await sha256(required(p.token,'el código de invitación')),ts]);
        assert(invite, 'La invitación no es válida o ya venció.', 400);
        const id = crypto.randomUUID();
        const result = await db().batch([
          stmt('UPDATE invitations SET used_by=? WHERE id=? AND used_by IS NULL', [u.id,invite.id]),
          stmt('INSERT INTO memberships (id,organization_id,user_id,laboratory_id,role,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE changes()=1', [id,invite.organization_id,u.id,invite.laboratory_id,invite.role,ts,ts]),
        ]); assert(result[0].meta.changes, 'La invitación ya fue utilizada.', 409);
      } else {
        const org = crypto.randomUUID(), lab = crypto.randomUUID();
        await db().batch([
          stmt('INSERT INTO organizations (id,name,slug,status,created_at,updated_at) VALUES (?,?,?,?,?,?)', [org,required(p.organizationName,'la organización'),`lab-${org}`,'active',ts,ts]),
          stmt('INSERT INTO laboratories (id,organization_id,code,name,location,timezone,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', [lab,org,required(p.laboratoryCode,'el código',30),required(p.laboratoryName,'el laboratorio'),text(p.location),'America/Bogota','active',ts,ts]),
          stmt('INSERT INTO memberships (id,organization_id,user_id,laboratory_id,role,created_at,updated_at) VALUES (?,?,?,?,?,?,?)', [crypto.randomUUID(),org,u.id,lab,'owner',ts,ts]),
        ]);
      }
      return Response.json({ ok: true });
    }
    assert(w, 'Configura un laboratorio.', 409);
    if (p.action === 'invite') {
      manager(w); assert(['technician','viewer','manager'].includes(p.role), 'Selecciona un rol válido.');
      const token = createSessionToken();
      await stmt('INSERT INTO invitations (id,organization_id,laboratory_id,token_hash,role,expires_at,created_at) VALUES (?,?,?,?,?,?,?)', [crypto.randomUUID(),w.organizationId,w.laboratoryId,await sha256(token),p.role,new Date(Date.now()+7*86400000).toISOString(),ts]).run();
      return Response.json({ ok: true, token });
    }
    if (p.action === 'create_asset' || p.action === 'import_assets') {
      manager(w);
      let imports: ReturnType<typeof parseAssetCsv>;
      if (p.action === 'import_assets') { try { imports = parseAssetCsv(required(p.csv,'el CSV',1_000_001)); } catch(e) { throw new Problem((e as Error).message); } }
      else imports = [{ code: required(p.code,'el código',30).toUpperCase(), name: required(p.name,'el nombre'), type: required(p.type,'el tipo'), location: text(p.location), manufacturer: text(p.manufacturer), model: text(p.model), serialNumber: text(p.serialNumber) }];
      const ids: string[] = []; const statements: D1PreparedStatement[] = [];
      for (const a of imports) {
        const id = crypto.randomUUID(); ids.push(id);
        statements.push(stmt('INSERT INTO assets (id,laboratory_id,code,name,type,manufacturer,model,serial_number,location,status,data_status,source,requires_calibration,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [id,w.laboratoryId,a.code,a.name,a.type,a.manufacturer,a.model,a.serialNumber,a.location,'active','draft',text(p.source)||'Inventario del laboratorio',p.action==='create_asset'&&checked(p.requiresCalibration)?1:0,ts,ts]));
        if (p.action === 'create_asset' && ['hours','cycles'].includes(p.meterType)) {
          const n = optionalNumber(p.currentValue); assert(n !== null, 'Indica la lectura inicial real.');
          statements.push(stmt('INSERT INTO meters (id,asset_id,type,unit,current_value,last_reading_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)',[crypto.randomUUID(),id,p.meterType,p.meterType==='cycles'?'ciclos':'h',n,ts,ts,ts]));
        }
        statements.push(audit(w,'asset',id,'asset.created',{ code:a.code, imported:p.action==='import_assets' }));
      }
      await db().batch(statements); return Response.json({ ok:true, assetId:ids[0], count:ids.length });
    }
    if (p.action === 'availability') {
      manager(w); const a=await assetIn(w,text(p.assetId));
      assert(['available','out_of_service','pending_review'].includes(p.availability), 'Estado inválido.');
      const note=required(p.note,'el motivo',1000);
      const result=await db().batch([
        stmt('UPDATE assets SET availability=?,availability_note=?,version=version+1,updated_at=? WHERE id=? AND version=?',[p.availability,note,ts,a.id,p.version]),
        audit(w,'asset',a.id,'asset.availability',{from:a.availability,to:p.availability,note},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'El equipo cambió. Actualiza antes de guardar.',409);
      return Response.json({ok:true});
    }
    if (p.action === 'set_criticality') {
      manager(w); const a=await assetIn(w,text(p.assetId));
      let scores; try { scores=readScores(p.scores); } catch(e) { if(e instanceof ReliabilityError) throw new Problem(e.message); throw e; }
      const note=required(p.note,'la justificación de la calificación',1000), cls=criticalityClass(scores);
      const result=await db().batch([
        stmt('UPDATE assets SET criticality=?,criticality_scores=?,criticality_note=?,criticality_at=?,version=version+1,updated_at=? WHERE id=? AND version=?',[cls,JSON.stringify(scores),note,ts,ts,a.id,Number(p.version)]),
        audit(w,'asset',a.id,'asset.criticality',{from:a.criticality??null,to:cls,scores,note},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'El equipo cambió. Actualiza antes de guardar.',409);
      return Response.json({ok:true,criticality:cls});
    }
    if (p.action === 'update_asset') {
      manager(w); const a=await assetIn(w,text(p.assetId));
      assert(a.status==='active','Reactiva el equipo antes de editarlo.',409);
      assert(Number.isInteger(Number(p.version)),'Actualiza la pantalla antes de guardar.',409);
      const next:Record<string,string>={code:required(p.code,'el código',30).toUpperCase(),name:required(p.name,'el nombre'),type:required(p.type,'el tipo'),location:text(p.location),manufacturer:text(p.manufacturer),model:text(p.model),serial_number:text(p.serialNumber)};
      const labels:Record<string,string>={code:'código',name:'nombre',type:'tipo',location:'ubicación',manufacturer:'fabricante',model:'modelo',serial_number:'número de serie'};
      const before:Record<string,string>={...Object.fromEntries(Object.keys(next).map(k=>[k,String(a[k]??'')])),requires_calibration:a.requires_calibration?'Sí':'No'};
      next.requires_calibration=checked(p.requiresCalibration)?'Sí':'No'; labels.requires_calibration='requiere calibración';
      const changed=Object.keys(next).filter(k=>next[k]!==before[k]); assert(changed.length,'No hay cambios para guardar.');
      const result=await db().batch([
        stmt('UPDATE assets SET code=?,name=?,type=?,location=?,manufacturer=?,model=?,serial_number=?,requires_calibration=?,version=version+1,updated_at=? WHERE id=? AND version=?',[next.code,next.name,next.type,next.location,next.manufacturer,next.model,next.serial_number,next.requires_calibration==='Sí'?1:0,ts,a.id,Number(p.version)]),
        audit(w,'asset',a.id,'asset.updated',{fields:changed.map(k=>labels[k]),before:Object.fromEntries(changed.map(k=>[labels[k],before[k]])),after:Object.fromEntries(changed.map(k=>[labels[k],next[k]]))},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'El equipo cambió. Actualiza antes de guardar.',409);
      return Response.json({ok:true});
    }
    if (p.action === 'set_asset_active') {
      manager(w); const active=p.active===true; const a=await assetIn(w,text(p.assetId));
      const reason=active?text(p.reason,500):required(p.reason,'el motivo para desactivar el equipo',500);
      if(!active) { const open=await first("SELECT COUNT(*) AS n FROM work_orders WHERE asset_id=? AND status NOT IN ('validated','cancelled')",[a.id]); assert(Number(open?.n)===0,`Este equipo tiene ${open?.n} orden(es) abierta(s). Ciérralas o cancélalas antes de desactivarlo.`,409); }
      const result=await db().batch([
        stmt('UPDATE assets SET status=?,version=version+1,updated_at=? WHERE id=? AND status=?',[active?'active':'inactive',ts,a.id,active?'inactive':'active']),
        audit(w,'asset',a.id,active?'asset.reactivated':'asset.deactivated',{code:a.code,reason},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'El equipo ya estaba en ese estado.',409);
      return Response.json({ok:true});
    }
    if (p.action === 'record_reading') {
      writer(w); const a=await assetIn(w,text(p.assetId)); const m=await first('SELECT * FROM meters WHERE asset_id=?',[a.id]);
      assert(m,'El equipo no tiene contador.'); const n=optionalNumber(p.value);
      assert(n!==null && n>=m.current_value,'La lectura no puede disminuir.');
      const result=await db().batch([
        stmt('UPDATE meters SET current_value=?,last_reading_at=?,updated_at=? WHERE id=? AND current_value=?',[n,ts,ts,m.id,m.current_value]),
        stmt('INSERT INTO meter_readings (id,meter_id,value,recorded_at,responsible_user_id,source,note,data_status,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE changes()=1',[crypto.randomUUID(),m.id,n,ts,w.userId,'Lectura directa',text(p.note,500),'pending_validation',ts]),
        audit(w,'asset',a.id,'meter.reading',{previous:m.current_value,value:n},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'La lectura cambió en otro dispositivo. Actualiza.',409); return Response.json({ok:true});
    }
    if (p.action === 'create_plan') {
      manager(w); const a=await assetIn(w,text(p.assetId));
      const trigger=p.triggerType; assert(['usage','calendar','whichever_first'].includes(trigger),'Criterio inválido.');
      const intervalUsage=optionalNumber(p.intervalUsage), intervalDays=optionalNumber(p.intervalDays), lastCompletedUsage=optionalNumber(p.lastCompletedUsage), lastCompletedAt=validDay(p.lastCompletedAt);
      if(trigger!=='calendar') { assert(intervalUsage && intervalUsage>0,'Indica el intervalo de uso.'); assert(await first('SELECT id FROM meters WHERE asset_id=?',[a.id]),'Este equipo no tiene contador. Utiliza un plan por calendario.'); }
      if(trigger!=='usage') assert(intervalDays && Number.isInteger(intervalDays) && intervalDays>0,'Indica un intervalo de días entero.');
      if(p.lastCompletedAt) assert(lastCompletedAt && lastCompletedAt<=dayInZone(),'Fecha base inválida.');
      const basis=p.scheduleBasis==='fixed'?'fixed':'completion';
      assert(basis!=='fixed'||(trigger==='calendar'&&lastCompletedAt),'El calendario fijo requiere fecha base y criterio por calendario.');
      const schedule=calculatePreventiveSchedule({trigger,intervalUsage,lastCompletedUsage,intervalDays,lastCompletedAt}); const id=crypto.randomUUID();
      const title=required(p.title,'la tarea'), procedure=required(p.procedure,'el procedimiento',4000), source=required(p.source,'la fuente',500), checklist=checklistOf(p.checklist);
      const kind=planKindOf(p.kind);
      await db().batch([
        stmt('INSERT INTO preventive_plans (id,asset_id,title,kind,procedure,schedule_basis,reading_max_age_days,trigger_type,interval_usage,interval_days,last_completed_usage,last_completed_at,next_due_usage,next_due_at,lead_usage,lead_days,source,data_status,active,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[id,a.id,title,kind,procedure,basis,Math.max(1,Math.min(365,optionalNumber(p.readingMaxAgeDays)??30)),trigger,intervalUsage,intervalDays,lastCompletedUsage,lastCompletedAt,schedule.nextDueUsage,schedule.nextDueAt,optionalNumber(p.leadUsage)??0,optionalNumber(p.leadDays)??(isCalibrationKind(kind)?30:7),source,'validated',1,ts,ts]),
        stmt(VERSION_INSERT,[crypto.randomUUID(),id,1,title,procedure,JSON.stringify(checklist),trigger,intervalUsage,intervalDays,basis,source,'Versión inicial',w.userId,ts]),
        audit(w,'asset',a.id,'plan.approved',{planId:id,title,source,version:1,checklistSteps:checklist.length,kind}),
        // Un plan de calibración o verificación marca el equipo como sujeto a control metrológico.
        ...(isCalibrationKind(kind)?[stmt('UPDATE assets SET requires_calibration=1,updated_at=? WHERE id=? AND requires_calibration=0',[ts,a.id])]:[]),
      ]); return Response.json({ok:true});
    }
    if(p.action==='issue_reset') {
      // El responsable entrega un código de un solo uso a quien olvidó su contraseña (no depende del correo).
      manager(w);
      const target=await first("SELECT u.id,u.full_name,u.external_identity_id,m.role FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.laboratory_id=? AND u.id=? AND u.status='active'",[w.laboratoryId,text(p.userId,80)]);
      assert(target,'Persona no encontrada en este laboratorio.',404);
      assert(canIssueReset(w.role,target.role,target.id===w.userId),'No puedes restablecer el acceso de esta persona.',403);
      const accountId=String(target.external_identity_id??'').replace(/^mantis:/,''); assert(accountId,'Esta persona no tiene una cuenta de acceso.',409);
      const {token,expiresAt}=await issueResetToken(accountId,'manager',w.userId);
      await audit(w,'user',target.id,'account.reset_issued',{target:target.full_name}).run();
      return Response.json({ok:true,token,expiresAt,link:`${new URL(request.url).origin}/restablecer?token=${encodeURIComponent(token)}`});
    }
    if(p.action==='set_notifications') {
      assert(w,'Configura o únete a un laboratorio.',409);
      await stmt('UPDATE memberships SET notify_email=?,updated_at=? WHERE user_id=? AND laboratory_id=?',[p.enabled===true?1:0,ts,w.userId,w.laboratoryId]).run();
      return Response.json({ok:true});
    }
    if(p.action==='generate_digest') {
      manager(w);
      return Response.json({ok:true,...await generateDigests({id:w.laboratoryId,organizationId:w.organizationId,name:w.laboratoryName,timezone:w.timezone},new URL(request.url).origin)});
    }
    if(p.action==='send_notifications') {
      manager(w);
      return Response.json({ok:true,...await deliverPending(w.laboratoryId)});
    }
    if(p.action==='copy_plan') {
      // Copia un plan aprobado a otros equipos (misma versión vigente, lista de verificación incluida).
      manager(w);
      const src=await first('SELECT p.*,a.code AS asset_code FROM preventive_plans p JOIN assets a ON a.id=p.asset_id WHERE p.id=? AND a.laboratory_id=? AND p.active=1',[text(p.planId),w.laboratoryId]); assert(src,'Plan no encontrado.',404);
      const ids=Array.isArray(p.assetIds)?[...new Set((p.assetIds as unknown[]).map(x=>text(x,80)).filter(Boolean))].filter(id=>id!==src.asset_id):[];
      assert(ids.length>0,'Selecciona al menos un equipo.'); assert(ids.length<=50,'Puedes copiar a 50 equipos por vez.');
      const baseDay=p.lastCompletedAt?validDay(p.lastCompletedAt):null; if(p.lastCompletedAt) assert(baseDay&&baseDay<=dayInZone(),'Fecha base inválida.');
      const ver=await first('SELECT * FROM plan_versions WHERE plan_id=? AND version=?',[src.id,src.current_version]); assert(ver,'El plan no tiene una versión vigente.',409);
      const statements:D1PreparedStatement[]=[]; const created:string[]=[]; const skipped:{asset:string;reason:string}[]=[];
      for(const assetId of ids) {
        const a=await first(`${assetSelect} WHERE a.id=? AND a.laboratory_id=?`,[assetId,w.laboratoryId]);
        if(!a){skipped.push({asset:assetId,reason:'No existe en este laboratorio'});continue;}
        if(a.status!=='active'){skipped.push({asset:a.code,reason:'El equipo está desactivado'});continue;}
        if(src.trigger_type!=='calendar'&&!a.meter_id){skipped.push({asset:a.code,reason:'No tiene contador y este plan usa horas o ciclos'});continue;}
        if(await first('SELECT id FROM preventive_plans WHERE asset_id=? AND active=1 AND title=?',[a.id,src.title])){skipped.push({asset:a.code,reason:'Ya tiene un plan con el mismo nombre'});continue;}
        const basis=src.schedule_basis==='fixed'&&!baseDay?'completion':src.schedule_basis;
        const sched=calculatePreventiveSchedule({trigger:src.trigger_type,intervalUsage:src.interval_usage,intervalDays:src.interval_days,lastCompletedUsage:null,lastCompletedAt:baseDay});
        const planId=crypto.randomUUID();
        statements.push(
          stmt('INSERT INTO preventive_plans (id,asset_id,title,kind,procedure,schedule_basis,reading_max_age_days,trigger_type,interval_usage,interval_days,last_completed_usage,last_completed_at,next_due_usage,next_due_at,lead_usage,lead_days,source,data_status,active,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',[planId,a.id,src.title,src.kind,src.procedure,basis,src.reading_max_age_days,src.trigger_type,src.interval_usage,src.interval_days,null,baseDay,sched.nextDueUsage,sched.nextDueAt,src.lead_usage,src.lead_days,src.source,'validated',1,ts,ts]),
          stmt(VERSION_INSERT,[crypto.randomUUID(),planId,1,src.title,src.procedure,ver.checklist,src.trigger_type,src.interval_usage,src.interval_days,basis,src.source,`Copiado del plan «${src.title}» del equipo ${src.asset_code}`,w.userId,ts]),
          audit(w,'asset',a.id,'plan.approved',{planId,title:src.title,source:src.source,version:1,copiedFrom:src.asset_code,kind:src.kind}),
          ...(isCalibrationKind(src.kind)?[stmt('UPDATE assets SET requires_calibration=1,updated_at=? WHERE id=? AND requires_calibration=0',[ts,a.id])]:[]),
        );
        created.push(a.code);
      }
      for(let i=0;i<statements.length;i+=30) await db().batch(statements.slice(i,i+30));
      return Response.json({ok:true,created:created.length,createdCodes:created,skipped});
    }
    if(p.action==='update_plan') {
      manager(w);
      const plan=await first('SELECT p.* FROM preventive_plans p JOIN assets a ON a.id=p.asset_id WHERE p.id=? AND a.laboratory_id=? AND p.active=1',[text(p.planId),w.laboratoryId]);
      assert(plan,'Plan no encontrado.',404);
      assert(Number(p.expectedVersion)===plan.current_version,'Otra persona editó este plan. Actualiza y revisa antes de guardar.',409);
      const trigger=p.triggerType; assert(['usage','calendar','whichever_first'].includes(trigger),'Criterio inválido.');
      const intervalUsage=optionalNumber(p.intervalUsage), intervalDays=optionalNumber(p.intervalDays);
      if(trigger!=='calendar') { assert(intervalUsage && intervalUsage>0,'Indica el intervalo de uso.'); assert(await first('SELECT id FROM meters WHERE asset_id=?',[plan.asset_id]),'Este equipo no tiene contador. Utiliza un plan por calendario.'); }
      if(trigger!=='usage') assert(intervalDays && Number.isInteger(intervalDays) && intervalDays>0,'Indica un intervalo de días entero.');
      const basis=p.scheduleBasis==='fixed'?'fixed':'completion';
      assert(basis!=='fixed'||(trigger==='calendar'&&plan.last_completed_at&&plan.next_due_at),'El calendario fijo requiere criterio por calendario y una fecha base ya registrada.');
      const after:PlanSnapshot={title:required(p.title,'la tarea'),procedure:required(p.procedure,'el procedimiento',4000),checklist:checklistOf(p.checklist),triggerType:trigger,intervalUsage:trigger==='calendar'?null:intervalUsage,intervalDays:trigger==='usage'?null:intervalDays,scheduleBasis:basis,source:required(p.source,'la fuente',500)};
      const current=await first('SELECT checklist FROM plan_versions WHERE plan_id=? AND version=?',[plan.id,plan.current_version]);
      const before:PlanSnapshot={title:plan.title,procedure:plan.procedure,checklist:parseChecklist(current?.checklist),triggerType:plan.trigger_type,intervalUsage:plan.trigger_type==='calendar'?null:plan.interval_usage,intervalDays:plan.trigger_type==='usage'?null:plan.interval_days,scheduleBasis:plan.schedule_basis,source:plan.source};
      const fields=changedFields(before,after); assert(fields.length,'No hay cambios para guardar.');
      const changeNote=required(p.changeNote,'la nota del cambio (qué cambió y por qué)',500);
      // El vencimiento ya calculado no se mueve: la frecuencia nueva rige desde el siguiente cierre validado.
      const sched=calculatePreventiveSchedule({trigger,intervalUsage:after.intervalUsage,intervalDays:after.intervalDays,lastCompletedUsage:plan.last_completed_usage,lastCompletedAt:plan.last_completed_at});
      const nextUsage=trigger==='calendar'?null:(plan.next_due_usage??sched.nextDueUsage), nextAt=trigger==='usage'?null:(plan.next_due_at??sched.nextDueAt);
      const version=plan.current_version+1;
      const result=await db().batch([
        stmt('UPDATE preventive_plans SET title=?,procedure=?,schedule_basis=?,trigger_type=?,interval_usage=?,interval_days=?,next_due_usage=?,next_due_at=?,source=?,current_version=?,updated_at=? WHERE id=? AND current_version=? AND active=1',[after.title,after.procedure,basis,trigger,after.intervalUsage,after.intervalDays,nextUsage,nextAt,after.source,version,ts,plan.id,plan.current_version]),
        stmt(VERSION_INSERT.replace(' VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',' SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE changes()=1'),[crypto.randomUUID(),plan.id,version,after.title,after.procedure,JSON.stringify(after.checklist),trigger,after.intervalUsage,after.intervalDays,basis,after.source,changeNote,w.userId,ts]),
        audit(w,'asset',plan.asset_id,'plan.updated',{planId:plan.id,title:after.title,version,fields,note:changeNote},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'Otra persona editó este plan. Actualiza y revisa antes de guardar.',409);
      return Response.json({ok:true,version});
    }
    if(p.action==='set_plan_active') {
      manager(w); const active=p.active===true;
      const plan=await first('SELECT p.* FROM preventive_plans p JOIN assets a ON a.id=p.asset_id WHERE p.id=? AND a.laboratory_id=?',[text(p.planId),w.laboratoryId]); assert(plan,'Plan no encontrado.',404);
      const reason=active?text(p.reason,500):required(p.reason,'el motivo para desactivar el plan',500);
      const result=await db().batch([
        stmt('UPDATE preventive_plans SET active=?,updated_at=? WHERE id=? AND active=?',[active?1:0,ts,plan.id,active?0:1]),
        audit(w,'asset',plan.asset_id,active?'plan.reactivated':'plan.deactivated',{planId:plan.id,title:plan.title,reason},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'El plan ya estaba en ese estado.',409);
      return Response.json({ok:true});
    }
    if(p.action==='create_order' || p.action==='report_incident') {
      writer(w); let plan:Row|null=null; let a:Row; let planChecklist='[]';
      if(p.action==='create_order') {
        manager(w); plan=await first('SELECT p.* FROM preventive_plans p JOIN assets a ON a.id=p.asset_id WHERE p.id=? AND a.laboratory_id=? AND p.active=1',[text(p.planId),w.laboratoryId]);
        assert(plan,'Plan no encontrado.',404); a=await assetIn(w,plan.asset_id);
        assert(a.status==='active','Este equipo está desactivado. Reactívalo para crear órdenes.',409);
        planChecklist=(await first('SELECT checklist FROM plan_versions WHERE plan_id=? AND version=?',[plan.id,plan.current_version]))?.checklist??'[]';
      } else { a=await assetIn(w,text(p.assetId)); assert(a.status==='active','Este equipo está desactivado. Reactívalo para reportar hallazgos.',409); }
      const id=crypto.randomUUID(), code=`OT-${id.slice(0,8).toUpperCase()}`;
      const result=await db().batch([
        stmt(`INSERT INTO work_orders (id,organization_id,laboratory_id,asset_id,preventive_plan_id,code,type,status,priority,task,procedure,due_at,due_meter_value,requested_by_user_id,created_at,updated_at,plan_version,checklist) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM work_orders WHERE preventive_plan_id=? AND status NOT IN ('validated','cancelled'))`,[id,w.organizationId,w.laboratoryId,a.id,plan?.id??null,code,plan?'preventive':'incident','open',orderPriority(p.priority,a.criticality),plan?.title??required(p.task,'el hallazgo',1000),plan?.procedure??'',plan?.next_due_at??null,plan?.next_due_usage??null,w.userId,ts,ts,plan?.current_version??null,planChecklist,plan?.id??null]),
        audit(w,'work_order',id,'order.created',{code,asset:a.code,planVersion:plan?.current_version??null},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'Este plan ya tiene una orden pendiente.',409); return Response.json({ok:true});
    }
    if(p.action==='order_action') return await mutateOrder(w,p,new URL(request.url).origin);
    throw new Problem('Acción no disponible.');
  } catch(e) { return failure(e); }
}

// ---------- Avisos por correo ----------
const mailEnv = () => env as unknown as Record<string, unknown>;
const NOTIFICATION_INSERT = 'INSERT OR IGNORE INTO notifications (id,organization_id,laboratory_id,user_id,kind,to_email,subject,body,dedupe_key,status,attempts,last_error,created_at) ';

async function markDelivery(n: Row, result: { ok: true } | { ok: false; error: string }) {
  if (result.ok) await stmt("UPDATE notifications SET status='sent',attempts=attempts+1,last_error='',sent_at=? WHERE id=?", [now(), n.id]).run();
  else await stmt("UPDATE notifications SET status='failed',attempts=attempts+1,last_error=? WHERE id=?", [result.error, n.id]).run();
}
/** Envía los avisos pendientes (o fallidos con menos de 5 intentos). Sin servicio de correo configurado no envía nada. */
async function deliverPending(laboratoryId: string | null, limit = 25) {
  const config = mailConfig(mailEnv());
  const scopeSql = laboratoryId ? 'AND laboratory_id=?' : '';
  const scopeValues = laboratoryId ? [laboratoryId] : [];
  if (!config) {
    const waiting = await first(`SELECT COUNT(*) AS n FROM notifications WHERE status IN ('pending','failed') AND attempts<5 ${scopeSql}`, scopeValues);
    return { configured: false, sent: 0, failed: 0, waiting: Number(waiting?.n ?? 0) };
  }
  const batch = await rows(`SELECT * FROM notifications WHERE status IN ('pending','failed') AND attempts<5 ${scopeSql} ORDER BY created_at LIMIT ?`, [...scopeValues, limit]);
  let sent = 0, failed = 0;
  for (const n of batch) {
    const result = await sendEmail(config, { to: n.to_email, subject: n.subject, body: n.body });
    await markDelivery(n, result); if (result.ok) sent++; else failed++;
  }
  return { configured: true, sent, failed, waiting: 0 };
}
async function deliverOne(id: string) {
  const config = mailConfig(mailEnv()); if (!config) return;
  const n = await first("SELECT * FROM notifications WHERE id=? AND status='pending'", [id]); if (!n) return;
  await markDelivery(n, await sendEmail(config, { to: n.to_email, subject: n.subject, body: n.body }));
}

type DigestLab = { id: string; organizationId: string; name: string; timezone: string };
/** Crea el resumen de vencidos de hoy para cada persona con avisos activos. Repetirlo el mismo día no duplica nada. */
async function generateDigests(lab: DigestLab, origin: string) {
  const today = dayInZone(new Date(), lab.timezone);
  const members = await rows("SELECT m.user_id,m.role,u.email,u.full_name FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.laboratory_id=? AND m.notify_email=1 AND u.status='active' AND m.role IN ('owner','manager','technician')", [lab.id]);
  if (!members.length) return { created: 0, empty: 0, people: 0 };
  const overduePlans: DigestItem[] = (await rows(`${planSelect} WHERE a.laboratory_id=? AND p.active=1 AND a.status='active' LIMIT 5000`, [lab.id]))
    .filter(p => planAssessment(p as OperationalPlan, today).state === 'overdue')
    .map(p => ({ title: isCalibrationKind(p.kind) ? `${planKindLabel[p.kind as PlanKind]}: ${p.title}` : p.title, asset: p.asset_code, due: p.next_due_at as string | null }))
    .sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'));
  const orders = await rows("SELECT o.task,o.due_at,o.assigned_user_id,a.code AS asset_code FROM work_orders o JOIN assets a ON a.id=o.asset_id WHERE o.laboratory_id=? AND o.status NOT IN ('validated','cancelled') AND o.due_at IS NOT NULL AND substr(o.due_at,1,10)<? ORDER BY o.due_at LIMIT 5000", [lab.id, today]);
  const ts = now(); const statements: D1PreparedStatement[] = []; let empty = 0;
  for (const m of members) {
    const mine = m.role === 'technician';
    const message = digestMessage({
      labName: lab.name, name: m.full_name, today, appUrl: origin,
      overduePlans: mine ? [] : overduePlans,
      overdueOrders: orders.filter(o => !mine || o.assigned_user_id === m.user_id).map(o => ({ title: o.task, asset: o.asset_code, due: o.due_at as string | null })),
    });
    if (!message) { empty++; continue; }
    statements.push(stmt(`${NOTIFICATION_INSERT}VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, [crypto.randomUUID(), lab.organizationId, lab.id, m.user_id, 'overdue_digest', m.email, message.subject, message.body, `digest:${lab.id}:${today}:${m.user_id}`, 'pending', 0, '', ts]));
  }
  let created = 0;
  for (let i = 0; i < statements.length; i += 50) for (const r of await db().batch(statements.slice(i, i + 50))) created += r.meta.changes;
  return { created, empty, people: members.length };
}

/** Ruta para un programador externo (cron): genera y envía los resúmenes de todos los laboratorios. Protegida por CRON_SECRET. */
export async function notificationsCron(request: Request) {
  try {
    const secret = mailEnv().CRON_SECRET;
    assert(typeof secret === 'string' && secret.length >= 16, 'Programador no configurado.', 404);
    const given = request.headers.get('x-cron-secret') ?? '';
    assert(await sha256(given) === await sha256(secret), 'No autorizado.', 401);
    const origin = new URL(request.url).origin;
    const labs = await rows("SELECT l.id,l.organization_id,l.name,l.timezone FROM laboratories l JOIN organizations o ON o.id=l.organization_id WHERE l.status='active' AND o.status='active'");
    let created = 0;
    for (const l of labs) created += (await generateDigests({ id: l.id, organizationId: l.organization_id, name: l.name, timezone: l.timezone }, origin)).created;
    const delivery = await deliverPending(null, 200);
    return Response.json({ laboratories: labs.length, created, ...delivery });
  } catch (e) { return failure(e); }
}

/** Lee y valida los datos de calibración o verificación que acompañan el cierre de la orden. */
function readCalibration(kind:'calibration'|'verification',p:Row) {
  try {
    const points=sanitizePoints(p.calPoints);
    const result=decideResult(points,p.calResult);
    const external=kind==='calibration';
    const certificateDate=p.calCertificateDate?validDay(p.calCertificateDate):null;
    if(p.calCertificateDate) assert(certificateDate&&certificateDate<=dayInZone()&&certificateDate>='2000-01-01','La fecha del certificado no es válida.');
    if(external) assert(certificateDate,'Indica la fecha del certificado de calibración.');
    return {
      kind, points, result, certificateDate, adjusted:checked(p.calAdjusted),
      provider:external?required(p.calProvider,'el laboratorio que calibró'):text(p.calProvider),
      accreditation:text(p.calAccreditation,80),
      certificate:external?required(p.calCertificate,'el número del certificado',80):text(p.calCertificate,80),
      impact:result==='non_conforming'?required(p.calImpact,'la evaluación del impacto (qué ensayos pudieron verse afectados y qué se hará)',2000):text(p.calImpact,2000),
    };
  } catch(e) { if(e instanceof CalibrationError) throw new Problem(e.message); throw e; }
}

async function mutateOrder(w:Scope,p:Row,origin:string) {
  writer(w); const o=await first('SELECT * FROM work_orders WHERE id=? AND laboratory_id=?',[text(p.orderId),w.laboratoryId]); assert(o,'Orden no encontrada.',404);
  const op=text(p.operation); const targets:Record<string,WorkOrderStatus>={assign:'assigned',start:'in_progress',block:'blocked',complete:'completed',validate:'validated',return:'in_progress',cancel:'cancelled'};
  const target=targets[op]; assert(target && canTransitionWorkOrder(o.status,target),'La orden cambió o no permite esta acción.',409);
  if(['assign','validate','return','cancel'].includes(op)) manager(w);
  else if(w.role==='technician') assert(o.assigned_user_id===w.userId,'Solo puedes ejecutar tus órdenes asignadas.',403);
  let assignee=o.assigned_user_id; let assigneeInfo:Row|null=null; if(op==='assign') {
    const member=await first("SELECT m.user_id,m.notify_email,u.email,u.full_name FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.laboratory_id=? AND m.user_id=? AND m.role IN ('owner','manager','technician') AND u.status='active'",[w.laboratoryId,text(p.assignedUserId)]);
    assert(member,'Selecciona un técnico del laboratorio.'); assignee=member.user_id; assigneeInfo=member;
  }
  if(op==='start'&&!assignee) assignee=w.userId;
  const reason=['block','return','cancel'].includes(op)?required(p.reason,'el motivo',1000):'';
  // Separación de funciones: quien ejecutó la orden no la valida. Solo el Propietario puede, con motivo registrado.
  let selfValidation:string|null=null;
  if(op==='validate') {
    const executed=await first('SELECT technician_user_id FROM maintenance_executions WHERE work_order_id=? AND validation_status=?',[o.id,'pending']);
    if(executed?.technician_user_id===w.userId) {
      assert(w.role==='owner','Ejecutaste esta orden, así que no puedes validarla. Pide a otro responsable del laboratorio que lo haga.',403);
      selfValidation=required(p.selfValidationReason,'el motivo de la excepción (validas una ejecución hecha por ti)',500);
    }
  }
  const ts=now(), eventId=crypto.randomUUID(); const guarded=`EXISTS (SELECT 1 FROM audit_events WHERE id='${eventId}')`;
  const checklistResults=op==='complete'?normalizeResults(parseChecklist(o.checklist),p.checklistResults):[];
  // Falla: obligatoria al cerrar un hallazgo; en un preventivo solo si se marcó «Se encontró una falla».
  let failure:ReturnType<typeof readFailure>|null=null;
  if(op==='complete'&&(o.type==='incident'||checked(p.failureFound))) { try { failure=readFailure(p); } catch(e) { if(e instanceof ReliabilityError) throw new Problem(e.message); throw e; } }
  // Calibración o verificación: todo se valida antes de escribir nada.
  let calibration:ReturnType<typeof readCalibration>|null=null;
  if(op==='complete'&&o.preventive_plan_id) {
    const kindRow=await first('SELECT kind FROM preventive_plans WHERE id=?',[o.preventive_plan_id]);
    if(isCalibrationKind(kindRow?.kind)) calibration=readCalibration(kindRow.kind,p);
  }
  const previousExecution=['complete','return'].includes(op)?await first('SELECT performed_at,meter_value,technician_name,work_summary,parts_used,observations,validation_status FROM maintenance_executions WHERE work_order_id=?',[o.id]):null;
  const changes:D1PreparedStatement[]=[
    stmt('UPDATE work_orders SET status=?,assigned_user_id=?,block_reason=?,version=version+1,updated_at=? WHERE id=? AND laboratory_id=? AND version=? AND status=?',[target,assignee,reason,ts,o.id,w.laboratoryId,p.version,o.status]),
    stmt('INSERT INTO audit_events (id,organization_id,actor_user_id,entity_type,entity_id,action,occurred_at,payload) SELECT ?,?,?,?,?,?,?,? WHERE changes()=1',[eventId,w.organizationId,w.userId,'work_order',o.id,`order.${op}`,ts,JSON.stringify({from:o.status,to:target,reason,assignedUserId:assignee,previousExecution,...(selfValidation?{selfValidation}:{}),...(op==='complete'?{submission:{performedDay:text(p.performedDay),workSummary:text(p.workSummary,4000),technicianName:text(p.technicianName),partsUsed:text(p.partsUsed,1000),observations:text(p.observations,2000),meterValue:optionalNumber(p.meterValue),checklistResults}}:{}),...(failure?{failure:{mode:failure.mode,cause:failure.cause,downtimeHours:failure.downtimeHours}}:{}),...(calibration?{calibration:{kind:calibration.kind,result:calibration.result,certificate:calibration.certificate,provider:calibration.provider,points:calibration.points.length}}:{})})]),
  ];
  let noticeId:string|null=null;
  if(op==='assign'&&assigneeInfo&&assigneeInfo.notify_email&&assignee!==w.userId) {
    // El aviso se guarda en la misma operación que la asignación; el envío es aparte y nunca la bloquea.
    const asset=await first('SELECT code,name FROM assets WHERE id=?',[o.asset_id]); const by=await first('SELECT full_name FROM users WHERE id=?',[w.userId]);
    const message=assignmentMessage({labName:w.laboratoryName,name:assigneeInfo.full_name,orderCode:o.code,task:o.task,assetCode:asset?.code??'',assetName:asset?.name??'',dueAt:o.due_at,assignedBy:by?.full_name??'El responsable',appUrl:origin});
    noticeId=crypto.randomUUID();
    changes.push(stmt(`${NOTIFICATION_INSERT}SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${guarded}`,[noticeId,w.organizationId,w.laboratoryId,assignee,'assignment',assigneeInfo.email,message.subject,message.body,`assign:${o.id}:${assignee}:${o.version}`,'pending',0,'',ts]));
  }
  if(op==='complete') {
    const performedDay=validDay(p.performedDay); assert(performedDay && performedDay<=dayInZone() && performedDay>='2000-01-01','Fecha de ejecución inválida.');
    const plan=o.preventive_plan_id?await first('SELECT * FROM preventive_plans WHERE id=?',[o.preventive_plan_id]):null;
    const value=optionalNumber(p.meterValue);
    if(plan && plan.trigger_type!=='calendar') {
      assert(value!==null,'Indica la lectura durante el servicio.'); const meter=await first('SELECT * FROM meters WHERE asset_id=?',[o.asset_id]);
      assert(meter && value<=meter.current_value && value>=(plan.last_completed_usage??0),'Registra primero la lectura actual del equipo; la del servicio debe estar dentro del ciclo.');
    }
    const problems=checklistProblems(parseChecklist(o.checklist),checklistResults); assert(!problems.length,problems.join(' '));
    const evidenceCount=await first('SELECT COUNT(*) AS n FROM evidence WHERE work_order_id=? AND object_key IS NOT NULL',[o.id]);
    assert(Number(evidenceCount?.n)>0,'Adjunta una fotografía o informe antes de enviar a revisión.');
    if(failure) changes.push(stmt(`INSERT INTO failure_records (id,organization_id,laboratory_id,asset_id,work_order_id,failure_mode,cause,description,down_start,down_end,downtime_hours,affected_tests,affected_detail,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${guarded} ON CONFLICT(work_order_id) DO UPDATE SET failure_mode=excluded.failure_mode,cause=excluded.cause,description=excluded.description,down_start=excluded.down_start,down_end=excluded.down_end,downtime_hours=excluded.downtime_hours,affected_tests=excluded.affected_tests,affected_detail=excluded.affected_detail,updated_at=excluded.updated_at`,[crypto.randomUUID(),w.organizationId,w.laboratoryId,o.asset_id,o.id,failure.mode,failure.cause,failure.description,failure.downStart,failure.downEnd,failure.downtimeHours,failure.affectedTests?1:0,failure.affectedDetail,ts,ts]));
    // Si se corrige un preventivo y ya no se marca la falla, se quita la que se había registrado.
    else changes.push(stmt(`DELETE FROM failure_records WHERE work_order_id=? AND ${guarded}`,[o.id]));
    if(calibration) {
      const c=calibration;
      if(c.kind==='calibration') { const pdf=await first("SELECT COUNT(*) AS n FROM evidence WHERE work_order_id=? AND object_key IS NOT NULL AND media_type='application/pdf'",[o.id]); assert(Number(pdf?.n)>0,'Adjunta el certificado de calibración en PDF antes de enviar a revisión.'); }
      changes.push(stmt(`INSERT INTO calibration_records (id,organization_id,laboratory_id,asset_id,work_order_id,kind,provider,provider_accreditation,certificate_number,certificate_date,points,decision_rule,result,adjusted,impact_assessment,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${guarded} ON CONFLICT(work_order_id) DO UPDATE SET provider=excluded.provider,provider_accreditation=excluded.provider_accreditation,certificate_number=excluded.certificate_number,certificate_date=excluded.certificate_date,points=excluded.points,decision_rule=excluded.decision_rule,result=excluded.result,adjusted=excluded.adjusted,impact_assessment=excluded.impact_assessment,updated_at=excluded.updated_at`,[crypto.randomUUID(),w.organizationId,w.laboratoryId,o.asset_id,o.id,c.kind,c.provider,c.accreditation,c.certificate,c.certificateDate,JSON.stringify(c.points),DECISION_RULE,c.result,c.adjusted?1:0,c.impact,ts,ts]));
      // Resultado no conforme: el equipo sale de servicio en el mismo instante (ISO/IEC 17025, 6.4.9). Volver a ponerlo en servicio es una decisión del responsable.
      if(c.result==='non_conforming') {
        const asset=await first('SELECT availability FROM assets WHERE id=?',[o.asset_id]);
        if(asset?.availability!=='out_of_service') {
          const note=`Fuera de servicio automático: ${planKindLabel[c.kind].toLowerCase()} no conforme en la orden ${o.code}. Evaluación del impacto: ${c.impact}`.slice(0,1000);
          changes.push(
            stmt(`UPDATE assets SET availability='out_of_service',availability_note=?,version=version+1,updated_at=? WHERE id=? AND ${guarded}`,[note,ts,o.asset_id]),
            audit(w,'asset',o.asset_id,'asset.availability',{from:asset?.availability,to:'out_of_service',note,automatic:true,order:o.code},`WHERE ${guarded}`),
          );
        }
      }
    }
    changes.push(stmt(`INSERT INTO maintenance_executions (id,work_order_id,performed_at,meter_value,technician_user_id,technician_name,work_summary,parts_used,observations,source,resets_plan,validation_status,created_at,updated_at,checklist_results) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE ${guarded} ON CONFLICT(work_order_id) DO UPDATE SET performed_at=excluded.performed_at,meter_value=excluded.meter_value,technician_user_id=excluded.technician_user_id,technician_name=excluded.technician_name,work_summary=excluded.work_summary,parts_used=excluded.parts_used,observations=excluded.observations,source=excluded.source,resets_plan=excluded.resets_plan,checklist_results=excluded.checklist_results,validation_status='pending',updated_at=excluded.updated_at`,[crypto.randomUUID(),o.id,`${performedDay}T12:00:00-05:00`,value,w.userId,required(p.technicianName,'el ejecutor'),required(p.workSummary,'el trabajo realizado',4000),text(p.partsUsed,1000),text(p.observations,2000),'Archivos adjuntos a la orden',plan?1:0,'pending',ts,ts,JSON.stringify(checklistResults)]));
  }
  if(op==='return') changes.push(stmt(`UPDATE maintenance_executions SET validation_status='rejected',updated_at=? WHERE work_order_id=? AND ${guarded}`,[ts,o.id]));
  if(op==='validate') {
    const e=await first('SELECT * FROM maintenance_executions WHERE work_order_id=? AND validation_status=?',[o.id,'pending']); assert(e,'No hay ejecución pendiente de revisión.');
    changes.push(stmt(`UPDATE maintenance_executions SET validation_status='validated',validated_by_user_id=?,validated_at=?,updated_at=? WHERE id=? AND ${guarded}`,[w.userId,ts,ts,e.id]));
    if(o.preventive_plan_id) {
      const plan=await first('SELECT * FROM preventive_plans WHERE id=?',[o.preventive_plan_id]); assert(plan,'Plan no encontrado.');
      const performed=e.performed_at.slice(0,10);
      const schedule=calculatePreventiveSchedule({trigger:plan.trigger_type,intervalUsage:plan.interval_usage,intervalDays:plan.interval_days,lastCompletedUsage:e.meter_value,lastCompletedAt:performed});
      if(plan.schedule_basis==='fixed'&&plan.next_due_at) schedule.nextDueAt=nextFixedDate(plan.next_due_at,plan.interval_days,performed);
      // For a fixed calendar the next base preserves its anchor, not the late execution date.
      const baseDay=plan.schedule_basis==='fixed'&&schedule.nextDueAt?new Date(Date.parse(schedule.nextDueAt)-plan.interval_days*86400000).toISOString().slice(0,10):performed;
      changes.push(stmt(`UPDATE preventive_plans SET last_completed_usage=?,last_completed_at=?,next_due_usage=?,next_due_at=?,updated_at=? WHERE id=? AND ${guarded}`,[e.meter_value,baseDay,schedule.nextDueUsage,schedule.nextDueAt,ts,plan.id]));
    }
  }
  const result=await db().batch(changes); assert(result[0].meta.changes,'Otra persona actualizó esta orden. Actualiza y revisa antes de continuar.',409);
  if(noticeId) await deliverOne(noticeId).catch(e=>console.error('Aviso pendiente de envío',e));
  return Response.json({ok:true});
}

export async function evidenceGet(request:Request) {
  try {
    const {workspace:w}=await scope(); const url=new URL(request.url); const id=url.searchParams.get('id');
    if(id) {
      const e=await first('SELECT e.* FROM evidence e JOIN work_orders o ON o.id=e.work_order_id WHERE e.id=? AND o.laboratory_id=?',[id,w.laboratoryId]); assert(e,'Archivo no encontrado.',404);
      const obj=await env.BUCKET?.get(e.object_key); assert(obj,'Archivo no disponible.',404);
      return new Response(obj.body,{headers:{'Content-Type':e.media_type,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(e.file_name)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
    }
    const order=await first('SELECT id FROM work_orders WHERE id=? AND laboratory_id=?',[url.searchParams.get('order'),w.laboratoryId]); assert(order,'Orden no encontrada.',404);
    const files=await rows('SELECT id,file_name,size_bytes,created_at FROM evidence WHERE work_order_id=? ORDER BY created_at DESC',[order.id]);
    const events=await rows('SELECT a.action,a.occurred_at,a.payload,u.full_name FROM audit_events a LEFT JOIN users u ON u.id=a.actor_user_id WHERE a.organization_id=? AND a.entity_id=? ORDER BY a.occurred_at DESC LIMIT 30',[w.organizationId,order.id]);
    return Response.json({files,events},{headers:{'Cache-Control':'no-store'}});
  } catch(e) { return failure(e); }
}
export async function evidencePost(request:Request) {
  try {
    assert(hasValidOrigin(request),'Origen no permitido.',403); const {workspace:w}=await scope(); writer(w);
    assert(env.BUCKET,'Almacenamiento de archivos no disponible.',503);
    assert(Number(request.headers.get('content-length')??0)<=10_500_000,'El archivo supera 10 MB.',413);
    const form=await request.formData(); const file=form.get('file');
    assert(file instanceof File && file.size>0 && file.size<=10_000_000,'Adjunta un archivo de hasta 10 MB.');
    assert(['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type),'Formatos permitidos: JPG, PNG, WEBP y PDF.');
    const o=await first('SELECT * FROM work_orders WHERE id=? AND laboratory_id=?',[text(form.get('orderId')),w.laboratoryId]); assert(o,'Orden no encontrada.',404);
    assert(['open','assigned','in_progress','blocked'].includes(o.status),'No se pueden añadir archivos a una orden enviada a revisión.');
    if(w.role==='technician') assert(o.assigned_user_id===w.userId,'Solo puedes adjuntar a tus órdenes.',403);
    const id=crypto.randomUUID(), key=`${w.organizationId}/${id}`, name=file.name.replace(/[\r\n]/g,'').slice(0,180), ts=now();
    const buffer=await file.arrayBuffer(); const checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))).map(b=>b.toString(16).padStart(2,'0')).join('');
    await env.BUCKET.put(key,buffer,{httpMetadata:{contentType:file.type}});
    try {
      const result=await db().batch([
        stmt(`INSERT INTO evidence (id,organization_id,work_order_id,asset_id,object_key,file_name,media_type,size_bytes,checksum,uploaded_by_user_id,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM work_orders WHERE id=? AND version=? AND status IN ('open','assigned','in_progress','blocked'))`,[id,w.organizationId,o.id,o.asset_id,key,name,file.type,file.size,checksum,w.userId,ts,o.id,o.version]),
        audit(w,'work_order',o.id,'evidence.added',{name,checksum},'WHERE changes()=1'),
      ]); assert(result[0].meta.changes,'La orden cambió. Vuelve a adjuntar tras actualizar.',409);
    } catch(e) { await env.BUCKET.delete(key); throw e; }
    return Response.json({ok:true});
  } catch(e) { return failure(e); }
}

