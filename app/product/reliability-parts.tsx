'use client';
/* Piezas de pantalla de criticidad y fallas: etiqueta A/B/C, formulario de calificación, registro y vista de una falla. */
import { useState } from 'react';
import { CRITERIA, CRITICALITY_RULE, FAILURE_CAUSES, FAILURE_MODES, criticalityClass, criticalityLabel, type Criticality, type CriterionKey } from '@/lib/reliability';
import { dec } from '@/lib/format';
import styles from './workspace.module.css';

// Datos de la API con forma variable.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;

const nowLocal = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t: string) => parts.find(p => p.type === t)?.value ?? '00';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
};
const when = (v: string | null | undefined) => (v ? new Date(`${v}:00-05:00`).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }) : '—');

export function CriticalityBadge({ value }: { value: string | null | undefined }) {
  if (!value) return null;
  return <span className={styles.critBadge} data-class={value} title={criticalityLabel[value as Criticality]}>{value}</span>;
}

/** Formulario de calificación de criticidad: tres criterios de 1 a 3, la clase se calcula en vivo. */
export function CriticalityForm({ asset, saving, onSubmit }: { asset: Obj; saving: boolean; onSubmit: (payload: Obj) => void }) {
  const saved = (() => { try { return JSON.parse(asset.criticality_scores || '{}') as Obj; } catch { return {}; } })();
  const [scores, setScores] = useState<Record<CriterionKey, number>>({ quality: Number(saved.quality) || 0, safety: Number(saved.safety) || 0, operation: Number(saved.operation) || 0 });
  const complete = CRITERIA.every(c => scores[c.key] >= 1);
  const cls = complete ? criticalityClass(scores as never) : null;
  return <form className={styles.form} onSubmit={e => { e.preventDefault(); const note = new FormData(e.currentTarget).get('note'); onSubmit({ action: 'set_criticality', assetId: asset.id, version: asset.version, scores, note }); }}>
    <p className={styles.wide}>{asset.code} · {asset.name}. Elige el nivel que mejor describe qué pasaría si el equipo falla.</p>
    {CRITERIA.map(c => <fieldset className={`${styles.step} ${styles.wide}`} key={c.key}>
      <legend>{c.label}</legend>
      <small>{c.question}</small>
      <div className={styles.critLevels}>{c.levels.map((text, i) => <label key={i} data-on={scores[c.key] === i + 1 || undefined}>
        <input type="radio" name={`crit-${c.key}`} checked={scores[c.key] === i + 1} onChange={() => setScores(s => ({ ...s, [c.key]: i + 1 }))} />
        <b>{i + 1}</b> {text}
      </label>)}</div>
    </fieldset>)}
    <p className={`${styles.wide} ${styles.calResult}`} data-result={cls === 'A' ? 'non_conforming' : cls ? 'conforming' : 'none'}>
      Resultado: <strong>{cls ? criticalityLabel[cls] : 'califica los tres criterios'}</strong>
    </p>
    <small className={styles.wide}>Regla: {CRITICALITY_RULE}</small>
    <label className={styles.wide}><span>Justificación (queda en el historial)</span><textarea name="note" required rows={2} maxLength={1000} defaultValue={asset.criticality_note ?? ''} placeholder="Ej.: se usa en ensayos acreditados de humedad; no hay balanza de respaldo." /></label>
    <button className={styles.primary} disabled={saving || !complete}>Guardar criticidad</button>
  </form>;
}

/** Campos de la falla dentro de «Documentar ejecución». En un hallazgo son obligatorios; en un preventivo, opcionales. */
export function FailureFill({ order, required }: { order: Obj; required: boolean }) {
  const [on, setOn] = useState<boolean>(required || Boolean(order.fail_mode));
  const [affected, setAffected] = useState<boolean>(Boolean(order.fail_affected));
  const [mode, setMode] = useState<string>(order.fail_mode ?? ''), [cause, setCause] = useState<string>(order.fail_cause ?? '');
  return <div className={`${styles.wide} ${styles.calBox}`}>
    <h4>Registro de la falla</h4>
    {required
      ? <p>Este registro alimenta los indicadores de confiabilidad (tiempo entre fallas, tiempo de reparación) y la futura base del RCM.</p>
      : <label className={styles.inlineCheck}><input type="checkbox" name="failureFound" checked={on} onChange={e => setOn(e.target.checked)} /> Se encontró una falla durante este trabajo</label>}
    {on && <>
      <div className={styles.form}>
        <label><span>Modo de falla</span><select name="failMode" required value={mode} onChange={e => setMode(e.target.value)}><option value="">Selecciona</option>{Object.entries(FAILURE_MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label><span>Causa</span><select name="failCause" required value={cause} onChange={e => setCause(e.target.value)}><option value="">Selecciona</option>{Object.entries(FAILURE_CAUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className={styles.wide}><span>Descripción {mode === 'other' || cause === 'other' ? '(obligatoria)' : '(opcional)'}</span><textarea name="failDescription" rows={2} maxLength={2000} required={mode === 'other' || cause === 'other'} defaultValue={order.fail_description ?? ''} placeholder="Qué se observó y qué pieza falló." /></label>
        <label><span>El equipo se detuvo (fecha y hora)</span><input name="failStart" type="datetime-local" max={nowLocal()} defaultValue={order.fail_start ?? ''} /></label>
        <label><span>Volvió a servicio (vacío si sigue parado)</span><input name="failEnd" type="datetime-local" max={nowLocal()} defaultValue={order.fail_end ?? ''} /></label>
      </div>
      <label className={styles.inlineCheck}><input type="checkbox" name="failAffected" checked={affected} onChange={e => setAffected(e.target.checked)} /> La falla afectó ensayos o resultados</label>
      {affected && <label className={styles.wide}><span>Qué ensayos y qué se hizo</span><textarea name="failAffectedDetail" required rows={2} maxLength={2000} defaultValue={order.fail_affected_detail ?? ''} /></label>}
      <small>Si el equipo no se detuvo, deja las fechas vacías. Las horas paradas se calculan con la hora de Bogotá.</small>
    </>}
  </div>;
}

/** Falla registrada (solo lectura). Acepta las columnas de la orden (fail_*) o de la tabla (failure_mode…). */
export function FailureView({ record }: { record: Obj }) {
  const mode = record.fail_mode ?? record.failure_mode, cause = record.fail_cause ?? record.cause;
  if (!mode) return null;
  const hours = record.fail_hours ?? record.downtime_hours, start = record.fail_start ?? record.down_start, end = record.fail_end ?? record.down_end;
  const affected = record.fail_affected ?? record.affected_tests, detail = record.fail_affected_detail ?? record.affected_detail, desc = record.fail_description ?? record.description;
  return <div className={styles.calView}>
    <p><b>{FAILURE_MODES[mode as keyof typeof FAILURE_MODES] ?? mode}</b> · causa: {FAILURE_CAUSES[cause as keyof typeof FAILURE_CAUSES] ?? cause}</p>
    {desc && <p>{desc}</p>}
    <p>Parada: {start ? <>{when(start)} → {end ? when(end) : 'sigue parado'}{typeof hours === 'number' ? ` (${dec(hours)} h)` : ''}</> : 'no se registró parada'}</p>
    {affected ? <p className={styles.warning}>Afectó ensayos: {detail}</p> : null}
  </div>;
}
