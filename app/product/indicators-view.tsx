'use client';
/* Vista «Indicadores»: cumplimiento y carga de trabajo, con la fórmula de cada número a la vista. */
import { useEffect, useState, type ReactNode } from 'react';
import type { Indicators } from '@/lib/indicators';
import { dec } from '@/lib/format';
import styles from './workspace.module.css';

type Formulas = Record<'pending' | 'review' | 'overdue' | 'plansWithoutOrder' | 'onTime' | 'backlog' | 'calibration' | 'failures' | 'mtbf' | 'mttr' | 'availability', string>;
// oxlint-disable-next-line typescript/no-explicit-any
type Reliability = Record<string, any>;
type Calibration = { total: number; current: number; percent: number | null; overdue: number; nonConforming: number; noPlan: number; unknown: number; dueSoon: number };
type Loaded = { indicators: Indicators; calibration: Calibration; reliability: Reliability; formulas: Formulas };

const day = (v: string) => new Date(`${v}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

function Card({ label, value, note, formula, onOpen, openLabel, tone }: {
  label: string; value: ReactNode; note?: ReactNode; formula: string; onOpen?: () => void; openLabel?: string; tone?: 'alert';
}) {
  return <article className={styles.indicator} data-tone={tone}>
    <span>{label}</span>
    <strong>{value}</strong>
    {note && <small>{note}</small>}
    {onOpen && <button type="button" onClick={onOpen}>{openLabel ?? 'Ver lista'}</button>}
    <details><summary>¿Cómo se calcula?</summary><p>{formula}</p></details>
  </article>;
}

export function IndicatorsView({ onOpenWork, onOpenPlans, onOpenHistory, onOpenAssets }: {
  onOpenWork: (filters: { status?: string; overdue?: boolean }) => void; onOpenPlans: () => void; onOpenHistory: () => void; onOpenAssets?: () => void;
}) {
  const [days, setDays] = useState(30);
  const [loaded, setLoaded] = useState<{ days: number; data: Loaded } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    fetch(`/api/product/workspace?indicators=1&days=${days}`, { cache: 'no-store' })
      .then(async r => { const b = (await r.json()) as Loaded & { error?: string }; if (!r.ok) throw new Error(b.error ?? 'No se pudieron calcular los indicadores.'); return b; })
      .then(b => { if (live) { setLoaded({ days, data: b }); setError(''); } })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [days]);

  const data = loaded?.days === days ? loaded.data : null;
  const i = data?.indicators, f = data?.formulas, c = data?.calibration, r = data?.reliability;
  return <div className={styles.indicators}>
    <div className={styles.inline}>
      <label className={styles.periodPicker}><span>Período</span>
        <select value={days} onChange={e => setDays(Number(e.target.value))} aria-label="Período de los indicadores">
          <option value={30}>Últimos 30 días</option><option value={90}>Últimos 90 días</option><option value={365}>Últimos 12 meses</option>
        </select></label>
      {i && <small>Del {day(i.period.from)} al {day(i.period.to)} (hora de Bogotá).</small>}
    </div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {!i && !error && <p>Calculando…</p>}
    {i && f && <>
      <h3>Ahora</h3>
      <div className={styles.indGrid}>
        <Card label="Pendientes" value={i.pending} note="Por ejecutar o en ejecución, sin contar las Por validar." formula={f.pending} onOpen={() => onOpenWork({ status: 'pending' })} />
        <Card label="Por validar" value={i.review} note="El trabajo está hecho; falta la validación." formula={f.review} onOpen={() => onOpenWork({ status: 'completed' })} />
        <Card label="Vencidos" value={i.overdue} tone={i.overdue > 0 ? 'alert' : undefined} note={i.pending ? `${Math.round((i.overdue / i.pending) * 100)} % de los pendientes` : 'No hay pendientes'} formula={f.overdue} onOpen={() => onOpenWork({ overdue: true })} />
        {c && <Card
          label="Calibración al día"
          value={c.percent === null ? '—' : `${dec(c.percent)} %`}
          tone={c.total > 0 && c.current < c.total ? 'alert' : undefined}
          note={c.total === 0
            ? 'Ningún equipo está marcado como sujeto a calibración.'
            : <>{c.current} de {c.total} {plural(c.total, 'equipo', 'equipos')} al día.{c.total > c.current && <><br />Vencidas: {c.overdue} · No conformes: {c.nonConforming} · Sin plan: {c.noPlan} · Sin fecha base: {c.unknown}</>}{c.dueSoon > 0 && <><br />Próximas a vencer: {c.dueSoon}</>}</>}
          formula={f.calibration} onOpen={onOpenAssets} openLabel="Ver equipos" />}
        <Card label="Planes vencidos sin orden" value={i.plansWithoutOrder} tone={i.plansWithoutOrder > 0 ? 'alert' : undefined} note="Nadie está actuando sobre ellos todavía." formula={f.plansWithoutOrder} onOpen={onOpenPlans} openLabel="Ir a Planificación" />
      </div>
      <h3>En el período</h3>
      <div className={styles.indGrid}>
        <Card
          label="Terminados a tiempo"
          value={i.onTime.percent === null ? '—' : `${dec(i.onTime.percent)} %`}
          note={i.onTime.withDeadline === 0
            ? 'Aún no hay órdenes validadas con fecha o meta en este período.'
            : `${i.onTime.onTime} de ${i.onTime.withDeadline} ${plural(i.onTime.withDeadline, 'orden validada', 'órdenes validadas')} con fecha o meta; ${i.onTime.late} tarde.`}
          formula={f.onTime} onOpen={onOpenHistory} openLabel="Ver historial" />
        <Card
          label="Trabajo acumulado"
          value={i.backlog.total}
          note={<>
            {i.backlog.total === 0 ? 'No hay trabajo abierto.' : <>Edad promedio {dec(i.backlog.averageAge)} días; la más antigua, {i.backlog.oldest} días.<br />0–7 días: {i.backlog.ages.upTo7} · 8–30: {i.backlog.ages.from8To30} · más de 30: {i.backlog.ages.over30}</>}
            <br />Creadas: {i.backlog.created} · Cerradas: {i.backlog.closed} · Neto: {i.backlog.net > 0 ? `+${i.backlog.net}` : i.backlog.net}
          </>}
          formula={f.backlog} />
      </div>
      {r && <>
        <h3>Confiabilidad (fallas registradas en el período)</h3>
        <div className={styles.indGrid}>
          <Card label="Fallas" value={r.failures} tone={r.failures > 0 ? 'alert' : undefined} note={r.failures ? `${dec(r.downtimeHours)} h de parada registradas` : 'No se registraron fallas.'} formula={f.failures} />
          <Card label="Tiempo medio entre fallas" value={r.mtbfDays === null ? '—' : `${dec(r.mtbfDays)} días`} note={`Sobre ${r.assets} ${plural(r.assets, 'equipo activo', 'equipos activos')}.`} formula={f.mtbf} />
          <Card label="Tiempo medio de reparación" value={r.mttrHours === null ? '—' : `${dec(r.mttrHours)} h`} note={r.timedFailures ? `${r.timedFailures} ${plural(r.timedFailures, 'falla', 'fallas')} con parada registrada.` : 'Ninguna falla tiene parada registrada.'} formula={f.mttr} />
          <Card label="Disponibilidad" value={r.availability === null ? '—' : `${dec(r.availability)} %`} note="Solo cuenta paradas por falla registradas." formula={f.availability} />
        </div>
        {r.failures > 0 && <div className={styles.reliability}>
          <article className={styles.indicator}><span>Modos de falla más frecuentes</span><ul className={styles.ranking}>{(r.byMode as Reliability[]).slice(0, 5).map(m => <li key={m.mode}><span>{m.label}</span><b>{m.failures}</b></li>)}</ul></article>
          <article className={styles.indicator}><span>Equipos con más fallas</span><ul className={styles.ranking}>{(r.byAsset as Reliability[]).slice(0, 5).map(a => <li key={a.assetId}><span>{a.code} · {a.name}</span><b>{a.failures}</b></li>)}</ul></article>
        </div>}
      </>}
    </>}
  </div>;
}
