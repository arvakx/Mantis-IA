'use client';
/* Hoja de vida de un equipo: todo lo registrado en un documento listo para imprimir o guardar como PDF. */
/* oxlint-disable next/no-img-element */
import { useEffect, useState } from 'react';
import { describeEvent } from '@/lib/activity-text';
import { normalizeResults, parseChecklist } from '@/lib/plan-versioning';
import { workOrderStatusLabel, type WorkOrderStatus } from '@/lib/work-order-lifecycle';
import { isCalibrationKind, planKindLabel, resultLabel, pointConforms, DECISION_RULE, type PlanKind, type CalibrationResult } from '@/lib/calibration';
import { PrintBar } from './print-bar';
import { CRITERIA, FAILURE_CAUSES, FAILURE_MODES, criticalityLabel, type Criticality } from '@/lib/reliability';
import { dec } from '@/lib/format';
import styles from './life-sheet.module.css';

// Datos de la API con forma variable según la vista.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;

const triggerLabel: Record<string, string> = { calendar: 'Por calendario', usage: 'Por uso', whichever_first: 'Lo que ocurra primero' };
const availabilityLabel: Record<string, string> = { available: 'Disponible', out_of_service: 'Fuera de servicio', pending_review: 'Pendiente de revisión' };
const answerLabel: Record<string, string> = { pass: 'Cumple', fail: 'No cumple', na: 'No aplica' };
const day = (v: string | null | undefined) => (v ? new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const dayTime = (v: string) => new Date(v).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const kb = (n: number | null) => (n ? `${Math.max(1, Math.round(n / 1024))} KB` : '');

function Interval({ plan }: { plan: Obj }) {
  const parts = [plan.interval_days ? `cada ${plan.interval_days} días` : '', plan.interval_usage ? `cada ${plan.interval_usage} de uso` : ''].filter(Boolean);
  return <>{triggerLabel[plan.trigger_type] ?? plan.trigger_type}{parts.length ? ` · ${parts.join(' o ')}` : ''}</>;
}

function Checklist({ order }: { order: Obj }) {
  const steps = parseChecklist(order.checklist);
  if (steps.length === 0) return null;
  const answers = normalizeResults(steps, (() => { try { return JSON.parse(order.checklist_results ?? '[]') as unknown; } catch { return []; } })());
  return <table className={styles.table}>
    <thead><tr><th>Paso de la lista de verificación</th><th>Resultado</th><th>Nota</th></tr></thead>
    <tbody>{steps.map((s, i) => {
      const r = answers[i];
      const shown = r.result === 'na' ? 'No aplica' : s.kind === 'check' ? (answerLabel[r.result] ?? 'Sin responder') : r.value ? `${r.value}${s.unit ? ` ${s.unit}` : ''}` : 'Sin responder';
      return <tr key={s.id} data-fail={r.result === 'fail'}><td>{i + 1}. {s.text}</td><td>{shown}</td><td>{r.note}</td></tr>;
    })}</tbody>
  </table>;
}

export function LifeSheet({ assetId }: { assetId: string }) {
  const [data, setData] = useState<Obj | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    fetch(`/api/product/workspace?lifesheet=${encodeURIComponent(assetId)}`, { cache: 'no-store' })
      .then(async r => { const b = (await r.json()) as Obj; if (!r.ok) throw new Error(b.error ?? 'No se pudo cargar la hoja de vida.'); return b; })
      .then(b => { if (live) setData(b); })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [assetId]);

  if (error) return <main className={styles.page}><p className={styles.error} role="alert">{error}</p></main>;
  if (!data) return <main className={styles.page}><p>Preparando la hoja de vida…</p></main>;
  const e = data.equipment as Obj;
  const files = (id: string) => (data.evidence as Obj[]).filter(f => f.work_order_id === id);
  return <main className={styles.page}>
    <PrintBar footer={[`Mantis-IA · ${data.laboratory}`, `Hoja de vida ${e.code}`, `Generada el ${dayTime(data.generatedAt)}`]} />

    <header className={styles.head}>
      <img src="/brand/simbolo-96.png" alt="" width={44} height={44} />
      <div><h1>Hoja de vida del equipo</h1><p>{data.organization} · {data.laboratory}</p></div>
      <div className={styles.code}>{e.code}</div>
    </header>

    <section>
      <h2>Identificación</h2>
      <dl className={styles.grid}>
        <div><dt>Equipo</dt><dd>{e.name}</dd></div><div><dt>Tipo</dt><dd>{e.type}</dd></div>
        <div><dt>Fabricante</dt><dd>{e.manufacturer || '—'}</dd></div><div><dt>Modelo</dt><dd>{e.model || '—'}</dd></div>
        <div><dt>Número de serie</dt><dd>{e.serial_number || '—'}</dd></div><div><dt>Ubicación</dt><dd>{e.location || '—'}</dd></div>
        <div><dt>Estado en el inventario</dt><dd>{e.status === 'active' ? 'Activo' : 'Desactivado'}</dd></div>
        <div><dt>Disponibilidad</dt><dd>{availabilityLabel[e.availability] ?? e.availability}{e.availability_note ? ` — ${e.availability_note}` : ''}</dd></div>
        <div><dt>Contador</dt><dd>{e.meter_id ? `${dec(e.current_value)} ${e.unit} (lectura del ${day(e.last_reading_at)})` : 'No utiliza contador'}</dd></div>
        <div><dt>Fuente de la identificación</dt><dd>{e.source || '—'}</dd></div>
        <div><dt>Criticidad</dt><dd>{e.criticality ? <>{criticalityLabel[e.criticality as Criticality]} ({(() => { try { const sc = JSON.parse(e.criticality_scores || '{}'); return CRITERIA.map(c => `${c.label.split(' ')[0].toLowerCase()} ${sc[c.key]}`).join(', '); } catch { return ''; } })()}){e.criticality_note ? ` — ${e.criticality_note}` : ''}</> : 'Sin calificar'}</dd></div>
        <div><dt>Control metrológico</dt><dd>{data.calibration && data.calibration.status !== 'none' ? `${data.calibration.label}${data.calibration.nextDue ? ` · próxima: ${day(data.calibration.nextDue)}` : ''}` : 'No requiere calibración'}</dd></div>
      </dl>
    </section>

    <section>
      <h2>Planes de mantenimiento y calibración</h2>
      {data.plans.length === 0 ? <p>Este equipo no tiene planes registrados. Eso no significa que esté al día.</p> : <table className={styles.table}>
        <thead><tr><th>Tarea</th><th>Criterio</th><th>Versión vigente</th><th>Último servicio</th><th>Próximo vencimiento</th><th>Estado</th></tr></thead>
        <tbody>{(data.plans as Obj[]).map(p => <tr key={p.id}>
          <td><strong>{isCalibrationKind(p.kind) ? `${planKindLabel[p.kind as PlanKind]}: ` : ''}{p.title}</strong><small>Fuente: {p.source || '—'}</small></td>
          <td><Interval plan={p} /></td><td>v{p.current_version}</td>
          <td>{day(p.last_completed_at)}{p.last_completed_usage !== null ? ` · ${p.last_completed_usage}` : ''}</td>
          <td>{day(p.next_due_at)}{p.next_due_usage !== null ? ` · ${dec(p.next_due_usage)}` : ''}</td>
          <td>{p.active ? 'Activo' : 'Desactivado'}</td>
        </tr>)}</tbody>
      </table>}
    </section>

    {data.calibrations.length > 0 && <section>
      <h2>Calibraciones y verificaciones</h2>
      <p className={styles.note}>Regla de decisión: {data.decisionRule || DECISION_RULE}</p>
      {(data.calibrations as Obj[]).map(c => {
        let points: Obj[] = []; try { points = JSON.parse(c.points ?? '[]') as Obj[]; } catch { points = []; }
        return <article key={c.id} className={styles.order}>
          <header>
            <strong>{planKindLabel[c.kind as PlanKind]} · {resultLabel[c.result as CalibrationResult]}</strong>
            <span>{c.order_code} · {c.validation_status === 'validated' ? `Validada por ${c.validated_by ?? '—'} el ${day(c.validated_at)}` : 'Pendiente de validación'}</span>
          </header>
          <dl className={styles.grid}>
            <div><dt>Certificado</dt><dd>{c.certificate_number || '—'} · {day(c.certificate_date ?? c.performed_at)}</dd></div>
            <div><dt>Proveedor</dt><dd>{c.provider || 'Interno'}{c.provider_accreditation ? ` (${c.provider_accreditation})` : ''}</dd></div>
            <div><dt>Registró</dt><dd>{c.technician_name || '—'}</dd></div>
            <div><dt>Ajuste</dt><dd>{c.adjusted ? 'El equipo fue ajustado' : 'Sin ajuste'}</dd></div>
          </dl>
          {points.length > 0 && <table className={styles.table}>
            <thead><tr><th>Punto</th><th>Nominal</th><th>Error</th><th>U</th><th>Tolerancia</th><th>Resultado</th></tr></thead>
            <tbody>{points.map((pt, i) => { const ok = pointConforms({ error: Number(pt.error), uncertainty: Number(pt.uncertainty), tolerance: Number(pt.tolerance) });
              return <tr key={i} data-fail={!ok}><td>{pt.label || `Punto ${i + 1}`}</td><td>{dec(pt.nominal)}{pt.unit ? ` ${pt.unit}` : ''}</td><td>{dec(pt.error)}</td><td>{dec(pt.uncertainty)}</td><td>±{dec(pt.tolerance)}</td><td>{ok ? 'Conforme' : 'No conforme'}</td></tr>; })}</tbody>
          </table>}
          {c.impact_assessment && <p><b>Evaluación del impacto:</b> {c.impact_assessment}</p>}
        </article>;
      })}
    </section>}

    {data.failures.length > 0 && <section>
      <h2>Fallas registradas ({data.failures.length})</h2>
      <table className={styles.table}>
        <thead><tr><th>Fecha</th><th>Orden</th><th>Modo de falla</th><th>Causa</th><th>Parada</th><th>Afectó ensayos</th></tr></thead>
        <tbody>{(data.failures as Obj[]).map(f => <tr key={f.id} data-fail={Boolean(f.affected_tests)}>
          <td>{day(f.performed_at)}</td><td>{f.order_code}{f.validation_status !== 'validated' && <small>Pendiente de validación</small>}</td>
          <td>{FAILURE_MODES[f.failure_mode as keyof typeof FAILURE_MODES] ?? f.failure_mode}{f.description && <small>{f.description}</small>}</td>
          <td>{FAILURE_CAUSES[f.cause as keyof typeof FAILURE_CAUSES] ?? f.cause}</td>
          <td>{typeof f.downtime_hours === 'number' ? `${dec(f.downtime_hours)} h` : f.down_start ? 'Sigue parado' : '—'}</td>
          <td>{f.affected_tests ? f.affected_detail : 'No'}</td>
        </tr>)}</tbody>
      </table>
    </section>}

    <section>
      <h2>Historial de intervenciones</h2>
      {data.orders.length === 0 ? <p>Todavía no hay intervenciones registradas.</p> : (data.orders as Obj[]).map(o => <article key={o.id} className={styles.order}>
        <header>
          <strong>{o.task}</strong>
          <span>{o.code} · {o.type === 'incident' ? 'Hallazgo' : isCalibrationKind(o.plan_kind) ? planKindLabel[o.plan_kind as PlanKind] : 'Preventivo'}{o.plan_version ? ` · plan v${o.plan_version}` : ''} · <b>{workOrderStatusLabel(o.status as WorkOrderStatus)}</b></span>
        </header>
        <dl className={styles.grid}>
          <div><dt>Fecha de ejecución</dt><dd>{o.performed_at ? day(o.performed_at) : 'Sin ejecutar'}</dd></div>
          <div><dt>Ejecutó</dt><dd>{o.technician_name || '—'}</dd></div>
          <div><dt>Validó</dt><dd>{o.validated_by ? `${o.validated_by} · ${day(o.validated_at)}` : o.validation_status === 'pending' ? 'Pendiente de validación' : '—'}</dd></div>
          {o.meter_value !== null && <div><dt>Lectura en el servicio</dt><dd>{o.meter_value}</dd></div>}
        </dl>
        {o.work_summary && <p><b>Trabajo realizado:</b> {o.work_summary}</p>}
        {o.parts_used && <p><b>Repuestos o insumos:</b> {o.parts_used}</p>}
        {o.observations && <p><b>Hallazgos pendientes:</b> {o.observations}</p>}
        {o.block_reason && <p><b>Motivo registrado:</b> {o.block_reason}</p>}
        <Checklist order={o} />
        {files(o.id).length > 0 && <p><b>Evidencias adjuntas:</b> {files(o.id).map(f => `${f.file_name} (${kb(f.size_bytes)}${f.checksum ? `, huella ${String(f.checksum).slice(0, 10)}` : ''})`).join('; ')}</p>}
      </article>)}
    </section>

    {data.readings.length > 0 && <section>
      <h2>Últimas lecturas del contador</h2>
      <table className={styles.table}><thead><tr><th>Fecha</th><th>Lectura</th><th>Observación</th></tr></thead>
        <tbody>{(data.readings as Obj[]).map((r, i) => <tr key={i}><td>{dayTime(r.recorded_at)}</td><td>{r.value} {e.unit}</td><td>{r.note}</td></tr>)}</tbody></table>
    </section>}

    <section>
      <h2>Cambios y decisiones sobre el equipo</h2>
      {data.events.length === 0 ? <p>Sin registros.</p> : <ul className={styles.events}>{(data.events as Obj[]).map((ev, i) => <li key={i}><span>{dayTime(ev.occurred_at)}</span> {describeEvent(ev.action, ev.payload)}</li>)}</ul>}
    </section>

    <footer className={styles.foot}>
      Documento generado por Mantis-IA el {dayTime(data.generatedAt)} por {data.generatedBy}. Refleja los registros del sistema en ese momento:
      cada intervención conserva quién la ejecutó, quién la validó, con qué versión del plan y con qué evidencia.
    </footer>
  </main>;
}
