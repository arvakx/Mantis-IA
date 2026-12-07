'use client';
/* Vista «Reportes»: elegir un reporte y sus filtros; se abre en una pestaña lista para imprimir o guardar como PDF. */
import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { REPORT_INFO, REPORT_TYPES, SCHEDULE_MONTHS, type ReportType } from '@/lib/reports';
import { describeEvent } from '@/lib/activity-text';
import styles from './workspace.module.css';

// Datos de la API con forma variable.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;
const dayTime = (v: string) => new Date(v).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function ReportsPanel() {
  const [options, setOptions] = useState<Obj | null>(null);
  const [error, setError] = useState('');
  const [type, setType] = useState<ReportType>('inventory');
  const [days, setDays] = useState('90'), [months, setMonths] = useState('6'), [location, setLocation] = useState(''), [assetType, setAssetType] = useState(''), [inactive, setInactive] = useState(false), [asset, setAsset] = useState('');
  const [revision, setRevision] = useState(0);
  const [labelSize, setLabelSize] = useState('medium'), [labelLocation, setLabelLocation] = useState(''), [labelType, setLabelType] = useState(''), [onlyCal, setOnlyCal] = useState(true);
  const openLabels = () => {
    const q = new URLSearchParams({ size: labelSize });
    if (labelLocation) q.set('location', labelLocation); if (labelType) q.set('assetType', labelType); if (onlyCal) q.set('onlyCalibration', '1');
    window.open(`/product/etiquetas?${q}`, '_blank', 'noopener');
  };

  useEffect(() => {
    let live = true;
    fetch('/api/product/workspace?reportOptions=1', { cache: 'no-store' })
      .then(async r => { const b = (await r.json()) as Obj; if (!r.ok) throw new Error(b.error ?? 'No se pudieron cargar las opciones.'); return b; })
      .then(b => { if (live) { setOptions(b); setError(''); } })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [revision]);

  const open = () => {
    const q = new URLSearchParams({ report: type });
    if (type === 'schedule') q.set('months', months); else if (type !== 'inventory') q.set('days', days);
    if (location) q.set('location', location);
    if (assetType) q.set('assetType', assetType);
    if (type === 'inventory' && inactive) q.set('inactive', '1');
    window.open(`/product/reportes?${q}`, '_blank', 'noopener');
    setTimeout(() => setRevision(r => r + 1), 2500); // refresca «generados recientemente»
  };

  return <div className={styles.reports}>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <section className={styles.panel}>
      <div className={styles.reportPicker} role="radiogroup" aria-label="Tipo de reporte">
        {REPORT_TYPES.map(t => <label key={t} data-on={t === type || undefined}>
          <input type="radio" name="reportType" checked={t === type} onChange={() => setType(t)} />
          <strong>{REPORT_INFO[t].title}</strong><small>{REPORT_INFO[t].description}</small>
        </label>)}
      </div>
      <div className={styles.form}>
        {type === 'schedule'
          ? <label><span>Próximos</span><select value={months} onChange={e => setMonths(e.target.value)}>{SCHEDULE_MONTHS.map(m => <option key={m} value={m}>{m} meses</option>)}</select></label>
          : type !== 'inventory' && <label><span>Período</span><select value={days} onChange={e => setDays(e.target.value)}><option value="30">Últimos 30 días</option><option value="90">Últimos 90 días</option><option value="365">Últimos 12 meses</option></select></label>}
        <label><span>Ubicación</span><select value={location} onChange={e => setLocation(e.target.value)}><option value="">Todas</option>{(options?.locations ?? []).map((l: string) => <option key={l} value={l}>{l}</option>)}</select></label>
        <label><span>Tipo de equipo</span><select value={assetType} onChange={e => setAssetType(e.target.value)}><option value="">Todos</option>{(options?.types ?? []).map((l: string) => <option key={l} value={l}>{l}</option>)}</select></label>
        {type === 'inventory' && <label className={styles.inlineCheck}><input type="checkbox" checked={inactive} onChange={e => setInactive(e.target.checked)} /> Incluir equipos desactivados</label>}
        <button type="button" className={styles.primary} onClick={open}><FileText size={17} /> Generar reporte</button>
      </div>
      <p className={styles.reportHint}>Se abre en una pestaña nueva. Desde ahí eliges papel (carta, oficio o A4) y lo guardas como PDF. Cada reporte generado queda registrado en el historial con sus filtros.</p>
    </section>

    <section className={styles.panel}>
      <h3>Hoja de vida de un equipo</h3>
      <p className={styles.reportHint}>Todo lo registrado de un equipo: identificación, planes, calibraciones, intervenciones con su evidencia y cambios.</p>
      <div className={styles.inline}>
        <select aria-label="Equipo para la hoja de vida" value={asset} onChange={e => setAsset(e.target.value)}>
          <option value="">Selecciona un equipo</option>
          {(options?.assets ?? []).map((a: Obj) => <option key={a.id} value={a.id}>{a.code} · {a.name}{a.status !== 'active' ? ' (desactivado)' : ''}</option>)}
        </select>
        <button type="button" disabled={!asset} onClick={() => window.open(`/product/hoja?asset=${encodeURIComponent(asset)}`, '_blank', 'noopener')}>Abrir hoja de vida</button>
      </div>
    </section>

    <section className={styles.panel}>
      <h3>Etiquetas para los equipos</h3>
      <p className={styles.reportHint}>Para pegar en cada equipo: código QR, criticidad y estado de calibración, con un aviso «NO USAR» si está fuera de servicio o con la calibración vencida o no conforme. También se imprime una sola desde la ficha del equipo.</p>
      <div className={styles.form}>
        <label><span>Tamaño</span><select value={labelSize} onChange={e => setLabelSize(e.target.value)}><option value="medium">Mediana (7 × 4 cm)</option><option value="small">Pequeña (5 × 3 cm)</option></select></label>
        <label><span>Ubicación</span><select value={labelLocation} onChange={e => setLabelLocation(e.target.value)}><option value="">Todas</option>{(options?.locations ?? []).map((l: string) => <option key={l} value={l}>{l}</option>)}</select></label>
        <label><span>Tipo de equipo</span><select value={labelType} onChange={e => setLabelType(e.target.value)}><option value="">Todos</option>{(options?.types ?? []).map((l: string) => <option key={l} value={l}>{l}</option>)}</select></label>
        <label className={styles.inlineCheck}><input type="checkbox" checked={onlyCal} onChange={e => setOnlyCal(e.target.checked)} /> Solo equipos que requieren calibración</label>
        <button type="button" className={styles.primary} onClick={openLabels}><FileText size={17} /> Generar etiquetas</button>
      </div>
    </section>

    {options && options.recent.length > 0 && <section className={styles.panel}>
      <h3>Generados recientemente</h3>
      <ul className={styles.reportLog}>{(options.recent as Obj[]).map((r, i) => <li key={i}><span>{dayTime(r.occurred_at)}</span> {describeEvent('report.generated', r.payload)} <small>{r.full_name ?? ''}</small></li>)}</ul>
    </section>}
  </div>;
}
