'use client';

import { useState, type SyntheticEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Factory,
  Gauge,
  Hash,
  MapPin,
  Save,
  ShieldCheck,
  Tag,
  Trash2,
  Wrench,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  calculateMachineStatus,
  formatHours,
  type DataStatus,
  type Machine,
} from '@/lib/machines';
import { formatMaintenanceDay } from '@/lib/maintenance-records';
import { parseSpanishDate } from '@/lib/usage-forecast';

type EditorMode = 'create' | 'edit';

type MachineEditorSheetProps = {
  open: boolean;
  mode: EditorMode;
  machine?: Machine;
  existingIds: string[];
  onOpenChange: (open: boolean) => void;
  onSave: (machine: Machine) => void;
  canDelete?: boolean;
  onDelete?: () => void;
  onRegisterReading?: () => void;
};

type FormState = {
  id: string;
  name: string;
  type: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  location: string;
  hours: string;
  lastServiceHours: string;
  maintenanceInterval: string;
  lastService: string;
  nextTask: string;
  function: string;
  operatingContext: string;
  performanceStandard: string;
  dataStatus: DataStatus;
  source: string;
};

const blankForm: FormState = {
  id: '',
  name: '',
  type: '',
  manufacturer: '',
  model: '',
  serialNumber: '',
  location: '',
  hours: '0',
  lastServiceHours: '0',
  maintenanceInterval: '500',
  lastService: '',
  nextTask: '',
  function: '',
  operatingContext: '',
  performanceStandard: '',
  dataStatus: 'Pendiente de validación',
  source: '',
};

function machineToForm(machine: Machine): FormState {
  const serviceDate = parseSpanishDate(machine.lastService);
  const dateValue = serviceDate
    ? `${serviceDate.getFullYear()}-${String(serviceDate.getMonth() + 1).padStart(2, '0')}-${String(serviceDate.getDate()).padStart(2, '0')}`
    : '';
  return {
    id: machine.id,
    name: machine.name,
    type: machine.type,
    manufacturer: machine.manufacturer,
    model: machine.model,
    serialNumber: machine.serialNumber,
    location: machine.location,
    hours: String(machine.hours),
    lastServiceHours: String(machine.lastServiceHours),
    maintenanceInterval: String(machine.maintenanceInterval),
    lastService: dateValue,
    nextTask: machine.nextTask,
    function: machine.function,
    operatingContext: machine.operatingContext,
    performanceStandard: machine.performanceStandard,
    dataStatus: machine.dataStatus,
    source: machine.source,
  };
}

export function MachineEditorSheet({
  open,
  mode,
  machine,
  existingIds,
  onOpenChange,
  onSave,
  canDelete = false,
  onDelete,
  onRegisterReading,
}: MachineEditorSheetProps) {
  const [form, setForm] = useState<FormState>(() => mode === 'edit' && machine ? machineToForm(machine) : { ...blankForm });
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const previewHours = Number(form.hours);
  const previewLastServiceHours = Number(form.lastServiceHours);
  const previewInterval = Number(form.maintenanceInterval);
  const previewIsValid = Number.isFinite(previewHours) && Number.isFinite(previewLastServiceHours) && Number.isFinite(previewInterval) && previewInterval > 0;
  const previewNextService = previewIsValid ? previewLastServiceHours + previewInterval : 0;
  const previewDelta = previewNextService - previewHours;

  function update<Key extends keyof FormState>(key: Key, value: FormState[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  function fail(message: string, fieldId?: string) {
    setError(message);
    if (fieldId) document.getElementById(fieldId)?.focus();
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = form.id.trim().toUpperCase().replace(/\s+/g, '-');
    const hours = mode === 'edit' && machine ? machine.hours : Number(form.hours);
    const lastServiceHours = mode === 'edit' && machine ? machine.lastServiceHours : Number(form.lastServiceHours);
    const maintenanceInterval = Number(form.maintenanceInterval);

    const missingBasics: Array<[string, string, string]> = [
      [id, 'asset-id', 'el código del activo'],
      [form.name.trim(), 'asset-name', 'el nombre de la máquina'],
      [form.location.trim(), 'asset-location', 'la ubicación'],
      [form.type.trim(), 'asset-type', 'el tipo de equipo'],
      [form.function.trim(), 'asset-function', 'la función del activo'],
      [form.operatingContext.trim(), 'asset-context', 'el contexto operativo'],
      [form.nextTask.trim(), 'asset-task', 'la próxima tarea preventiva'],
    ].filter(([value]) => !value) as Array<[string, string, string]>;
    if (missingBasics.length > 0) {
      const names = missingBasics.map(([, , label]) => label);
      const message = names.length === 1
        ? `Falta ${names[0]}.`
        : names.length === 2
          ? `Faltan ${names[0]} y ${names[1]}.`
          : `Faltan ${names.length} campos obligatorios (marcados con *). Empieza por ${names[0]}.`;
      fail(message, missingBasics[0][1]);
      return;
    }
    if (!Number.isFinite(hours) || hours < 0 || !Number.isFinite(lastServiceHours) || lastServiceHours < 0 || lastServiceHours > hours) {
      fail('Las horas actuales y las del último servicio deben ser válidas; el último servicio no puede superar el contador actual.', 'asset-last-service-hours');
      return;
    }
    if (!Number.isFinite(maintenanceInterval) || maintenanceInterval <= 0) {
      fail('El intervalo preventivo debe ser mayor que cero.', 'asset-interval');
      return;
    }
    if (mode === 'create' && existingIds.includes(id)) {
      fail(`Ya existe un activo con el código ${id}.`, 'asset-id');
      return;
    }
    if (form.dataStatus === 'Validado' && (!form.manufacturer.trim() || !form.model.trim() || !form.source.trim() || !form.performanceStandard.trim())) {
      setError('Para marcar el activo como validado necesitas fabricante, modelo, una fuente verificable y un estándar de desempeño confirmado mediante manuales, mediciones o revisión técnica.');
      return;
    }

    const status = calculateMachineStatus(hours, lastServiceHours, maintenanceInterval);
    const previousHealth = mode === 'edit' && machine ? machine.health : 88;
    const storedServiceDateIsUnreadable = mode === 'edit' && machine && !parseSpanishDate(machine.lastService);
    const lastService = storedServiceDateIsUnreadable
      ? machine.lastService
      : form.lastService
        ? formatMaintenanceDay(new Date(`${form.lastService}T12:00:00`).toISOString())
        : 'Sin servicio registrado';

    onSave({
      id,
      origin: machine?.origin ?? 'user',
      name: form.name.trim(),
      type: form.type.trim(),
      manufacturer: form.manufacturer.trim(),
      model: form.model.trim(),
      serialNumber: form.serialNumber.trim(),
      location: form.location.trim(),
      hours,
      lastServiceHours,
      maintenanceInterval,
      health: previousHealth,
      status,
      lastService,
      nextTask: form.nextTask.trim(),
      function: form.function.trim(),
      operatingContext: form.operatingContext.trim(),
      performanceStandard: form.performanceStandard.trim(),
      dataStatus: form.dataStatus,
      source: form.source.trim() || 'Sin fuente documentada',
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="editor-sheet sm:max-w-[760px]" showCloseButton>
        <SheetHeader className="editor-head">
          <div className="editor-heading-mark"><Database /></div>
          <div>
            <div className="editor-title-line">
              <Badge>{mode === 'create' ? 'NUEVO ACTIVO' : 'EDICIÓN CONTROLADA'}</Badge>
              <span>FICHA TÉCNICA DEL ACTIVO</span>
            </div>
            <SheetTitle>{mode === 'create' ? 'Registrar una máquina' : `Editar ${machine?.id ?? 'activo'}`}</SheetTitle>
            <SheetDescription>Guarda únicamente datos conocidos y marca con honestidad lo que aún necesita validación. <span className="required-legend-inline"><em className="required-mark">*</em> Obligatorio.</span></SheetDescription>
          </div>
        </SheetHeader>

        <form className="editor-form" onSubmit={submit}>
          <div className="editor-scroll">
            <section className="form-section">
              <div className="form-section-head"><span>01</span><div><h3>Identificación</h3><p>Cómo reconoceremos el activo dentro del laboratorio.</p></div></div>
              <div className="form-grid form-grid-four">
                <label className="form-field" htmlFor="asset-id"><span><Tag /> Código del activo <em className="required-mark" aria-hidden="true">*</em></span><Input id="asset-id" value={form.id} onChange={(event) => update('id', event.target.value)} placeholder="Ej. TOR-04" disabled={mode === 'edit'} /></label>
                <label className="form-field form-span-two" htmlFor="asset-name"><span><Activity /> Nombre de la máquina <em className="required-mark" aria-hidden="true">*</em></span><Input id="asset-name" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Ej. Torno paralelo" /></label>
                <label className="form-field" htmlFor="asset-location"><span><MapPin /> Ubicación <em className="required-mark" aria-hidden="true">*</em></span><Input id="asset-location" value={form.location} onChange={(event) => update('location', event.target.value)} placeholder="Ej. Celda 02" /></label>
                <label className="form-field form-span-two" htmlFor="asset-type"><span><Gauge /> Tipo de equipo <em className="required-mark" aria-hidden="true">*</em></span><Input id="asset-type" value={form.type} onChange={(event) => update('type', event.target.value)} placeholder="Ej. Máquina herramienta" /></label>
                <label className="form-field validation-required" htmlFor="asset-manufacturer"><span><Factory /> Fabricante o marca <em>POR VERIFICAR</em></span><Input id="asset-manufacturer" value={form.manufacturer} onChange={(event) => update('manufacturer', event.target.value)} placeholder="Ej. Siemens" /><small>Confirmar directamente en la placa o el manual técnico.</small></label>
                <label className="form-field validation-required" htmlFor="asset-model"><span><Tag /> Modelo <em>POR VERIFICAR</em></span><Input id="asset-model" value={form.model} onChange={(event) => update('model', event.target.value)} placeholder="Ej. 1LE1" /><small>Confirmar en la placa o el manual; no confundir con el tipo general del equipo.</small></label>
                <label className="form-field form-span-two" htmlFor="asset-serial"><span><Hash /> Número de serie</span><Input id="asset-serial" value={form.serialNumber} onChange={(event) => update('serialNumber', event.target.value)} placeholder="Ej. SN-2026-004" /><small>Regístralo si está disponible y legible en la placa.</small></label>
                <label className="form-field" htmlFor="asset-hours"><span><Activity /> Horas actuales <em className="required-mark" aria-hidden="true">*</em></span>{mode === 'edit' && <small>Este valor conserva trazabilidad: actualízalo mediante una lectura.</small>}<Input id="asset-hours" disabled={mode === 'edit'} title="Actualiza este contador desde Lectura." type="number" min="0" step="0.1" value={form.hours} onChange={(event) => update('hours', event.target.value)} />{mode === 'edit' && onRegisterReading && <Button type="button" size="sm" variant="outline" className="editor-inline-action" onClick={onRegisterReading}><Activity data-icon="inline-start" /> Actualizar horómetro</Button>}</label>
                <label className="form-field" htmlFor="asset-last-service-hours"><span><ClipboardCheck /> Horas en último servicio <em className="required-mark" aria-hidden="true">*</em></span>{mode === 'edit' && <small>Para registrar una intervención, usa «Servicio».</small>}<Input id="asset-last-service-hours" disabled={mode === 'edit'} title="Registra el mantenimiento desde Servicio." type="number" min="0" step="0.1" value={form.lastServiceHours} onChange={(event) => update('lastServiceHours', event.target.value)} /></label>
                <label className="form-field" htmlFor="asset-interval"><span><Wrench /> Intervalo preventivo <em className="required-mark" aria-hidden="true">*</em></span><Input id="asset-interval" type="number" min="1" step="1" value={form.maintenanceInterval} onChange={(event) => update('maintenanceInterval', event.target.value)} /><small>Cantidad de horas entre un mantenimiento y el siguiente.</small></label>
                <div className={`service-calculation form-span-three ${previewDelta <= 0 ? 'service-calculation-overdue' : ''}`}><div><span>PRÓXIMO SERVICIO CALCULADO</span><strong>{previewIsValid ? `${formatHours(previewNextService)} h` : 'Completa los contadores'}</strong></div>{previewIsValid && <p>{previewDelta <= 0 ? `${formatHours(Math.abs(previewDelta))} h vencidas` : `${formatHours(previewDelta)} h restantes`}<small>Último servicio ({formatHours(previewLastServiceHours)} h) + intervalo ({formatHours(previewInterval)} h)</small></p>}</div>
              </div>
            </section>

            <section className="form-section rcm-form-section">
              <div className="form-section-head"><span>02</span><div><h3>Base RCM</h3><p>Qué debe hacer la máquina y bajo cuáles condiciones.</p></div><Badge>CLAVE CIENTÍFICA</Badge></div>
              <div className="form-grid">
                <label className="form-field form-span-two" htmlFor="asset-function"><span><ClipboardCheck /> Función del activo <em className="required-mark" aria-hidden="true">*</em></span><Textarea id="asset-function" value={form.function} onChange={(event) => update('function', event.target.value)} placeholder="¿Qué debe hacer esta máquina?" /></label>
                <label className="form-field" htmlFor="asset-context"><span><MapPin /> Contexto operativo <em className="required-mark" aria-hidden="true">*</em></span><Textarea id="asset-context" value={form.operatingContext} onChange={(event) => update('operatingContext', event.target.value)} placeholder="¿Dónde, cuánto y bajo qué condiciones opera?" /></label>
                <label className="form-field validation-required" htmlFor="asset-standard"><span><ShieldCheck /> Estándar de desempeño <em>VALIDACIÓN TÉCNICA</em></span><Textarea id="asset-standard" value={form.performanceStandard} onChange={(event) => update('performanceStandard', event.target.value)} placeholder="Ej. Operar sin vibraciones anormales y conservar la precisión definida por el fabricante." /><small>Debe contrastarse con mediciones, manuales o revisión del responsable técnico; no depende de la prueba de usabilidad.</small></label>
              </div>
              <div className="rcm-scope-note"><AlertTriangle /><p><strong>Esto prepara el contexto RCM, pero no certifica un análisis.</strong> La aplicación completa se comprueba en el caso de mantenimiento: falla funcional, modo, efecto, consecuencia, tarea, fuente y revisión experta.</p></div>
            </section>

            <section className="form-section">
              <div className="form-section-head"><span>03</span><div><h3>Plan y evidencia</h3><p>Qué se hará y de dónde proviene la información.</p></div></div>
              <div className="form-grid">
                <label className="form-field form-span-two" htmlFor="asset-task"><span><Wrench /> Próxima tarea preventiva <em className="required-mark" aria-hidden="true">*</em></span><Input id="asset-task" value={form.nextTask} onChange={(event) => update('nextTask', event.target.value)} placeholder="Ej. Revisar lubricación y alineación" /></label>
                <label className="form-field" htmlFor="asset-last-service"><span><ClipboardCheck /> Fecha del último servicio</span><Input id="asset-last-service" disabled={mode === 'edit'} title={mode === 'edit' ? 'Registra el mantenimiento desde Servicio.' : undefined} type="date" value={form.lastService} onChange={(event) => update('lastService', event.target.value)} /><small>{mode === 'edit' ? 'Se actualiza al registrar un Servicio.' : 'Los datos antiguos se convierten automáticamente al formato de fecha.'}</small></label>
                <label className="form-field validation-required" htmlFor="asset-source"><span><Database /> Fuente del dato <em>REQUERIDA PARA VALIDAR</em></span><Input id="asset-source" value={form.source} onChange={(event) => update('source', event.target.value)} placeholder="Manual técnico, medición, historial o revisión del técnico" /><small>Identifica de dónde salió la información para que pueda comprobarse.</small></label>
                <label className="form-field" htmlFor="asset-validation"><span><CheckCircle2 /> Estado de validación de los datos</span><NativeSelect id="asset-validation" className="form-native-select" value={form.dataStatus} onChange={(event) => update('dataStatus', event.target.value as DataStatus)}><NativeSelectOption value="Demostrativo">Demostrativo · solo prueba</NativeSelectOption><NativeSelectOption value="Pendiente de validación">Pendiente · requiere evidencia técnica</NativeSelectOption><NativeSelectOption value="Validado">Validado · fuente y revisión confirmadas</NativeSelectOption></NativeSelect><small className="validation-select-help">“Vencida” pertenece al estado de mantenimiento, no a la validez técnica de los datos.</small></label>
              </div>
            </section>

          </div>

          {error && <div className="editor-error editor-error-footer" role="alert"><AlertTriangle /> {error}</div>}

          <div className="editor-actions">
            <div><ShieldCheck /><span>Los cambios quedarán guardados en este dispositivo.</span></div>
            <div>{mode === 'edit' && canDelete && <Button type="button" variant="outline" className="destructive-outline" onClick={() => setDeleteOpen(true)}><Trash2 data-icon="inline-start" /> Eliminar</Button>}<Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="submit"><Save data-icon="inline-start" /> {mode === 'create' ? 'Registrar activo' : 'Guardar cambios'}</Button></div>
          </div>
        </form>
        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Eliminar {machine?.id}?</AlertDialogTitle><AlertDialogDescription>Se eliminarán también sus lecturas, mantenimientos, casos RCM y documentos. Esta acción no afecta los activos incluidos de fábrica.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={onDelete}>Eliminar activo y registros</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      </SheetContent>
    </Sheet>
  );
}
