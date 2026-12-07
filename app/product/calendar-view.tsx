'use client';
/* Vista «Calendario»: lo que vence y lo que se hizo, día por día. En el celular se ve como lista. */
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { WEEKDAYS, monthGrid, shiftMonth, type CalendarEntry, type CalendarState } from '@/lib/calendar';
import { planKindLabel, type PlanKind } from '@/lib/calibration';
import { workOrderStatusLabel, type WorkOrderStatus } from '@/lib/work-order-lifecycle';
import styles from './workspace.module.css';

type Loaded = { month: string; today: string; entries: CalendarEntry[]; overdue: CalendarEntry[]; locations: string[]; types: string[]; userId: string };

const stateLabel: Record<CalendarState, string> = { overdue: 'Vencido', due_soon: 'Próximo', current: 'Al día', unknown: 'Datos pendientes', projected: 'Proyectado', done: 'Hecho' };
const kindText = (k: string) => (k === 'incident' ? 'Hallazgo' : planKindLabel[k as PlanKind] ?? 'Mantenimiento');
const monthTitle = (m: string) => { const t = new Date(`${m}-15T12:00:00`).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };
const dayTitle = (d: string) => { const t = new Date(`${d}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); };
const thisMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);

function Chip({ e, onOpen }: { e: CalendarEntry; onOpen: (e: CalendarEntry) => void }) {
  return <button type="button" className={styles.calChip} data-state={e.state} data-kind={e.kind} onClick={() => onOpen(e)} title={`${kindText(e.kind)} · ${e.title} · ${e.assetCode} · ${stateLabel[e.state]}`}>
    <b>{e.assetCode}</b> {e.title}
  </button>;
}

function EntryRow({ e, onOpen }: { e: CalendarEntry; onOpen: (e: CalendarEntry) => void }) {
  return <li>
    <span className={styles.badge} data-tone={e.state === 'done' ? 'validated' : e.state === 'projected' ? 'pending_review' : e.state}>{stateLabel[e.state]}</span>
    <div><strong>{e.title}</strong><small>{kindText(e.kind)} · {e.assetCode} · {e.assetName}{e.location ? ` · ${e.location}` : ''}</small>
      {e.orderCode && <small>{e.orderCode} · {workOrderStatusLabel(e.orderStatus as WorkOrderStatus)}{e.assignedName ? ` · ${e.assignedName}` : ' · sin asignar'}</small>}
      {e.alsoByUsage && <small>O antes, si se alcanza la meta de uso.</small>}</div>
    <button type="button" onClick={() => onOpen(e)}>{e.orderId ? 'Abrir orden' : 'Ver equipo'}</button>
  </li>;
}

export function CalendarView({ onOpenOrder, onOpenAsset, technician }: { onOpenOrder: (id: string) => void; onOpenAsset: (id: string) => void; technician: boolean }) {
  const [month, setMonth] = useState(thisMonth);
  const [location, setLocation] = useState(''), [assetType, setAssetType] = useState(''), [kind, setKind] = useState(''), [mine, setMine] = useState(technician);
  const [loaded, setLoaded] = useState<{ key: string; data: Loaded } | null>(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const key = `${month}|${location}|${assetType}`;

  useEffect(() => {
    let live = true;
    const q = new URLSearchParams({ calendar: month, ...(location ? { location } : {}), ...(assetType ? { assetType } : {}) });
    fetch(`/api/product/workspace?${q}`, { cache: 'no-store' })
      .then(async r => { const b = (await r.json()) as Loaded & { error?: string }; if (!r.ok) throw new Error(b.error ?? 'No se pudo cargar el calendario.'); return b; })
      .then(b => { if (live) { setLoaded({ key, data: b }); setError(''); } })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [key, month, location, assetType]);

  const data = loaded?.key === key ? loaded.data : null;
  const keep = (e: CalendarEntry) => (!kind || e.kind === kind) && (!mine || e.assignedUserId === data?.userId);
  const entries = (data?.entries ?? []).filter(keep), overdue = (data?.overdue ?? []).filter(keep);
  const byDay = new Map<string, CalendarEntry[]>(); for (const e of entries) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  const open = (e: CalendarEntry) => { if (e.orderId) onOpenOrder(e.orderId); else onOpenAsset(e.assetId); };
  const days = [...byDay.keys()].sort();
  const pickedList = picked ? byDay.get(picked) ?? [] : [];
  const go = (delta: number) => { setMonth(m => shiftMonth(m, delta)); setPicked(null); };

  return <div className={styles.calendar}>
    <section className={styles.panel}>
      <div className={styles.calHead}>
        <div className={styles.calNav}>
          <button type="button" aria-label="Mes anterior" onClick={() => go(-1)}><ChevronLeft size={18} /></button>
          <h3>{monthTitle(month)}</h3>
          <button type="button" aria-label="Mes siguiente" onClick={() => go(1)}><ChevronRight size={18} /></button>
          <button type="button" onClick={() => { setMonth(thisMonth()); setPicked(null); }}>Hoy</button>
        </div>
        <div className={styles.calFilters}>
          <select aria-label="Tipo de trabajo" value={kind} onChange={e => setKind(e.target.value)}><option value="">Todos los trabajos</option><option value="maintenance">Mantenimiento</option><option value="calibration">Calibración</option><option value="verification">Verificación intermedia</option><option value="incident">Hallazgos</option></select>
          <select aria-label="Ubicación" value={location} onChange={e => setLocation(e.target.value)}><option value="">Todas las ubicaciones</option>{(data?.locations ?? []).map(l => <option key={l} value={l}>{l}</option>)}</select>
          <select aria-label="Tipo de equipo" value={assetType} onChange={e => setAssetType(e.target.value)}><option value="">Todos los equipos</option>{(data?.types ?? []).map(l => <option key={l} value={l}>{l}</option>)}</select>
          <label className={styles.check}><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} />Solo mis órdenes</label>
        </div>
      </div>
      <div className={styles.calLegend}>{(['overdue', 'due_soon', 'current', 'projected', 'done'] as CalendarState[]).map(s => <span key={s} data-state={s}>{stateLabel[s]}</span>)}</div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {!data && !error && <p className={styles.empty}>Cargando calendario…</p>}
      {data && <>
        {overdue.length > 0 && <div className={styles.calOverdue}><strong>Vencidos sin hacer ({overdue.length})</strong><ul className={styles.calList}>{overdue.map((e, i) => <EntryRow key={`o${i}`} e={e} onOpen={open} />)}</ul></div>}
        <div className={styles.calGrid}>
          {WEEKDAYS.map(d => <div key={d} className={styles.calWeekday}>{d}</div>)}
          {monthGrid(month).flat().map((day, i) => {
            if (!day) return <div key={`x${i}`} className={styles.calCell} data-out="true" />;
            const list = byDay.get(day) ?? [];
            return <div key={day} className={styles.calCell} data-today={day === data.today || undefined} data-picked={day === picked || undefined}>
              <button type="button" className={styles.calDay} onClick={() => setPicked(day)} aria-label={`${dayTitle(day)}: ${list.length} ${list.length === 1 ? 'trabajo' : 'trabajos'}`}>{Number(day.slice(8))}</button>
              {list.slice(0, 3).map((e, k) => <Chip key={k} e={e} onOpen={open} />)}
              {list.length > 3 && <button type="button" className={styles.calMore} onClick={() => setPicked(day)}>+{list.length - 3} más</button>}
            </div>;
          })}
        </div>
        {picked && <div className={styles.calDetail}><h4>{dayTitle(picked)}</h4>{pickedList.length ? <ul className={styles.calList}>{pickedList.map((e, i) => <EntryRow key={i} e={e} onOpen={open} />)}</ul> : <p>Nada programado este día.</p>}</div>}
        {/* En el celular: lista por días */}
        <div className={styles.calMobile}>
          {days.length === 0 ? <p className={styles.empty}>No hay trabajos este mes con estos filtros.</p> : days.map(d => <div key={d}><h4 data-today={d === data.today || undefined}>{dayTitle(d)}</h4><ul className={styles.calList}>{(byDay.get(d) ?? []).map((e, i) => <EntryRow key={i} e={e} onOpen={open} />)}</ul></div>)}
        </div>
        <p className={styles.reportHint}>Las fechas «Proyectado» suponen que cada trabajo se hace a tiempo; si uno se retrasa, las siguientes se mueven. Los planes por horas o ciclos no tienen fecha y no aparecen aquí.</p>
      </>}
    </section>
  </div>;
}
