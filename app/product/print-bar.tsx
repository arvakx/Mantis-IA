'use client';
/* Barra de impresión compartida por los reportes y la hoja de vida: tamaño de papel, orientación y pie de página con «Página X de Y». */
import { useState } from 'react';
import { PAPER_SIZES, footerText, type PaperSize } from '@/lib/reports';
import styles from './life-sheet.module.css';

const read = (key: string) => { try { return window.localStorage.getItem(key); } catch { return null; } };
const save = (key: string, value: string) => { try { window.localStorage.setItem(key, value); } catch { /* sin almacenamiento: no pasa nada */ } };

export function PrintBar({ footer, landscape = false }: { footer: string[]; landscape?: boolean }) {
  // Solo se dibuja en el navegador (después de cargar los datos), así que puede leer la preferencia guardada al iniciar.
  const [paper, setPaper] = useState<PaperSize>(() => { const p = read('mantis-print-paper'); return p && p in PAPER_SIZES ? p as PaperSize : 'letter'; });
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(landscape ? 'landscape' : 'portrait');
  // El pie de página va en los márgenes de cada hoja impresa (lo dibuja el navegador al imprimir o guardar como PDF).
  const rule = `@page { size: ${paper} ${orientation}; margin: 14mm 12mm 16mm;
    @bottom-left { content: "${footerText(footer)}"; font: 8pt sans-serif; color: #5b6b85; }
    @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 8pt sans-serif; color: #5b6b85; } }`;
  return <div className={styles.bar}>
    <style>{rule}</style>
    <button type="button" onClick={() => window.print()}>Imprimir o guardar como PDF</button>
    <label>Papel <select value={paper} onChange={e => { setPaper(e.target.value as PaperSize); save('mantis-print-paper', e.target.value); }}>
      {(Object.keys(PAPER_SIZES) as PaperSize[]).map(k => <option key={k} value={k}>{PAPER_SIZES[k]}</option>)}
    </select></label>
    <label>Orientación <select value={orientation} onChange={e => setOrientation(e.target.value as 'portrait' | 'landscape')}>
      <option value="portrait">Vertical</option><option value="landscape">Horizontal</option>
    </select></label>
    <span>En el cuadro de impresión elige «Guardar como PDF» y activa «Gráficos de fondo» para conservar los colores.</span>
  </div>;
}
