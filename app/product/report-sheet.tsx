'use client';
/* Reportes para auditoría: documentos listos para imprimir o guardar como PDF. Ver docs/product/REPORTES.md. */
/* oxlint-disable next/no-img-element */
import { useEffect, useState, type ReactNode } from 'react';
import { planKindLabel, resultLabel, pointConforms, type PlanKind, type CalibrationResult } from '@/lib/calibration';
import { workOrderStatusLabel, type WorkOrderStatus } from '@/lib/work-order-lifecycle';
import { PrintBar } from './print-bar';
import { FAILURE_CAUSES, FAILURE_MODES, criticalityLabel, type Criticality } from '@/lib/reliability';
import { dec } from '@/lib/format';
import styles from './life-sheet.module.css';

// Datos de la API con forma variable según el reporte.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;

const availabilityLabel: Record<string, string> = { available: 'Disponible', out_of_service: 'Fuera de servicio', pending_review: 'Pendiente de revisión' };
const day = (v: string | null | undefined) => (v ? new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const dayTime = (v: string) => new Date(v).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const monthName = (m: string) => { const t = new Date(`${m}-15T12:00:00`).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };
const kindText = (k: string | null | undefined) => (k && k !== 'maintenance' ? planKindLabel[k as PlanKind] : 'Mantenimiento');

function Figures({ items }: { items: [string, ReactNode, boolean?][] }) {
  return <div className={styles.figures}>{items.map(([label, value, alert]) => <div key={label} data-alert={alert || undefined}><strong>{value}</strong><span>{label}</span></div>)}</div>;
}
function Empty({ children }: { children: ReactNode }) { return <p className={styles.note}>{children}</p>; }

function Inventory({ d }: { d: Obj }) {
  const s = d.summary;
  return <>
    <Figures items={[['Equipos en el reporte', s.total], ['Activos', s.active], ['Fuera de servicio', s.outOfService, s.outOfService > 0], ['Activos sin plan de mantenimiento', s.withoutMaintenancePlan, s.withoutMaintenancePlan > 0], ['Bajo control metrológico', s.underControl], ['Con calibración al día', `${s.calibrationCurrent} de ${s.underControl}`, s.calibrationCurrent < s.underControl]]} />
    <h2>Listado de equipos</h2>
    {d.assets.length === 0 ? <Empty>No hay equipos con estos filtros.</Empty> : <table className={styles.table}>
      <thead><tr><th>Código</th><th>Crit.</th><th>Equipo</th><th>Ubicación</th><th>Fabricante · modelo · serie</th><th>Disponibilidad</th><th>Próximo mantenimiento</th><th>Calibración</th><th>Última intervención validada</th></tr></thead>
      <tbody>{(d.assets as Obj[]).map(a => <tr key={a.id} data-fail={a.availability === 'out_of_service' || ['overdue', 'non_conforming'].includes(a.calibration?.status)}>
        <td><b>{a.code}</b>{a.status !== 'active' && <small>Desactivado</small>}</td><td>{a.criticality ?? '—'}</td>
        <td>{a.name}<small>{a.type}</small></td><td>{a.location || '—'}</td>
        <td>{[a.manufacturer, a.model].filter(Boolean).join(' · ') || '—'}<small>Serie: {a.serial || '—'}</small></td>
        <td>{availabilityLabel[a.availability] ?? a.availability}</td>
        <td>{a.maintenancePlans ? day(a.nextMaintenance) : 'Sin plan'}</td>
        <td>{a.calibration && a.calibration.status !== 'none' ? <>{a.calibration.label}{a.calibration.nextDue && <small>Próxima: {day(a.calibration.nextDue)}</small>}</> : 'No requiere'}</td>
        <td>{day(a.lastValidated)}</td>
      </tr>)}</tbody>
    </table>}
  </>;
}

function ScheduleRows({ entries, overdue = false }: { entries: Obj[]; overdue?: boolean }) {
  return <table className={styles.table}>
    <thead><tr><th>Fecha</th><th>Equipo</th><th>Tarea</th><th>Tipo</th><th>Ubicación</th><th>Nota</th></tr></thead>
    <tbody>{entries.map((e, i) => <tr key={`${e.planId}-${e.day}-${i}`} data-fail={overdue}>
      <td>{day(e.day)}</td><td><b>{e.assetCode}</b><small>{e.assetName}</small></td><td>{e.title}</td><td>{kindText(e.kind)}</td><td>{e.location || '—'}</td>
      <td>{overdue ? 'Vencido' : e.projected ? 'Proyectada' : 'Vencimiento registrado'}{e.alsoByUsage && <small>O antes, si se alcanza la meta de uso</small>}</td>
    </tr>)}</tbody>
  </table>;
}

function Schedule({ d, f }: { d: Obj; f: Obj }) {
  return <>
    <Figures items={[['Trabajos programados', d.total], ['Vencidos al día de hoy', d.overdue.length, d.overdue.length > 0], ['Planes por uso', d.byUsage.length], ['Planes sin fecha base', d.noDate.length, d.noDate.length > 0]]} />
    <p className={styles.note}>La primera fecha de cada plan es su vencimiento registrado. Las siguientes («Proyectada») suponen que cada trabajo se hace a tiempo: si un trabajo se retrasa, las fechas siguientes se mueven. Período: {f.months} meses.</p>
    {d.overdue.length > 0 && <><h2>Vencidos al día de hoy</h2><ScheduleRows entries={d.overdue} overdue /></>}
    {d.months.length === 0 ? <Empty>No hay vencimientos en el período.</Empty> : (d.months as Obj[]).map(m => <section key={m.month}>
      <h2 className={styles.month}>{monthName(m.month)} <small>({m.entries.length})</small></h2>
      <ScheduleRows entries={m.entries} />
    </section>)}
    {d.byUsage.length > 0 && <><h2>Planes por horas o ciclos (sin fecha)</h2><table className={styles.table}>
      <thead><tr><th>Equipo</th><th>Tarea</th><th>Tipo</th><th>Meta</th><th>Lectura actual</th><th>Faltan</th></tr></thead>
      <tbody>{(d.byUsage as Obj[]).map(p => <tr key={p.id} data-fail={p.remaining !== null && p.remaining <= 0}><td><b>{p.asset_code}</b><small>{p.asset_name}</small></td><td>{p.title}</td><td>{kindText(p.kind)}</td><td>{dec(p.next_due_usage)} {p.unit}</td><td>{dec(p.current_value)} {p.unit}</td><td>{p.remaining === null ? 'Sin datos' : p.remaining <= 0 ? 'Vencido' : `${dec(p.remaining)} ${p.unit ?? ''}`}</td></tr>)}</tbody>
    </table></>}
    {d.noDate.length > 0 && <><h2>Planes sin fecha base</h2><p className={styles.note}>No se puede programar lo que no tiene fecha del último servicio. Regístrala en Planificación.</p><table className={styles.table}>
      <thead><tr><th>Equipo</th><th>Tarea</th><th>Tipo</th><th>Frecuencia</th></tr></thead>
      <tbody>{(d.noDate as Obj[]).map(p => <tr key={p.id}><td><b>{p.asset_code}</b><small>{p.asset_name}</small></td><td>{p.title}</td><td>{kindText(p.kind)}</td><td>{p.interval_days ? `Cada ${p.interval_days} días` : '—'}</td></tr>)}</tbody>
    </table></>}
  </>;
}

function Compliance({ d, formulas }: { d: Obj; formulas: Obj }) {
  const i = d.indicators, c = d.calibration;
  return <>
    <Figures items={[
      ['Terminados a tiempo', i.onTime.percent === null ? '—' : `${dec(i.onTime.percent)} %`, i.onTime.percent !== null && i.onTime.percent < 90],
      ['Pendientes hoy', i.pending], ['Vencidos hoy', i.overdue, i.overdue > 0], ['Por validar', i.review],
      ['Planes vencidos sin orden', i.plansWithoutOrder, i.plansWithoutOrder > 0], ['Calibración al día', c.percent === null ? '—' : `${dec(c.percent)} %`, c.percent !== null && c.percent < 100],
    ]} />
    <dl className={styles.grid}>
      <div><dt>Validadas con fecha o meta</dt><dd>{i.onTime.withDeadline} ({i.onTime.onTime} a tiempo, {i.onTime.late} tarde)</dd></div>
      <div><dt>Trabajo acumulado</dt><dd>{i.backlog.total}{i.backlog.total ? ` · edad promedio ${dec(i.backlog.averageAge)} días, la más antigua ${i.backlog.oldest}` : ''}</dd></div>
      <div><dt>Creadas en el período</dt><dd>{i.backlog.created}</dd></div>
      <div><dt>Cerradas en el período</dt><dd>{i.backlog.closed} (neto {i.backlog.net > 0 ? `+${i.backlog.net}` : i.backlog.net})</dd></div>
      <div><dt>Equipos bajo control metrológico</dt><dd>{c.current} de {c.total} con la calibración al día</dd></div>
    </dl>
    <h2>Trabajos validados en el período ({d.validated.length})</h2>
    {d.validated.length === 0 ? <Empty>No hay trabajos validados en el período.</Empty> : <table className={styles.table}>
      <thead><tr><th>Orden</th><th>Equipo</th><th>Tarea</th><th>Fecha límite</th><th>Ejecutada</th><th>A tiempo</th><th>Ejecutó</th><th>Validó</th></tr></thead>
      <tbody>{(d.validated as Obj[]).map(o => <tr key={o.code} data-fail={o.onTime === false}>
        <td>{o.code}<small>{o.type === 'incident' ? 'Hallazgo' : kindText(o.plan_kind)}</small></td><td><b>{o.asset_code}</b><small>{o.asset_name}</small></td><td>{o.task}</td>
        <td>{o.due_at ? day(o.due_at) : o.due_meter_value !== null ? `${o.due_meter_value} (uso)` : '—'}</td><td>{day(o.performed_at)}</td>
        <td>{o.onTime === null ? 'Sin fecha' : o.onTime ? 'Sí' : 'No'}</td><td>{o.technician_name || '—'}</td><td>{o.validated_by || '—'}<small>{day(o.validated_at)}</small></td>
      </tr>)}</tbody>
    </table>}
    <h2>Órdenes vencidas al día de hoy ({d.overdue.length})</h2>
    {d.overdue.length === 0 ? <Empty>No hay órdenes vencidas.</Empty> : <table className={styles.table}>
      <thead><tr><th>Orden</th><th>Equipo</th><th>Tarea</th><th>Estado</th><th>Fecha límite</th><th>Responsable</th></tr></thead>
      <tbody>{(d.overdue as Obj[]).map(o => <tr key={o.code} data-fail><td>{o.code}</td><td><b>{o.asset_code}</b><small>{o.asset_name}</small></td><td>{o.task}</td><td>{workOrderStatusLabel(o.status as WorkOrderStatus)}</td><td>{o.due_at ? day(o.due_at) : `${o.due_meter_value} (uso)`}</td><td>{o.assigned_name || 'Sin asignar'}</td></tr>)}</tbody>
    </table>}
    <h2>Cómo se calcula cada número</h2>
    <dl className={styles.formulas}>
      {([['Terminados a tiempo', 'onTime'], ['Pendientes', 'pending'], ['Vencidos', 'overdue'], ['Por validar', 'review'], ['Planes vencidos sin orden', 'plansWithoutOrder'], ['Trabajo acumulado', 'backlog'], ['Calibración al día', 'calibration']] as [string, string][]).map(([label, key]) => <div key={key}><dt>{label}</dt><dd>{formulas[key]}</dd></div>)}
    </dl>
  </>;
}

function Calibrations({ d, rule }: { d: Obj; rule: string }) {
  const s = d.summary;
  return <>
    <Figures items={[['Registros en el período', s.records], ['Conformes', s.conforming], ['No conformes', s.nonConforming, s.nonConforming > 0], ['Equipos bajo control', s.underControl], ['Con calibración al día', `${s.current} de ${s.underControl}`, s.current < s.underControl]]} />
    <h2>Estado metrológico de los equipos</h2>
    {d.equipment.length === 0 ? <Empty>Ningún equipo con estos filtros está marcado como sujeto a calibración.</Empty> : <table className={styles.table}>
      <thead><tr><th>Equipo</th><th>Ubicación</th><th>Estado</th><th>Próximo vencimiento</th><th>Disponibilidad</th><th>Evaluación del impacto (si no conforme)</th></tr></thead>
      <tbody>{(d.equipment as Obj[]).map(e => <tr key={e.id} data-fail={['overdue', 'non_conforming', 'no_plan'].includes(e.calibration.status)}>
        <td><b>{e.code}</b><small>{e.name}</small></td><td>{e.location || '—'}</td><td>{e.calibration.label}</td><td>{day(e.calibration.nextDue)}</td><td>{availabilityLabel[e.availability] ?? e.availability}</td>
        <td>{e.impact ? <>{e.impact.impact_assessment}<small>{e.impact.order_code}{e.impact.certificate_number ? ` · certificado ${e.impact.certificate_number}` : ''}</small></> : '—'}</td>
      </tr>)}</tbody>
    </table>}
    <h2>Certificados y verificaciones registrados ({d.records.length})</h2>
    <p className={styles.note}>Regla de decisión: {rule}</p>
    {d.records.length === 0 ? <Empty>No hay calibraciones ni verificaciones registradas en el período.</Empty> : <table className={styles.table}>
      <thead><tr><th>Fecha</th><th>Equipo</th><th>Tipo</th><th>Certificado</th><th>Proveedor</th><th>Puntos</th><th>Resultado</th><th>Validación</th></tr></thead>
      <tbody>{(d.records as Obj[]).map(r => {
        let points: Obj[] = []; try { points = JSON.parse(r.points ?? '[]') as Obj[]; } catch { points = []; }
        const out = points.filter(p => !pointConforms({ error: Number(p.error), uncertainty: Number(p.uncertainty), tolerance: Number(p.tolerance) })).length;
        return <tr key={r.id} data-fail={r.result === 'non_conforming'}>
          <td>{day(r.certificate_date ?? r.performed_at)}</td><td><b>{r.asset_code}</b><small>{r.asset_name}</small></td><td>{planKindLabel[r.kind as PlanKind]}<small>{r.order_code}</small></td>
          <td>{r.certificate_number || '—'}{r.adjusted ? <small>Equipo ajustado</small> : null}</td><td>{r.provider || 'Interno'}{r.provider_accreditation && <small>{r.provider_accreditation}</small>}</td>
          <td>{points.length ? `${points.length}${out ? ` (${out} fuera)` : ''}` : 'Cualitativa'}</td><td>{resultLabel[r.result as CalibrationResult]}</td>
          <td>{r.validation_status === 'validated' ? <>{r.validated_by}<small>{day(r.validated_at)}</small></> : 'Pendiente'}</td>
        </tr>;
      })}</tbody>
    </table>}
  </>;
}

function Reliability({ d, formulas, rule }: { d: Obj; formulas: Obj; rule: string }) {
  const s = d.summary, c = d.criticality;
  return <>
    <Figures items={[['Fallas', s.failures, s.failures > 0], ['Tiempo medio entre fallas', s.mtbfDays === null ? '—' : `${dec(s.mtbfDays)} d`], ['Tiempo medio de reparación', s.mttrHours === null ? '—' : `${dec(s.mttrHours)} h`], ['Disponibilidad', s.availability === null ? '—' : `${dec(s.availability)} %`], ['Horas de parada', dec(s.downtimeHours)], ['Equipos A / B / C', `${c.A} / ${c.B} / ${c.C}`], ['Sin calificar', c.none, c.none > 0]]} />
    <h2>Equipos con fallas</h2>
    {s.byAsset.length === 0 ? <Empty>No se registraron fallas en el período.</Empty> : <table className={styles.table}>
      <thead><tr><th>Equipo</th><th>Criticidad</th><th>Fallas</th><th>Horas de parada</th><th>Tiempo medio entre fallas</th></tr></thead>
      <tbody>{(s.byAsset as Obj[]).map(a => <tr key={a.assetId} data-fail={a.criticality === 'A'}><td><b>{a.code}</b><small>{a.name}</small></td><td>{a.criticality ? criticalityLabel[a.criticality as Criticality] : 'Sin calificar'}</td><td>{a.failures}</td><td>{dec(a.downtimeHours)}</td><td>{dec(a.mtbfDays)} días</td></tr>)}</tbody>
    </table>}
    {s.byMode.length > 0 && <div className={styles.twoCols}>
      <section><h2>Por modo de falla</h2><table className={styles.table}><thead><tr><th>Modo</th><th>Fallas</th></tr></thead><tbody>{(s.byMode as Obj[]).map(m => <tr key={m.mode}><td>{m.label}</td><td>{m.failures}</td></tr>)}</tbody></table></section>
      <section><h2>Por causa</h2><table className={styles.table}><thead><tr><th>Causa</th><th>Fallas</th></tr></thead><tbody>{(d.byCause as Obj[]).map(m => <tr key={m.cause}><td>{FAILURE_CAUSES[m.cause as keyof typeof FAILURE_CAUSES] ?? m.cause}</td><td>{m.failures}</td></tr>)}</tbody></table></section>
    </div>}
    {d.failures.length > 0 && <><h2>Detalle de las fallas ({d.failures.length})</h2><table className={styles.table}>
      <thead><tr><th>Fecha</th><th>Equipo</th><th>Orden</th><th>Modo · causa</th><th>Parada</th><th>Afectó ensayos</th><th>Validación</th></tr></thead>
      <tbody>{(d.failures as Obj[]).map(x => <tr key={x.id} data-fail={Boolean(x.affected_tests)}>
        <td>{day(x.performed_at)}</td><td><b>{x.asset_code}</b><small>{x.asset_name}</small></td><td>{x.order_code}</td>
        <td>{FAILURE_MODES[x.failure_mode as keyof typeof FAILURE_MODES] ?? x.failure_mode}<small>{FAILURE_CAUSES[x.cause as keyof typeof FAILURE_CAUSES] ?? x.cause}{x.description ? ` · ${x.description}` : ''}</small></td>
        <td>{typeof x.downtime_hours === 'number' ? `${dec(x.downtime_hours)} h` : x.down_start ? 'Sigue parado' : '—'}</td><td>{x.affected_tests ? x.affected_detail : 'No'}</td><td>{x.validation_status === 'validated' ? 'Validada' : 'Pendiente'}</td>
      </tr>)}</tbody>
    </table></>}
    {d.unratedCritical.length > 0 && <><h2>Equipos sin calificar criticidad ({d.unratedCritical.length})</h2><p className={styles.note}>{(d.unratedCritical as Obj[]).map(a => `${a.code} · ${a.name}`).join('; ')}</p></>}
    <h2>Cómo se calcula cada número</h2>
    <dl className={styles.formulas}>
      {([['Fallas', 'failures'], ['Tiempo medio entre fallas', 'mtbf'], ['Tiempo medio de reparación', 'mttr'], ['Disponibilidad', 'availability']] as [string, string][]).map(([label, key]) => <div key={key}><dt>{label}</dt><dd>{formulas[key]}</dd></div>)}
      <div><dt>Criticidad</dt><dd>{rule}</dd></div>
    </dl>
  </>;
}

export function ReportSheet({ query }: { query: string }) {
  const [data, setData] = useState<Obj | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    fetch(`/api/product/workspace?${query}`, { cache: 'no-store' })
      .then(async r => { const b = (await r.json()) as Obj; if (!r.ok) throw new Error(b.error ?? 'No se pudo generar el reporte.'); return b; })
      .then(b => { if (live) setData(b); })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [query]);

  if (error) return <main className={styles.page}><p className={styles.error} role="alert">{error}</p></main>;
  if (!data) return <main className={styles.page}><p>Preparando el reporte…</p></main>;
  const f = data.filters as Obj;
  const scope = [f.location ? `Ubicación: ${f.location}` : 'Todas las ubicaciones', f.assetType ? `Tipo: ${f.assetType}` : 'Todos los tipos', f.inactive ? 'Incluye equipos desactivados' : ''].filter(Boolean).join(' · ');
  const period = data.type === 'inventory' ? `Estado al ${day(f.to)}` : data.type === 'schedule' ? `Del ${day(f.from)} al ${day(f.to)}` : `Del ${day(f.from)} al ${day(f.to)} (${f.days} días)`;
  return <main className={styles.page} data-wide={data.type !== 'schedule' || undefined}>
    <PrintBar landscape={data.type === 'inventory' || data.type === 'compliance' || data.type === 'calibrations'} footer={[`Mantis-IA · ${data.laboratory}`, data.title, `Generado el ${dayTime(data.generatedAt)}`]} />
    <header className={styles.head}>
      <img src="/brand/simbolo-96.png" alt="" width={44} height={44} />
      <div><h1>{data.title}</h1><p>{data.organization} · {data.laboratory}</p></div>
    </header>
    <p className={styles.scope}><b>{period}</b> · {scope}</p>
    {data.type === 'inventory' && <Inventory d={data.data} />}
    {data.type === 'schedule' && <Schedule d={data.data} f={f} />}
    {data.type === 'compliance' && <Compliance d={data.data} formulas={data.formulas} />}
    {data.type === 'calibrations' && <Calibrations d={data.data} rule={data.decisionRule} />}
    {data.type === 'reliability' && <Reliability d={data.data} formulas={data.formulas} rule={data.criticalityRule} />}
    <footer className={styles.foot}>
      Reporte generado por Mantis-IA el {dayTime(data.generatedAt)} por {data.generatedBy} (hora de {data.timezone}). Refleja los registros del sistema en ese momento.
      La generación de este reporte quedó registrada en el historial del laboratorio con sus filtros.
    </footer>
  </main>;
}
