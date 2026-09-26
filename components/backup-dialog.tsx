'use client';
import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MAX_BACKUP_BYTES, parseBackup, serializeBackup, type MantisData } from '@/lib/backup';

export function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function BackupDialog({ open, onOpenChange, data, ready, blocked, onRestore, onExportOriginal, onUndo }: {
  open: boolean; onOpenChange: (open: boolean) => void; data: MantisData; ready: boolean; blocked: boolean;
  onRestore: (data: MantisData) => void; onExportOriginal: () => void; onUndo: () => MantisData;
}) {
  const [candidate, setCandidate] = useState<MantisData | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const readSequence = useRef(0);
  async function readFile(file: File | undefined) {
    const sequence = ++readSequence.current;
    setCandidate(null); setConfirmation(''); setError(''); setMessage('');
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('El archivo supera 10 MB.');
      const parsed = parseBackup(await file.text());
      if (sequence === readSequence.current) setCandidate(parsed);
    } catch (reason) { if (sequence === readSequence.current) setError(reason instanceof Error ? reason.message : 'No se pudo leer el archivo.'); }
  }
  function safely(action: () => void) {
    setError(''); setMessage('');
    try { action(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'No se pudo completar la operación.'); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="backup-dialog">
    <DialogHeader><DialogTitle>Respaldo y recuperación</DialogTitle><DialogDescription>Guarda una copia de tus registros en este equipo. No se envían a ningún servidor. El respaldo incluye referencias documentales, no los archivos originales.</DialogDescription></DialogHeader>
    <p>Máquinas: {data.machines.length} · Lecturas: {data.readings.length} · Mantenimientos: {data.maintenance.length} · Casos RCM: {data.cases.length} · Documentos: {data.documents.length}</p>
    <Button disabled={!ready || blocked} onClick={() => safely(() => { downloadText(serializeBackup(data), `mantis-respaldo-${Date.now()}.json`); setMessage('Descarga solicitada. Comprueba que el archivo quedó en Descargas y guarda otra copia en un lugar seguro.'); })}>Descargar respaldo completo</Button>
    <Button variant="outline" onClick={() => safely(onExportOriginal)}>Descargar copia original del navegador</Button>
    <p className="backup-help">La copia original es para recuperación técnica si hay datos dañados. No se importa como respaldo normal. Estos archivos pueden contener nombres y notas: no los publiques.</p>
    <label htmlFor="backup-file">Seleccionar respaldo de Mantis (.json, máximo 10 MB)</label>
    <Input id="backup-file" type="file" accept=".json,application/json" disabled={!ready} onChange={event => { void readFile(event.target.files?.[0]); }} />
    <Button variant="outline" disabled={!ready || blocked} onClick={() => safely(() => { ++readSequence.current; setCandidate(onUndo()); setConfirmation(''); })}>Revisar copia anterior a la última restauración</Button>
    {candidate && <section className="backup-preview"><h3>Revisión antes de restaurar</h3><p>Entrarán {candidate.machines.length} máquinas, {candidate.readings.length} lecturas, {candidate.maintenance.length} mantenimientos, {candidate.cases.length} casos y {candidate.documents.length} referencias.</p><p>Reemplaza todos los registros actuales de este navegador; no los combina. Se conservará una copia local del estado anterior. Descarga también tu respaldo antes de continuar.</p><label htmlFor="backup-confirmation">Escribe RESTAURAR para confirmar</label><Input id="backup-confirmation" value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="off" /><Button disabled={confirmation !== 'RESTAURAR'} onClick={() => safely(() => { onRestore(candidate); setCandidate(null); setConfirmation(''); setMessage('Respaldo restaurado y guardado. Se conserva la copia anterior para recuperación.'); })}>Reemplazar con este respaldo</Button></section>}
    {blocked && <p role="alert">La carga original falló. Descarga la copia original antes de restaurar un respaldo válido. Los datos antiguos se conservarán para recuperación técnica.</p>}
    {error && <p role="alert">{error}</p>}{message && <output>{message}</output>}
  </DialogContent></Dialog>;
}
