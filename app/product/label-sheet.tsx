'use client';
/* Etiquetas para pegar en los equipos: QR, identificación, criticidad y estado de calibración (ISO/IEC 17025, 6.4.8). */
/* oxlint-disable next/no-img-element */
import { useEffect, useState } from 'react';
import { LABEL_SIZES, type LabelSize } from '@/lib/calendar';
import { PrintBar } from './print-bar';
import styles from './label-sheet.module.css';

// Datos de la API.
// oxlint-disable-next-line typescript/no-explicit-any
type Obj = Record<string, any>;
const short = (v: string | null | undefined) => (v ? new Date(`${v.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
const tiny = (v: string | null | undefined) => (v ? new Date(`${v.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—');
const stamp = (v: string) => new Date(v).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function Label({ l, qr, size, lab }: { l: Obj; qr: string; size: LabelSize; lab: string }) {
  const cal = l.calibration as Obj | null, cert = l.lastCertificate as Obj | null;
  return <article className={styles.label} data-size={size} data-stop={l.warning.stop || undefined}>
    <div className={styles.body}>
      {qr ? <img src={qr} alt={`QR del equipo ${l.code}`} /> : <span className={styles.qrWait} />}
      <div className={styles.info}>
        <div className={styles.top}><strong>{l.code}</strong>{l.criticality && <span className={styles.crit} data-class={l.criticality}>{l.criticality}</span>}</div>
        <p className={styles.name}>{l.name}</p>
        {l.controlled ? <>
          {size === 'medium' && <p>Calibrado: {cert ? `${short(cert.date)}${cert.number ? ` · ${cert.number}` : ''}` : 'sin registro'}</p>}
          {cal?.nextDue ? <p><b>{size === 'small' ? `Próx. ${tiny(cal.nextDue)}` : `Próxima: ${short(cal.nextDue)}`}</b></p> : <p className={styles.state} data-state={cal?.status}>{cal?.label}</p>}
          {size === 'medium' && cal?.nextDue && <p className={styles.state} data-state={cal?.status}>{cal?.label}</p>}
        </> : <p className={styles.muted}>No requiere calibración</p>}
        {size === 'medium' && <p className={styles.lab}>{lab}</p>}
      </div>
    </div>
    {l.warning.stop && <div className={styles.stop}>{l.warning.text}</div>}
  </article>;
}

export function LabelSheet({ query }: { query: string }) {
  const [data, setData] = useState<Obj | null>(null);
  const [qrs, setQrs] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const params = new URLSearchParams(query);
  const size: LabelSize = params.get('size') === 'small' ? 'small' : 'medium';

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const r = await fetch(`/api/product/workspace?labels=1&${query}`, { cache: 'no-store' });
        const b = (await r.json()) as Obj; if (!r.ok) throw new Error(b.error ?? 'No se pudieron preparar las etiquetas.');
        if (!live) return; setData(b);
        const code = await import('qrcode'); const out: Record<string, string> = {};
        for (const l of b.labels as Obj[]) out[l.id] = await code.toDataURL(l.url, { width: 220, margin: 1, errorCorrectionLevel: 'M' });
        if (live) setQrs(out);
      } catch (e) { if (live) setError((e as Error).message); }
    })();
    return () => { live = false; };
  }, [query]);

  if (error) return <main className={styles.page}><p className={styles.error} role="alert">{error}</p></main>;
  if (!data) return <main className={styles.page}><p>Preparando las etiquetas…</p></main>;
  const labels = data.labels as Obj[];
  return <main className={styles.page}>
    <PrintBar footer={[`Mantis-IA · ${data.laboratory}`, `Etiquetas de equipos (${labels.length})`, `Generadas el ${stamp(data.generatedAt)}`]} />
    <header className={styles.head}>
      <h1>Etiquetas de equipos</h1>
      <p>{data.organization} · {data.laboratory} · {labels.length} {labels.length === 1 ? 'etiqueta' : 'etiquetas'} · {LABEL_SIZES[size].label}. Recorta por la línea punteada o imprime en papel adhesivo. El QR abre la ficha del equipo (requiere cuenta del laboratorio).</p>
    </header>
    {labels.length === 0 ? <p>No hay equipos con estos filtros.</p> : <div className={styles.grid} data-size={size}>
      {labels.map(l => <Label key={l.id} l={l} qr={qrs[l.id] ?? ''} size={size} lab={data.laboratory} />)}
    </div>}
    <p className={styles.note}>El estado de calibración es el de la fecha de impresión. Vuelve a imprimir la etiqueta después de cada calibración o si el equipo sale de servicio.</p>
  </main>;
}
