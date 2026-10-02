'use client';

import { useMemo, useState, type SyntheticEvent } from 'react';
import { CheckCircle2, Clock3, Eye, FileCheck2, FileText, FolderOpen, Plus, Search, ShieldAlert, ShieldCheck, Trash2, Upload } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type AssetDocument, type DocumentCategory, formatDocumentDate } from '@/lib/documents';
import { type Machine } from '@/lib/machines';

type DocumentLibraryProps = {
  documents: AssetDocument[];
  machines: Machine[];
  initialMachineId?: string;
  onSave: (document: AssetDocument) => void;
  onUpdate: (document: AssetDocument) => void;
  onDelete: (documentId: string) => void;
};

const categories: Array<'Todas' | DocumentCategory> = ['Todas', 'Manual técnico', 'Ficha técnica', 'Orden de trabajo', 'Evidencia', 'Seguridad', 'Certificado'];

export function DocumentLibrary({ documents, machines, initialMachineId, onSave, onUpdate, onDelete }: DocumentLibraryProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof categories)[number]>('Todas');
  const [machineId, setMachineId] = useState(initialMachineId ?? 'Todas');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reviewing, setReviewing] = useState<AssetDocument | null>(null);
  const [reviewer, setReviewer] = useState('');
  const [validationNote, setValidationNote] = useState('');
  const [evidenceConfirmed, setEvidenceConfirmed] = useState(false);
  const [draft, setDraft] = useState({ title: '', machineId: initialMachineId ?? machines[0]?.id ?? '', category: 'Manual técnico' as DocumentCategory, responsible: '', version: '1.0', source: '', fileName: '' });

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('es');
    return documents.filter((document) => {
      const matchesQuery = !normalized || `${document.title} ${document.fileName} ${document.responsible} ${document.source}`.toLocaleLowerCase('es').includes(normalized);
      return matchesQuery && (category === 'Todas' || document.category === category) && (machineId === 'Todas' || document.machineId === machineId);
    });
  }, [category, documents, machineId, query]);

  const validCount = documents.filter((document) => document.status === 'Vigente').length;
  const pendingCount = documents.filter((document) => document.status === 'Pendiente de validación').length;
  const coveredMachines = new Set(documents.map((document) => document.machineId)).size;

  function openRegister() {
    setDraft({ title: '', machineId: machineId !== 'Todas' ? machineId : initialMachineId ?? machines[0]?.id ?? '', category: 'Manual técnico', responsible: '', version: '1.0', source: '', fileName: '' });
    setDialogOpen(true);
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.title.trim() || !draft.machineId || !draft.responsible.trim() || !draft.source.trim()) return;
    const document: AssetDocument = {
      id: `DOC-${String(documents.length + 1).padStart(3, '0')}`,
      title: draft.title.trim(),
      fileName: draft.fileName || `${draft.title.trim().toLocaleLowerCase('es').replace(/[^a-z0-9]+/g, '-')}.pdf`,
      machineId: draft.machineId,
      category: draft.category,
      status: 'Pendiente de validación',
      uploadedAt: new Date().toISOString(),
      responsible: draft.responsible.trim(),
      version: draft.version.trim() || '1.0',
      source: draft.source.trim(),
    };
    onSave(document);
    setDialogOpen(false);
  }

  function openReview(document: AssetDocument) {
    setReviewing(document);
    setReviewer(document.validatedBy ?? '');
    setValidationNote(document.validationNote ?? '');
    setEvidenceConfirmed(document.status === 'Vigente');
  }

  function validateDocument(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewing || !reviewer.trim() || !evidenceConfirmed) return;
    const now = new Date().toISOString();
    onUpdate({
      ...reviewing,
      status: 'Vigente',
      validatedBy: reviewer.trim(),
      validatedAt: now,
      validationNote: validationNote.trim(),
      validationHistory: [...(reviewing.validationHistory ?? []), {
        action: reviewing.status === 'Vigente' ? 'Actualizado' : 'Validado',
        responsible: reviewer.trim(),
        at: now,
        note: validationNote.trim(),
      }],
    });
    setReviewing(null);
  }

  function reopenValidation() {
    if (!reviewing) return;
    const now = new Date().toISOString();
    onUpdate({
      ...reviewing,
      status: 'Pendiente de validación',
      validationHistory: [...(reviewing.validationHistory ?? []), {
        action: 'Reabierto',
        responsible: reviewer.trim() || reviewing.validatedBy || 'Responsable no indicado',
        at: now,
        note: validationNote.trim() || 'Validación reabierta para corrección.',
      }],
      validatedBy: undefined,
      validatedAt: undefined,
      validationNote: undefined,
    });
    setReviewing(null);
  }

  return (
    <div className="documents-page">
      <section className="documents-hero">
        <div><Badge><FolderOpen /> EXPEDIENTE DIGITAL</Badge><h2>Documentación técnica</h2><p>Centraliza manuales, órdenes, evidencias y certificados vinculados a cada activo.</p></div>
        <div className="documents-hero-note"><FileCheck2 /><div><strong>Una fuente, una máquina, una versión</strong><span>Cada registro conserva responsable, procedencia y estado de validación.</span></div></div>
      </section>

      <section className="document-metrics" aria-label="Resumen documental">
        <article><FileText /><div><span>Documentos</span><strong>{documents.length}</strong></div></article>
        <article><CheckCircle2 /><div><span>Vigentes</span><strong>{validCount}</strong></div></article>
        <article><Clock3 /><div><span>Por validar</span><strong>{pendingCount}</strong></div></article>
        <article><FolderOpen /><div><span>Activos con expediente</span><strong>{coveredMachines}/{machines.length}</strong></div></article>
      </section>

      <section className="document-panel">
        <div className="document-toolbar">
          <div><h3>Biblioteca documental</h3><p>{filtered.length} documentos visibles</p></div>
          <div className="document-controls">
            <label className="document-search" htmlFor="document-search"><Search aria-hidden="true" /><span className="sr-only">Buscar documento o responsable</span><input id="document-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar documento o responsable..." /></label>
            <select aria-label="Filtrar por máquina" value={machineId} onChange={(event) => setMachineId(event.target.value)}><option value="Todas">Todas las máquinas</option>{machines.map((machine) => <option value={machine.id} key={machine.id}>{machine.id} · {machine.name}</option>)}</select>
            <select aria-label="Filtrar por categoría" value={category} onChange={(event) => setCategory(event.target.value as (typeof categories)[number])}>{categories.map((item) => <option value={item} key={item}>{item}</option>)}</select>
            <Button onClick={openRegister}><Plus data-icon="inline-start" /> Registrar documento</Button>
          </div>
        </div>

        <table className="document-table" aria-label="Documentos técnicos">
          <thead><tr className="document-row document-table-head"><th scope="col">DOCUMENTO</th><th scope="col">ACTIVO</th><th scope="col">CATEGORÍA</th><th scope="col">RESPONSABLE</th><th scope="col">ESTADO</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
          {filtered.map((document) => {
            const machine = machines.find((item) => item.id === document.machineId);
            return <tr className="document-row" key={document.id}>
              <td className="document-main"><i><FileText /></i><span><strong>{document.title}</strong><small>{document.fileName} · v{document.version} · {formatDocumentDate(document.uploadedAt)}</small><em>{document.source}</em></span></td>
              <td><b>{document.machineId}</b><small>{machine?.name ?? 'Activo no disponible'}</small></td>
              <td><Badge variant="outline">{document.category}</Badge></td>
              <td><b>{document.responsible}</b></td>
              <td><Badge className={`document-status document-${document.status === 'Vigente' ? 'valid' : document.status === 'Vencido' ? 'expired' : 'pending'}`}>{document.status === 'Vigente' ? <CheckCircle2 /> : document.status === 'Vencido' ? <ShieldAlert /> : <Clock3 />}{document.status}</Badge></td>
              <td><Button className="document-review-button" aria-label={`${document.status === 'Vigente' ? 'Ver validación de' : 'Revisar'} ${document.title}`} variant="outline" size="sm" onClick={() => openReview(document)}><Eye /> {document.status === 'Vigente' ? 'Ver validación' : 'Revisar'}</Button></td>
            </tr>;
          })}
          {filtered.length === 0 && <tr><td colSpan={6}><div className="document-empty"><FileText /><strong>No hay documentos con estos filtros</strong><span>Prueba otra búsqueda o registra la primera evidencia del activo.</span></div></td></tr>}
          </tbody>
        </table>
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="document-dialog">
          <div className="document-dialog-brand"><span><Upload /></span><div><small>NUEVA EVIDENCIA</small><strong>Registrar documento</strong></div></div>
          <DialogHeader><DialogTitle className="sr-only">Registrar documento</DialogTitle><DialogDescription>Crea una referencia trazable y vincúlala con su activo. En este prototipo el archivo no se envía a un servidor.</DialogDescription></DialogHeader>
          <form onSubmit={submit} className="document-form">
            <div className="document-form-field document-form-wide"><Label htmlFor="document-title">Título</Label><Input id="document-title" required value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Ej. Manual de operación del compresor" /></div>
            <div className="document-form-field"><Label htmlFor="document-machine">Máquina</Label><select id="document-machine" required value={draft.machineId} onChange={(event) => setDraft((current) => ({ ...current, machineId: event.target.value }))}>{machines.map((machine) => <option value={machine.id} key={machine.id}>{machine.id} · {machine.name}</option>)}</select></div>
            <div className="document-form-field"><Label htmlFor="document-category">Categoría</Label><select id="document-category" value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value as DocumentCategory }))}>{categories.filter((item): item is DocumentCategory => item !== 'Todas').map((item) => <option value={item} key={item}>{item}</option>)}</select></div>
            <div className="document-form-field"><Label htmlFor="document-responsible">Responsable</Label><Input id="document-responsible" required value={draft.responsible} onChange={(event) => setDraft((current) => ({ ...current, responsible: event.target.value }))} placeholder="Nombre o dependencia" /></div>
            <div className="document-form-field"><Label htmlFor="document-version">Versión</Label><Input id="document-version" value={draft.version} onChange={(event) => setDraft((current) => ({ ...current, version: event.target.value }))} /></div>
            <div className="document-form-field document-form-wide"><Label htmlFor="document-source">Fuente o procedencia</Label><Input id="document-source" required value={draft.source} onChange={(event) => setDraft((current) => ({ ...current, source: event.target.value }))} placeholder="Ej. Manual entregado por el fabricante" /></div>
            <div className="document-upload document-form-wide"><Upload /><div><strong>Archivo de referencia</strong><span>{draft.fileName || 'Selecciona un archivo para conservar su nombre en la demostración.'}</span></div><input aria-label="Seleccionar archivo" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" onChange={(event) => setDraft((current) => ({ ...current, fileName: event.target.files?.[0]?.name ?? '' }))} /></div>
            <DialogFooter className="document-dialog-footer"><Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button><Button type="submit">Guardar referencia</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reviewing)} onOpenChange={(open) => { if (!open) setReviewing(null); }}>
        <DialogContent className="document-dialog document-review-dialog">
          <div className="document-dialog-brand review"><span><ShieldCheck /></span><div><small>CONTROL DOCUMENTAL</small><strong>Revisar y validar evidencia</strong></div></div>
          <DialogHeader><DialogTitle className="sr-only">Revisar documento</DialogTitle><DialogDescription>La validación confirma que la referencia corresponde al activo y que su procedencia fue comprobada por una persona responsable.</DialogDescription></DialogHeader>
          {reviewing && <form className="document-review-form" onSubmit={validateDocument}>
            <div className="document-review-file"><FileText /><div><strong>{reviewing.title}</strong><span>{reviewing.fileName} · v{reviewing.version}</span></div><Badge variant="outline">{reviewing.category}</Badge></div>
            <div className="document-review-grid">
              <div><span>ACTIVO VINCULADO</span><strong>{reviewing.machineId} · {machines.find((machine) => machine.id === reviewing.machineId)?.name}</strong></div>
              <div><span>PROCEDENCIA DECLARADA</span><strong>{reviewing.source}</strong></div>
              <div><span>REGISTRADO POR</span><strong>{reviewing.responsible}</strong></div>
              <div><span>FECHA DE REGISTRO</span><strong>{formatDocumentDate(reviewing.uploadedAt)}</strong></div>
            </div>
            <label className="document-validation-check" htmlFor="document-evidence-confirmed" aria-label="Confirmo que revisé el documento y su fuente"><input id="document-evidence-confirmed" type="checkbox" checked={evidenceConfirmed} onChange={(event) => setEvidenceConfirmed(event.target.checked)} /><span><strong>Confirmo que revisé el documento y su fuente</strong><small>Verifiqué que el activo, la categoría, la versión y la procedencia coinciden con la evidencia disponible.</small></span></label>
            <div className="document-form-field"><Label htmlFor="document-reviewer">Persona que valida</Label><Input id="document-reviewer" required value={reviewer} onChange={(event) => setReviewer(event.target.value)} placeholder="Nombre del técnico, docente o responsable" /></div>
            <div className="document-form-field"><Label htmlFor="document-validation-note">Nota de validación (opcional)</Label><Input id="document-validation-note" value={validationNote} onChange={(event) => setValidationNote(event.target.value)} placeholder="Ej. Coincide con el manual físico entregado por el fabricante" /></div>
            {reviewing.status === 'Vigente' && reviewing.validatedBy && <div className="document-already-valid"><CheckCircle2 /><span>Validado por <strong>{reviewing.validatedBy}</strong>{reviewing.validatedAt ? ` el ${formatDocumentDate(reviewing.validatedAt)}` : ''}. Puedes corregir el responsable o la nota sin perder la trazabilidad.</span></div>}
            {reviewing.validationHistory && reviewing.validationHistory.length > 0 && <details className="document-validation-history"><summary>Ver historial de validación ({reviewing.validationHistory.length})</summary>{reviewing.validationHistory.slice().reverse().map((entry, index) => <div key={`${entry.at}-${index}`}><strong>{entry.action}</strong><span>{entry.responsible} · {formatDocumentDate(entry.at)}</span>{entry.note && <small>{entry.note}</small>}</div>)}</details>}
            <DialogFooter className="document-dialog-footer document-review-footer">
              <AlertDialog>
                <AlertDialogTrigger render={<Button type="button" variant="outline" className="destructive-outline" />}><Trash2 data-icon="inline-start" /> Eliminar</AlertDialogTrigger>
                <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Eliminar este documento?</AlertDialogTitle><AlertDialogDescription>Se eliminarán la referencia, su validación y su historial. El activo vinculado permanecerá intacto.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => { onDelete(reviewing.id); setReviewing(null); }}>Eliminar documento</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
              </AlertDialog>
              {reviewing.status === 'Vigente' && <AlertDialog>
                <AlertDialogTrigger render={<Button type="button" variant="outline" className="document-reopen-trigger" />}>Reabrir validación</AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>¿Reabrir esta validación?</AlertDialogTitle><AlertDialogDescription>El documento volverá a “Pendiente de validación”. No se eliminará el archivo ni el historial de quién lo validó anteriormente.</AlertDialogDescription></AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel>Conservar vigente</AlertDialogCancel><AlertDialogAction onClick={reopenValidation}>Sí, reabrir</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>}
              <span className="document-review-footer-spacer" />
              <Button type="button" variant="outline" onClick={() => setReviewing(null)}>Cerrar</Button><Button type="submit" disabled={!evidenceConfirmed || !reviewer.trim()}><ShieldCheck data-icon="inline-start" /> {reviewing.status === 'Vigente' ? 'Actualizar validación' : 'Marcar como vigente'}</Button>
            </DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
