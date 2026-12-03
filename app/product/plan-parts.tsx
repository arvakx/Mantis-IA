'use client';
/* Piezas de pantalla para planes versionados y listas de verificación. */
import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { parseChecklist, normalizeResults, type ChecklistResult, type ChecklistStep, type StepAnswer, type StepKind } from '@/lib/plan-versioning';
import { PLAN_KINDS, planKindLabel, type PlanKind } from '@/lib/calibration';
import styles from './workspace.module.css';

// Datos de la API con forma variable según la vista.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;

const answerLabel: Record<StepAnswer, string> = { pass: 'Cumple', fail: 'No cumple', na: 'No aplica' };
const kindLabel: Record<StepKind, string> = { check: 'Casilla (cumple / no cumple)', number: 'Medición (número)', text: 'Texto libre' };
const triggerLabel: Record<string, string> = { calendar: 'Por calendario', usage: 'Por uso', whichever_first: 'Lo que ocurra primero' };
const dayText = (value: string | null) => (value ? new Date(value).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const todayBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={wide ? styles.wide : undefined}><span>{label}</span>{children}</label>;
}

/** Editor de los pasos de la lista de verificación de un plan. */
function ChecklistEditor({ steps, onChange }: { steps: ChecklistStep[]; onChange: (next: ChecklistStep[]) => void }) {
  const patch = (i: number, change: Partial<ChecklistStep>) => onChange(steps.map((s, k) => (k === i ? { ...s, ...change } : s)));
  const move = (i: number, d: number) => {
    const next = [...steps]; const [item] = next.splice(i, 1); next.splice(i + d, 0, item); onChange(next);
  };
  return <div className={styles.wide}>
    <h4>Lista de verificación (opcional)</h4>
    <p>Pasos que el técnico marcará al ejecutar la orden. Los pasos obligatorios deben responderse antes de enviar a revisión.</p>
    {steps.map((s, i) => <div className={styles.stepEditor} key={s.id}>
      <input aria-label={`Texto del paso ${i + 1}`} value={s.text} maxLength={300} placeholder={`Paso ${i + 1}`} onChange={e => patch(i, { text: e.target.value })} />
      <select aria-label={`Tipo del paso ${i + 1}`} value={s.kind} onChange={e => patch(i, { kind: e.target.value as StepKind })}>
        {(Object.keys(kindLabel) as StepKind[]).map(k => <option key={k} value={k}>{kindLabel[k]}</option>)}
      </select>
      {s.kind === 'number' && <input aria-label={`Unidad del paso ${i + 1}`} value={s.unit} maxLength={20} placeholder="Unidad (bar, °C…)" onChange={e => patch(i, { unit: e.target.value })} />}
      <label className={styles.inlineCheck}><input type="checkbox" checked={s.required} onChange={e => patch(i, { required: e.target.checked })} /> Obligatorio</label>
      <span className={styles.stepButtons}>
        <button type="button" aria-label={`Subir paso ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
        <button type="button" aria-label={`Bajar paso ${i + 1}`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
        <button type="button" aria-label={`Quitar paso ${i + 1}`} onClick={() => onChange(steps.filter((_, k) => k !== i))}><X size={14} /></button>
      </span>
    </div>)}
    <button type="button" disabled={steps.length >= 40} onClick={() => onChange([...steps, { id: crypto.randomUUID(), text: '', kind: 'check', unit: '', required: true }])}><Plus size={15} /> Añadir paso</button>
  </div>;
}

/** Formulario para crear un plan (versión 1) o editarlo (versión nueva). */
export function PlanForm({ asset, plan, saving, onSubmit, onDeactivate }: {
  asset: Obj; plan?: Obj; saving: boolean; onSubmit: (payload: Obj) => void; onDeactivate?: (reason: string) => void;
}) {
  const editing = Boolean(plan);
  const hasMeter = Boolean(asset.meter_id ?? asset.unit);
  const [trigger, setTrigger] = useState<string>(plan?.trigger_type ?? 'calendar');
  const [steps, setSteps] = useState<ChecklistStep[]>(() => parseChecklist(plan?.checklist));
  const [reason, setReason] = useState('');
  const [kind, setKind] = useState<PlanKind>((plan?.kind as PlanKind) ?? 'maintenance');
  const metrology = kind !== 'maintenance';
  const send = (e: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget).entries());
    onSubmit({ ...fields, checklist: steps, ...(plan ? { planId: plan.id, expectedVersion: plan.current_version } : {}) });
  };
  return <form className={styles.form} onSubmit={send}>
    <p className={styles.wide}>
      {asset.code ?? asset.asset_code} · {asset.name ?? asset.asset_name}.{' '}
      {editing
        ? `Estás editando la versión ${plan!.current_version}. Al guardar se crea la versión ${plan!.current_version + 1}; las versiones anteriores no se modifican. Las órdenes ya abiertas siguen con su versión y el vencimiento actual no se mueve: la frecuencia nueva rige desde el siguiente cierre validado.`
        : 'El responsable aprueba el procedimiento y su fuente al guardarlo.'}
    </p>
    {editing
      ? <p className={styles.wide}>Tipo de plan: <b>{planKindLabel[kind]}</b> (no cambia después de creado).</p>
      : <Field label="Tipo de plan" wide><select name="kind" value={kind} onChange={e => setKind(e.target.value as PlanKind)}>
        {PLAN_KINDS.map(k => <option key={k} value={k}>{planKindLabel[k]}</option>)}
      </select><small>{kind === 'calibration' ? 'La hace un laboratorio externo y entrega un certificado. Al cerrar la orden se registran los puntos medidos y Mantis decide si es conforme.' : kind === 'verification' ? 'Comprobación interna entre calibraciones (con un patrón o material de referencia). Se registra igual que una calibración.' : 'Limpieza, inspección, cambio de piezas y demás trabajos preventivos.'}</small></Field>}
    <Field label="Tarea" wide><input name="title" required defaultValue={plan?.title} placeholder={metrology ? (kind === 'calibration' ? 'Calibración anual de la balanza' : 'Verificación mensual con pesa patrón') : 'Inspección y limpieza del equipo'} /></Field>
    <Field label="Criterio"><select name="triggerType" value={trigger} onChange={e => setTrigger(e.target.value)}>
      <option value="calendar">Por calendario</option>
      {hasMeter && <><option value="usage">Por uso</option><option value="whichever_first">Lo que ocurra primero</option></>}
    </select></Field>
    <Field label="Reprogramación"><select name="scheduleBasis" defaultValue={plan?.schedule_basis ?? 'completion'}>
      <option value="completion">Desde la ejecución validada</option>
      {trigger === 'calendar' && <option value="fixed">Mantener calendario fijo</option>}
    </select></Field>
    {trigger !== 'usage' && <Field label="Intervalo en días"><input name="intervalDays" type="number" min="1" step="1" required defaultValue={plan?.interval_days ?? ''} /></Field>}
    {!editing && trigger !== 'usage' && <>
      <Field label="Fecha del último servicio (si se conoce)"><input name="lastCompletedAt" type="date" max={todayBogota()} /></Field>
      <Field label="Avisar con días de anticipación"><input key={kind} name="leadDays" type="number" min="0" defaultValue={kind === 'calibration' ? '30' : '7'} /></Field>
    </>}
    {trigger !== 'calendar' && <Field label={`Intervalo en ${asset.unit ?? 'unidades'}`}><input name="intervalUsage" type="number" min="1" required defaultValue={plan?.interval_usage ?? ''} /></Field>}
    {!editing && trigger !== 'calendar' && <>
      <Field label="Lectura del último servicio (si se conoce)"><input name="lastCompletedUsage" type="number" min="0" step="0.01" /></Field>
      <Field label="Aviso anticipado en unidades"><input name="leadUsage" type="number" min="0" /></Field>
      <Field label="Considerar lectura antigua después de días"><input name="readingMaxAgeDays" type="number" min="1" max="365" defaultValue="30" /></Field>
    </>}
    <Field label="Procedimiento aprobado / pasos y criterios de aceptación" wide><textarea name="procedure" rows={5} required defaultValue={plan?.procedure} placeholder="Describe los pasos y el resultado que debe verificarse. No incluyas instrucciones sin revisar." /></Field>
    <Field label="Fuente y versión del procedimiento" wide><input name="source" required defaultValue={plan?.source} placeholder={metrology ? 'Procedimiento de calibración o verificación (código y versión), o norma aplicada' : 'Manual del fabricante, revisión y sección; o procedimiento interno aprobado'} /></Field>
    <ChecklistEditor steps={steps} onChange={setSteps} />
    {editing && <Field label="Nota del cambio: qué cambió y por qué" wide><textarea name="changeNote" rows={2} required maxLength={500} placeholder="Ej.: el fabricante pasó la limpieza de óptica de 90 a 60 días (manual rev. C)." /></Field>}
    <button className={styles.primary} disabled={saving}>{editing ? `Guardar como versión ${plan!.current_version + 1}` : 'Guardar plan aprobado'}</button>
    {editing && onDeactivate && <details className={styles.wide}>
      <summary>Desactivar este plan</summary>
      <p>Un plan desactivado deja de generar órdenes y de aparecer en Planificación. Su historial de versiones y sus órdenes se conservan.</p>
      <div className={styles.inline}>
        <input aria-label="Motivo para desactivar" value={reason} onChange={e => setReason(e.target.value)} placeholder="Motivo (obligatorio)" />
        <button type="button" disabled={saving || !reason.trim()} onClick={() => { if (window.confirm('¿Desactivar este plan? Dejará de generar órdenes.')) onDeactivate(reason); }}>Desactivar plan</button>
      </div>
    </details>}
  </form>;
}

/** Copiar un plan aprobado a otros equipos: elige los equipos y, si se conoce, la fecha del último servicio. */
export function CopyPlanForm({ plan, saving, onSubmit, onClose }: {
  plan: Obj; saving: boolean; onSubmit: (payload: Obj) => Promise<Obj | null>; onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<{ items: Obj[]; total: number } | null>(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [date, setDate] = useState('');
  const [result, setResult] = useState<Obj | null>(null);
  const needsMeter = plan.trigger_type !== 'calendar';

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      fetch(`/api/product/workspace?view=assets&q=${encodeURIComponent(query)}&page=${page}`, { cache: 'no-store' })
        .then(async r => { const b = (await r.json()) as Obj; if (!r.ok) throw new Error(b.error ?? 'No se pudo cargar la lista.'); return b; })
        .then(b => { if (live) { setList({ items: b.items, total: b.total }); setError(''); } })
        .catch(e => { if (live) setError((e as Error).message); });
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [query, page]);

  const eligible = (a: Obj) => a.id !== plan.asset_id && (!needsMeter || Boolean(a.meter_id));
  const rows = (list?.items ?? []).filter(a => a.id !== plan.asset_id);
  const count = Object.keys(picked).length;
  const toggle = (a: Obj, on: boolean) => setPicked(p => { const next = { ...p }; if (on) next[a.id] = a.code; else delete next[a.id]; return next; });

  if (result) {
    return <div className={styles.modalBody}>
      <p className={styles.notice}>Se crearon {result.created} {result.created === 1 ? 'plan' : 'planes'} a partir de «{plan.title}».</p>
      {result.skipped.length > 0 && <><h4>No se copiaron</h4><ul>{result.skipped.map((s: Obj) => <li key={s.asset}><strong>{s.asset}</strong>: {s.reason}</li>)}</ul></>}
      <p>Los planes copiados parten en la versión 1 con el mismo procedimiento y lista de verificación. Puedes editar cada uno por separado.</p>
      <button type="button" className={styles.primary} onClick={onClose}>Listo</button>
    </div>;
  }
  return <div className={styles.modalBody}>
    <p>Copia «{plan.title}» ({plan.asset_code}) a otros equipos. Cada copia queda aprobada en su versión 1 y se edita después por separado.</p>
    <div className={styles.inline}>
      <input aria-label="Buscar equipos" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="Buscar por código, nombre o ubicación" />
    </div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {!list && !error && <p>Cargando equipos…</p>}
    {list && rows.length === 0 && <p>No hay otros equipos con esa búsqueda.</p>}
    <div className={styles.copyList}>
      {rows.map(a => <label key={a.id} data-off={!eligible(a)}>
        <input type="checkbox" disabled={!eligible(a)} checked={a.id in picked} onChange={e => toggle(a, e.target.checked)} />
        <span><strong>{a.code}</strong> · {a.name}<small>{a.location || 'Sin ubicación'}{!eligible(a) && needsMeter ? ' · sin contador: este plan usa horas o ciclos' : ''}</small></span>
      </label>)}
    </div>
    {list && list.total > 25 && <div className={styles.inline}>
      <button type="button" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Anterior</button>
      <small>Página {page} de {Math.ceil(list.total / 25)}</small>
      <button type="button" disabled={page * 25 >= list.total} onClick={() => setPage(p => p + 1)}>Siguiente</button>
    </div>}
    {rows.some(eligible) && <button type="button" onClick={() => rows.filter(eligible).forEach(a => toggle(a, true))}>Seleccionar los de esta página</button>}
    <label className={styles.copyDate}><span>Fecha del último servicio en estos equipos (si se conoce)</span>
      <input type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={e => setDate(e.target.value)} />
      <small>Sin fecha, el vencimiento queda «pendiente de datos» hasta el primer servicio.</small></label>
    <button type="button" className={styles.primary} disabled={saving || count === 0 || count > 50} onClick={async () => {
      const r = await onSubmit({ assetIds: Object.keys(picked), ...(date ? { lastCompletedAt: date } : {}) });
      if (r) setResult(r);
    }}>Copiar a {count} {count === 1 ? 'equipo' : 'equipos'}</button>
    {count > 50 && <small>Puedes copiar a 50 equipos por vez.</small>}
  </div>;
}

/** Bloque plegable para desactivar algo exigiendo un motivo. */
export function DeactivateBox({ label, help, confirmText, saving, onConfirm }: {
  label: string; help: string; confirmText: string; saving: boolean; onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return <details className={styles.wide}>
    <summary>{label}</summary>
    <p>{help}</p>
    <div className={styles.inline}>
      <input aria-label="Motivo para desactivar" value={reason} onChange={e => setReason(e.target.value)} placeholder="Motivo (obligatorio)" />
      <button type="button" disabled={saving || !reason.trim()} onClick={() => { if (window.confirm(confirmText)) onConfirm(reason); }}>{label}</button>
    </div>
  </details>;
}

/** Historial de versiones de un plan (de la más nueva a la más antigua). */
export function VersionHistory({ planId, current }: { planId: string; current: number }) {
  const [versions, setVersions] = useState<Obj[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    fetch(`/api/product/workspace?planVersions=${encodeURIComponent(planId)}`, { cache: 'no-store' })
      .then(async r => { const b = (await r.json()) as Obj; if (!r.ok) throw new Error(b.error ?? 'No se pudo cargar el historial.'); return b; })
      .then(b => { if (live) setVersions(b.versions); })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [planId]);
  if (error) return <p className={styles.error} role="alert">{error}</p>;
  if (!versions) return <p>Cargando versiones…</p>;
  return <div className={styles.modalBody}>
    <p>Cada versión es inmutable: muestra las instrucciones tal como regían cuando se creó. Cada orden guarda la versión con la que nació.</p>
    {versions.map(v => {
      const steps = parseChecklist(v.checklist);
      return <details className={styles.versionItem} key={v.id} open={v.version === current}>
        <summary><strong>Versión {v.version}</strong>{v.version === current && <span className={styles.badge} data-tone="current"> Vigente</span>} · {dayText(v.created_at)} · {v.author ?? 'Sistema'}</summary>
        <p><b>Cambio:</b> {v.change_note || 'Sin nota.'}</p>
        <p><b>Tarea:</b> {v.title} · {triggerLabel[v.trigger_type] ?? v.trigger_type}
          {v.interval_days ? ` · cada ${v.interval_days} días` : ''}{v.interval_usage ? ` · cada ${v.interval_usage} de uso` : ''}</p>
        <p><b>Procedimiento:</b></p><p className={styles.pre}>{v.procedure}</p>
        <p><b>Fuente:</b> {v.source || 'No registrada'}</p>
        {steps.length > 0 && <><p><b>Lista de verificación ({steps.length} pasos):</b></p>
          <ol>{steps.map(s => <li key={s.id}>{s.text}{s.kind === 'number' && s.unit ? ` (${s.unit})` : ''}{s.required ? '' : ' — opcional'}</li>)}</ol></>}
      </details>;
    })}
  </div>;
}

/** Lista que el técnico responde al ejecutar. Escribe sus respuestas en un campo oculto `checklistResults`. */
export function ChecklistFill({ steps, initial }: { steps: ChecklistStep[]; initial?: unknown }) {
  const [results, setResults] = useState<ChecklistResult[]>(() => normalizeResults(steps, typeof initial === 'string' ? safeJson(initial) : initial));
  if (steps.length === 0) return null;
  const patch = (i: number, change: Partial<ChecklistResult>) => setResults(rs => rs.map((r, k) => (k === i ? { ...r, ...change } : r)));
  return <div className={styles.wide}>
    <h4>Lista de verificación</h4>
    <input type="hidden" name="checklistResults" value={JSON.stringify(results)} />
    {steps.map((s, i) => {
      const r = results[i];
      return <fieldset className={styles.step} key={s.id}>
        <legend>{i + 1}. {s.text}{s.required ? '' : ' (opcional)'}</legend>
        {s.kind === 'check'
          ? <div className={styles.answers}>{(['pass', 'fail', 'na'] as StepAnswer[]).map(a =>
            <label key={a}><input type="radio" name={`step-${s.id}`} checked={r.result === a} onChange={() => patch(i, { result: a })} /> {answerLabel[a]}</label>)}</div>
          : <div className={styles.answers}>
            <input aria-label={s.text} inputMode={s.kind === 'number' ? 'decimal' : 'text'} value={r.value} disabled={r.result === 'na'} maxLength={200} onChange={e => patch(i, { value: e.target.value })} />
            {s.unit && <span>{s.unit}</span>}
            <label><input type="checkbox" checked={r.result === 'na'} onChange={e => patch(i, { result: e.target.checked ? 'na' : '' })} /> No aplica</label>
          </div>}
        <input aria-label={`Nota del paso ${i + 1}`} value={r.note} maxLength={500} placeholder={r.result === 'fail' ? 'Nota obligatoria: explica por qué no cumple' : 'Nota (opcional)'} onChange={e => patch(i, { note: e.target.value })} />
      </fieldset>;
    })}
  </div>;
}

function safeJson(value: string): unknown { try { return JSON.parse(value); } catch { return []; } }

/** Lista con las respuestas ya registradas (solo lectura). */
export function ChecklistView({ checklist, results }: { checklist: unknown; results: unknown }) {
  const steps = parseChecklist(checklist);
  if (steps.length === 0) return null;
  const answers = normalizeResults(steps, typeof results === 'string' ? safeJson(results) : results);
  return <>
    <h4>Lista de verificación</h4>
    <ol className={styles.checkView}>{steps.map((s, i) => {
      const r = answers[i];
      const shown = r.result === 'na' ? 'No aplica' : s.kind === 'check' ? (r.result ? answerLabel[r.result as StepAnswer] : 'Sin responder') : r.value ? `${r.value}${s.unit ? ` ${s.unit}` : ''}` : 'Sin responder';
      return <li key={s.id} data-answer={r.result || 'none'}><span>{s.text}</span><strong>{shown}</strong>{r.note && <small>{r.note}</small>}</li>;
    })}</ol>
  </>;
}
