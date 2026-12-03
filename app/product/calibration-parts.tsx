'use client';
/* Piezas de pantalla para calibraciones y verificaciones: estado del equipo, registro del certificado y vista del resultado. */
import { useState, type ReactNode } from 'react';
import { Plus, X } from 'lucide-react';
import { DECISION_RULE, MAX_POINTS, parseDecimal, pointConforms, resultLabel, type CalibrationResult, type CalibrationStatus } from '@/lib/calibration';
import styles from './workspace.module.css';

// Datos de la API con forma variable según la vista.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;
type Draft = { id: string; label: string; unit: string; nominal: string; error: string; uncertainty: string; tolerance: string };

const tone: Record<CalibrationStatus, string> = {
  none: 'pending_review', no_plan: 'pending_review', unknown: 'pending_review', non_conforming: 'overdue', overdue: 'overdue', due_soon: 'due_soon', current: 'current',
};
const dayText = (v: string | null | undefined) => (v ? new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const todayBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const fmtNumber = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('es-CO', { maximumFractionDigits: 6 }) : '—');

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={wide ? styles.wide : undefined}><span>{label}</span>{children}</label>;
}

/** Etiqueta con el estado metrológico del equipo. No se muestra si el equipo no requiere calibración. */
export function CalibrationBadge({ info, withDate = false }: { info: Obj | null | undefined; withDate?: boolean }) {
  if (!info || info.status === 'none') return null;
  return <span className={styles.calBadge}>
    <span className={styles.badge} data-tone={tone[info.status as CalibrationStatus] ?? 'pending_review'}>{info.label}</span>
    {withDate && info.nextDue && <small>Próxima: {dayText(info.nextDue)}</small>}
  </span>;
}

const emptyPoint = (): Draft => ({ id: crypto.randomUUID(), label: '', unit: '', nominal: '', error: '', uncertainty: '', tolerance: '' });

/** Estado en vivo de un punto mientras se escribe: null si aún faltan datos o hay texto no numérico. */
function liveConforms(d: Draft): boolean | null {
  const error = parseDecimal(d.error), uncertainty = parseDecimal(d.uncertainty), tolerance = parseDecimal(d.tolerance);
  if ([error, uncertainty, tolerance].some(n => n === null || Number.isNaN(n)) || (tolerance as number) <= 0 || (uncertainty as number) < 0) return null;
  return pointConforms({ error: error as number, uncertainty: uncertainty as number, tolerance: tolerance as number });
}

/**
 * Campos de calibración dentro del formulario «Documentar ejecución». Escribe los puntos en el campo oculto `calPoints`
 * y el resto en campos con nombre `cal…`; el servidor vuelve a calcular el resultado con la misma regla.
 */
export function CalibrationFill({ kind, order }: { kind: 'calibration' | 'verification'; order: Obj }) {
  const external = kind === 'calibration';
  const [points, setPoints] = useState<Draft[]>(() => {
    try {
      const saved = JSON.parse(order.cal_points ?? '[]') as Obj[];
      if (Array.isArray(saved) && saved.length) return saved.map(p => ({ id: crypto.randomUUID(), label: p.label ?? '', unit: p.unit ?? '', nominal: p.nominal === null || p.nominal === undefined ? '' : String(p.nominal), error: String(p.error ?? ''), uncertainty: String(p.uncertainty ?? ''), tolerance: String(p.tolerance ?? '') }));
    } catch { /* sin puntos guardados */ }
    return [emptyPoint()];
  });
  const [manual, setManual] = useState<string>(order.cal_result && !points.some(p => p.error) ? order.cal_result : '');
  const patch = (i: number, change: Partial<Draft>) => setPoints(ps => ps.map((p, k) => (k === i ? { ...p, ...change } : p)));
  const filled = points.filter(p => [p.error, p.uncertainty, p.tolerance, p.nominal, p.label].some(v => v.trim() !== ''));
  const live = filled.map(liveConforms);
  const computed: CalibrationResult | null = filled.length === 0 ? null : live.some(v => v === null) ? null : live.every(Boolean) ? 'conforming' : 'non_conforming';
  const result = filled.length ? computed : (manual as CalibrationResult | '') || null;
  const send = filled.map(({ label, unit, nominal, error, uncertainty, tolerance }) => ({ label, unit, nominal, error, uncertainty, tolerance }));

  return <div className={`${styles.wide} ${styles.calBox}`}>
    <h4>{external ? 'Certificado de calibración' : 'Verificación intermedia'}</h4>
    <p>{external
      ? 'Copia los datos del certificado del laboratorio de calibración y adjunta el certificado en PDF.'
      : 'Registra la verificación hecha con un patrón o material de referencia. Si se hizo con un proveedor, anótalo.'}</p>
    <input type="hidden" name="calPoints" value={JSON.stringify(send)} />
    <div className={styles.form}>
      <Field label={external ? 'Laboratorio de calibración' : 'Quién verificó (opcional si fue interno)'}><input name="calProvider" required={external} maxLength={160} defaultValue={order.cal_provider ?? ''} placeholder={external ? 'Nombre del laboratorio' : 'Interno o proveedor'} /></Field>
      <Field label="Acreditación del proveedor (opcional)"><input name="calAccreditation" maxLength={80} defaultValue={order.cal_accreditation ?? ''} placeholder="Ej.: ONAC 14-LAC-001" /></Field>
      <Field label={external ? 'Número del certificado' : 'Número del registro (opcional)'}><input name="calCertificate" required={external} maxLength={80} defaultValue={order.cal_certificate ?? ''} /></Field>
      <Field label={external ? 'Fecha del certificado' : 'Fecha del registro (opcional)'}><input name="calCertificateDate" type="date" required={external} max={todayBogota()} defaultValue={order.cal_certificate_date ?? ''} /></Field>
    </div>

    <h4>Puntos medidos</h4>
    <p>Por cada punto: el error que reporta el certificado (con su signo), la incertidumbre expandida U y la tolerancia o error máximo permitido. Usa la misma unidad en los tres.</p>
    <div className={styles.pointsTable}>
      <div className={styles.pointsHead}><span>Punto</span><span>Nominal</span><span>Error</span><span>U</span><span>Tolerancia</span><span>Unidad</span><span>Resultado</span><span /></div>
      {points.map((p, i) => {
        const ok = liveConforms(p);
        return <div className={styles.pointRow} key={p.id}>
          <input aria-label={`Nombre del punto ${i + 1}`} value={p.label} maxLength={80} placeholder={`Punto ${i + 1}`} onChange={e => patch(i, { label: e.target.value })} />
          <input aria-label={`Valor nominal del punto ${i + 1}`} inputMode="decimal" value={p.nominal} placeholder="100" onChange={e => patch(i, { nominal: e.target.value })} />
          <input aria-label={`Error del punto ${i + 1}`} inputMode="decimal" value={p.error} placeholder="0,02" onChange={e => patch(i, { error: e.target.value })} />
          <input aria-label={`Incertidumbre del punto ${i + 1}`} inputMode="decimal" value={p.uncertainty} placeholder="0,01" onChange={e => patch(i, { uncertainty: e.target.value })} />
          <input aria-label={`Tolerancia del punto ${i + 1}`} inputMode="decimal" value={p.tolerance} placeholder="0,05" onChange={e => patch(i, { tolerance: e.target.value })} />
          <input aria-label={`Unidad del punto ${i + 1}`} value={p.unit} maxLength={20} placeholder="g" onChange={e => patch(i, { unit: e.target.value })} />
          <span className={styles.pointResult} data-ok={ok === null ? 'none' : String(ok)}>{ok === null ? '—' : ok ? 'Conforme' : 'No conforme'}</span>
          <button type="button" aria-label={`Quitar punto ${i + 1}`} onClick={() => setPoints(ps => (ps.length === 1 ? [emptyPoint()] : ps.filter((_, k) => k !== i)))}><X size={14} /></button>
        </div>;
      })}
    </div>
    <button type="button" disabled={points.length >= MAX_POINTS} onClick={() => setPoints(ps => [...ps, emptyPoint()])}><Plus size={15} /> Añadir punto</button>
    <details><summary>¿Cómo decide Mantis si es conforme?</summary><p>{DECISION_RULE}</p></details>

    {filled.length === 0 && <Field label="Resultado (sin puntos medidos)" wide>
      <select name="calResult" value={manual} onChange={e => setManual(e.target.value)} required>
        <option value="">Selecciona el resultado</option><option value="conforming">Conforme</option><option value="non_conforming">No conforme</option>
      </select>
    </Field>}
    <p className={styles.calResult} data-result={result ?? 'none'}>
      Resultado: <strong>{result ? resultLabel[result] : filled.length ? 'completa los puntos para calcularlo' : 'pendiente'}</strong>
    </p>
    <label className={styles.inlineCheck}><input type="checkbox" name="calAdjusted" defaultChecked={Boolean(order.cal_adjusted)} /> El equipo fue ajustado durante la calibración</label>
    {result === 'non_conforming' && <>
      <p className={styles.warning}>Al enviar, el equipo pasará automáticamente a «Fuera de servicio». Volver a ponerlo en servicio será una decisión del responsable.</p>
      <Field label="Evaluación del impacto: qué ensayos o resultados pudieron verse afectados desde la última calibración conforme, y qué se hará" wide>
        <textarea name="calImpact" required rows={3} maxLength={2000} defaultValue={order.cal_impact ?? ''} />
      </Field>
    </>}
  </div>;
}

/** Resultado registrado (solo lectura), en la orden y en la hoja de vida. */
export function CalibrationView({ record, compact = false }: { record: Obj; compact?: boolean }) {
  let points: Obj[] = [];
  try { points = JSON.parse(record.points ?? record.cal_points ?? '[]') as Obj[]; } catch { points = []; }
  const result = (record.result ?? record.cal_result) as CalibrationResult;
  const provider = record.provider ?? record.cal_provider, accreditation = record.provider_accreditation ?? record.cal_accreditation;
  const certificate = record.certificate_number ?? record.cal_certificate, date = record.certificate_date ?? record.cal_certificate_date;
  const impact = record.impact_assessment ?? record.cal_impact, adjusted = record.adjusted ?? record.cal_adjusted;
  return <div className={styles.calView}>
    <p><span className={styles.badge} data-tone={result === 'conforming' ? 'current' : 'overdue'}>{resultLabel[result] ?? result}</span>
      {' '}{certificate ? `Certificado ${certificate}` : 'Sin número de certificado'} · {dayText(date)}{provider ? ` · ${provider}` : ''}{accreditation ? ` (${accreditation})` : ''}{adjusted ? ' · Equipo ajustado' : ''}</p>
    {points.length > 0 && <table className={styles.calTable}>
      <thead><tr><th>Punto</th><th>Nominal</th><th>Error</th><th>U</th><th>Tolerancia</th><th>Resultado</th></tr></thead>
      <tbody>{points.map((p, i) => {
        const ok = pointConforms({ error: Number(p.error), uncertainty: Number(p.uncertainty), tolerance: Number(p.tolerance) });
        return <tr key={i} data-ok={ok}><td>{p.label || `Punto ${i + 1}`}</td><td>{fmtNumber(p.nominal)}{p.unit ? ` ${p.unit}` : ''}</td><td>{fmtNumber(p.error)}</td><td>{fmtNumber(p.uncertainty)}</td><td>±{fmtNumber(p.tolerance)}</td><td>{ok ? 'Conforme' : 'No conforme'}</td></tr>;
      })}</tbody>
    </table>}
    {impact && <p><b>Evaluación del impacto:</b> {impact}</p>}
    {!compact && <small>Regla de decisión: {record.decision_rule || DECISION_RULE}</small>}
  </div>;
}
