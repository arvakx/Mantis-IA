'use client';

import { useState, type SyntheticEvent } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Gauge,
  PackageOpen,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
  Wrench,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import {
  calculateMachineStatus,
  formatHours,
  getNextServiceAt,
  type DataStatus,
  type Machine,
} from '@/lib/machines';
import type { CorrectionReason, MaintenanceRecord, MaintenanceType } from '@/lib/maintenance-records';

type MaintenanceRecordDialogProps = {
  fairMode?: boolean;
  machine: Machine;
  maintenanceRecords: readonly MaintenanceRecord[];
  correctableRecord?: MaintenanceRecord;
  correctionMinimumHours?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (record: MaintenanceRecord, correction?: CorrectionReason) => void;
};

type MaintenanceForm = {
  maintenanceType: MaintenanceType;
  performedAt: string;
  serviceHours: string;
  technician: string;
  completedTask: string;
  workSummary: string;
  partsUsed: string;
  observations: string;
  source: string;
  resetsPreventivePlan: boolean;
  dataStatus: DataStatus;
};

function toLocalDateTimeValue(date: Date) {
  const localTime = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 16);
}

function getInitialForm(machine: Machine): MaintenanceForm {
  return {
    maintenanceType: 'Preventivo',
    performedAt: toLocalDateTimeValue(new Date()),
    serviceHours: String(machine.hours),
    technician: '',
    completedTask: machine.nextTask,
    workSummary: '',
    partsUsed: '',
    observations: '',
    source: '',
    resetsPreventivePlan: true,
    dataStatus: 'Demostrativo',
  };
}

export function MaintenanceRecordDialog({
  fairMode = false,
  machine,
  maintenanceRecords,
  correctableRecord,
  correctionMinimumHours = machine.lastServiceHours,
  open,
  onOpenChange,
  onSave,
}: MaintenanceRecordDialogProps) {
  const [form, setForm] = useState<MaintenanceForm>(() => ({
    ...getInitialForm(machine),
    ...(fairMode ? {
      serviceHours: '',
      completedTask: '',
      source: '',
      observations: 'Intervención simulada; no acredita mantenimiento físico ni validación técnica.',
    } : {}),
  }));
  const [fairMaintenanceChoice, setFairMaintenanceChoice] = useState('');
  const [fairResetChoice, setFairResetChoice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [validationNow] = useState(() => Date.now());
  const [correction, setCorrection] = useState({ responsible: '', reason: '' });
  const serviceHours = Number(form.serviceHours);
  const performedAtValue = new Date(form.performedAt);
  const minimumDate = maintenanceRecords
    .filter((record) => record.id !== correctableRecord?.id)
    .map((record) => new Date(record.performedAt))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => b.getTime() - a.getTime())[0] ?? new Date(2000, 0, 1);
  const absoluteMinimumDate = minimumDate.getTime() < new Date(2000, 0, 1).getTime()
    ? new Date(2000, 0, 1)
    : minimumDate;
  const minimumDateLabel = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
    .format(absoluteMinimumDate)
    .replace(/\.$/, '');
  const dateValidationMessage = Number.isNaN(performedAtValue.getTime())
    ? 'Escribe una fecha y hora válidas.'
    : performedAtValue.getTime() < absoluteMinimumDate.getTime()
      ? `No puede ser anterior al ${minimumDateLabel}.`
      : performedAtValue.getTime() > validationNow + 5 * 60_000
        ? 'La fecha no puede estar en el futuro.'
        : null;
  const isCorrectingLatestRecord = Boolean(
    correctableRecord
    && correctableRecord.resetsPreventivePlan
    && correctableRecord.serviceHours === machine.lastServiceHours
    && serviceHours < machine.lastServiceHours,
  );
  const minimumAllowedHours = isCorrectingLatestRecord
    ? correctionMinimumHours
    : machine.lastServiceHours;
  const serviceHoursAreValid = Number.isFinite(serviceHours)
    && serviceHours >= minimumAllowedHours
    && serviceHours <= machine.hours;
  const serviceHoursValidationMessage = !form.serviceHours.trim() || !Number.isFinite(serviceHours)
    ? 'Escribe una lectura válida.'
    : serviceHours < minimumAllowedHours
      ? `No puede ser menor que el servicio anterior (${formatHours(minimumAllowedHours)} h).`
      : serviceHours > machine.hours
        ? `No puede superar el horómetro actual (${formatHours(machine.hours)} h).`
        : null;
  const projectedNextService = serviceHoursAreValid
    ? serviceHours + machine.maintenanceInterval
    : getNextServiceAt(machine);
  const projectedStatus = form.resetsPreventivePlan && serviceHoursAreValid
    ? calculateMachineStatus(machine.hours, serviceHours, machine.maintenanceInterval)
    : machine.status;

  function update<Key extends keyof MaintenanceForm>(key: Key, value: MaintenanceForm[Key]) {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  function changeMaintenanceType(value: MaintenanceType) {
    setForm((current) => ({
      ...current,
      maintenanceType: value,
      resetsPreventivePlan: value === 'Preventivo',
    }));
    setError(null);
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const performedAt = new Date(form.performedAt);

    if (fairMode && (!fairMaintenanceChoice || !form.partsUsed.trim() || !fairResetChoice)) {
      setError('Completa el tipo de intervención, los insumos utilizados y la decisión sobre el ciclo preventivo.');
      return;
    }
    if (!form.completedTask.trim() || !form.workSummary.trim()) {
      setError('Describe la tarea ejecutada y el trabajo que realmente se realizó.');
      return;
    }
    if (!form.technician.trim() || !form.source.trim()) {
      setError('Registra el técnico responsable y la fuente o evidencia de la intervención.');
      return;
    }
    if (!serviceHoursAreValid) {
      setError(`Las horas del servicio deben estar entre ${formatHours(minimumAllowedHours)} h y ${formatHours(machine.hours)} h.`);
      return;
    }
    if (dateValidationMessage) {
      setError(dateValidationMessage);
      document.getElementById('maintenance-date')?.focus();
      return;
    }

    if (isCorrectingLatestRecord && (!correction.responsible.trim() || !correction.reason.trim() || !form.resetsPreventivePlan)) {
      setError('Para corregir indica el responsable y el motivo, y conserva el reinicio del ciclo preventivo.');
      return;
    }
    const id = isCorrectingLatestRecord
      ? correctableRecord!.id
      : typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `maintenance-${Date.now()}`;

    onSave({
      id,
      machineId: machine.id,
      maintenanceType: form.maintenanceType,
      performedAt: performedAt.toISOString(),
      serviceHours,
      technician: form.technician.trim(),
      completedTask: form.completedTask.trim(),
      workSummary: form.workSummary.trim(),
      partsUsed: form.partsUsed.trim(),
      observations: form.observations.trim(),
      source: form.source.trim(),
      resetsPreventivePlan: form.resetsPreventivePlan,
      dataStatus: form.dataStatus,
    }, isCorrectingLatestRecord ? correction : undefined);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`maintenance-dialog sm:max-w-[820px]${fairMode ? ' fair-maintenance-dialog' : ''}`} showCloseButton>
        <DialogHeader className="maintenance-dialog-head">
          <div className="maintenance-dialog-icon"><Wrench /></div>
          <div>
            <div className="maintenance-title-line"><Badge>{fairMode ? 'MODO FERIA · SIMULACIÓN' : 'INTERVENCIÓN EJECUTADA'}</Badge><span>CIERRE DEL CICLO PREVENTIVO</span></div>
            <DialogTitle>{fairMode ? 'Registrar servicio de ejemplo' : `Registrar mantenimiento de ${machine.name}`}</DialogTitle>
            <DialogDescription>{fairMode ? 'Completa ocho decisiones guiadas. Toda la información necesaria está en la tarjeta de misión; puedes usar un alias.' : `${machine.id} · Documenta lo realizado y decide si esta intervención reinicia el contador del plan.`}</DialogDescription>
          </div>
        </DialogHeader>

        <form className="maintenance-form" onSubmit={submit}>
          <div className="maintenance-context-strip">
            <div><span>ESTADO ACTUAL</span><strong>{machine.status}</strong></div>
            <div><span>HORÓMETRO</span><strong>{formatHours(machine.hours)} h</strong></div>
            <div><span>ÚLTIMO SERVICIO</span><strong>{formatHours(machine.lastServiceHours)} h</strong></div>
            <div><span>INTERVALO DEL PLAN</span><strong>{formatHours(machine.maintenanceInterval)} h</strong></div>
          </div>

          {fairMode ? <>
            <p className="fair-form-note">Reto guiado: compara cada opción con la tarjeta de misión. La fecha y el estado demostrativo ya están precargados.</p>
            <div className="maintenance-form-grid">
              <label className="form-field" htmlFor="fair-hours"><span>1. Horas del servicio</span><Input id="fair-hours" type="number" inputMode="decimal" required min={machine.lastServiceHours} max={machine.hours} step="0.1" placeholder="Tarjeta: 2500" value={form.serviceHours} onChange={event => update('serviceHours', event.target.value)} /><small>{serviceHoursValidationMessage ?? 'El horómetro actual no retrocede.'}</small></label>
              <label className="form-field" htmlFor="fair-technician"><span>2. Tu nombre o alias</span><Input id="fair-technician" required maxLength={80} autoComplete="off" placeholder="Ej. Visitante" value={form.technician} onChange={event => update('technician', event.target.value)} /></label>
              <label className="form-field" htmlFor="fair-type"><span>3. Tipo de intervención</span><NativeSelect id="fair-type" required className="form-native-select" value={fairMaintenanceChoice} onChange={event => { setFairMaintenanceChoice(event.target.value); changeMaintenanceType(event.target.value as MaintenanceType); }}><NativeSelectOption value="">Selecciona el tipo</NativeSelectOption><NativeSelectOption value="Preventivo">Preventivo</NativeSelectOption><NativeSelectOption value="Correctivo">Correctivo</NativeSelectOption><NativeSelectOption value="Inspección">Inspección</NativeSelectOption></NativeSelect></label>
              <label className="form-field" htmlFor="fair-parts"><span>4. Repuestos o insumos</span><NativeSelect id="fair-parts" required className="form-native-select" value={form.partsUsed} onChange={event => update('partsUsed', event.target.value)}><NativeSelectOption value="">Selecciona los insumos</NativeSelectOption><NativeSelectOption value="Aceite ISO VG 46 y filtro">Aceite ISO VG 46 y filtro</NativeSelectOption><NativeSelectOption value="Correa y rodamientos">Correa y rodamientos</NativeSelectOption><NativeSelectOption value="Ninguno">Ninguno</NativeSelectOption></NativeSelect></label>
              <label className="form-field maintenance-full" htmlFor="fair-task"><span>5. Tarea ejecutada</span><NativeSelect id="fair-task" required className="form-native-select" value={form.completedTask} onChange={event => update('completedTask', event.target.value)}><NativeSelectOption value="">Selecciona la tarea de la tarjeta</NativeSelectOption><NativeSelectOption value={machine.nextTask}>Cambio de aceite y revisión de filtro</NativeSelectOption><NativeSelectOption value="Cambio de correa y ajuste de poleas">Cambio de correa y ajuste de poleas</NativeSelectOption><NativeSelectOption value="Inspección eléctrica general">Inspección eléctrica general</NativeSelectOption></NativeSelect></label>
              <label className="form-field maintenance-full" htmlFor="fair-summary"><span>6. Trabajo realizado</span><NativeSelect id="fair-summary" required className="form-native-select" value={form.workSummary} onChange={event => update('workSummary', event.target.value)}><NativeSelectOption value="">Selecciona el trabajo simulado</NativeSelectOption><NativeSelectOption value="Cambio de aceite y revisión de filtro completados en el ejercicio simulado.">Aceite sustituido y filtro revisado</NativeSelectOption><NativeSelectOption value="Solo se inspeccionó visualmente el equipo.">Solo inspección visual</NativeSelectOption><NativeSelectOption value="Se cambió la correa y se alinearon las poleas.">Correa cambiada y poleas alineadas</NativeSelectOption></NativeSelect></label>
              <label className="form-field" htmlFor="fair-source"><span>7. Fuente o evidencia</span><NativeSelect id="fair-source" required className="form-native-select" value={form.source} onChange={event => update('source', event.target.value)}><NativeSelectOption value="">Selecciona la evidencia</NativeSelectOption><NativeSelectOption value="OT-FERIA-024 · lista de chequeo simulada">OT-FERIA-024 · lista de chequeo</NativeSelectOption><NativeSelectOption value="Comentario verbal sin soporte">Comentario verbal sin soporte</NativeSelectOption><NativeSelectOption value="Sin evidencia disponible">Sin evidencia</NativeSelectOption></NativeSelect></label>
              <label className="form-field" htmlFor="fair-reset"><span>8. ¿Reinicia el plan?</span><NativeSelect id="fair-reset" required className="form-native-select" value={fairResetChoice} onChange={event => { setFairResetChoice(event.target.value); update('resetsPreventivePlan', event.target.value === 'yes'); }}><NativeSelectOption value="">Selecciona una decisión</NativeSelectOption><NativeSelectOption value="yes">Sí, la tarea preventiva se completó</NativeSelectOption><NativeSelectOption value="no">No, conservar el ciclo anterior</NativeSelectOption></NativeSelect></label>
            </div>
          </> : <div className="maintenance-form-grid">
            <label className="form-field" htmlFor="maintenance-type"><span><Wrench /> Tipo de intervención</span><NativeSelect id="maintenance-type" className="form-native-select" value={form.maintenanceType} onChange={(event) => changeMaintenanceType(event.target.value as MaintenanceType)}><NativeSelectOption value="Preventivo">Preventivo</NativeSelectOption><NativeSelectOption value="Correctivo">Correctivo</NativeSelectOption><NativeSelectOption value="Inspección">Inspección</NativeSelectOption></NativeSelect><small>El tipo no determina por sí solo si se reinicia el plan.</small></label>
            <label className="form-field" htmlFor="maintenance-date"><span><CalendarDays /> Fecha y hora de ejecución</span><Input id="maintenance-date" type="datetime-local" min={toLocalDateTimeValue(absoluteMinimumDate)} max={toLocalDateTimeValue(new Date())} value={form.performedAt} aria-invalid={Boolean(dateValidationMessage)} aria-describedby="maintenance-date-error" onInput={(event) => update('performedAt', (event.target as HTMLInputElement).value)} />{dateValidationMessage && <small id="maintenance-date-error" className="field-error" role="alert">{dateValidationMessage}</small>}</label>
            <label className="form-field" htmlFor="maintenance-hours">
              <span><Gauge /> Horas al realizar el servicio</span>
              <Input id="maintenance-hours" type="number" min={correctableRecord ? correctionMinimumHours : machine.lastServiceHours} max={machine.hours} step="0.1" value={form.serviceHours} aria-invalid={!serviceHoursAreValid} aria-describedby="maintenance-hours-help" onChange={(event) => update('serviceHours', event.target.value)} />
              <small id="maintenance-hours-help">No modifica el horómetro actual; ubica la intervención en la línea de tiempo.</small>
              {correctableRecord && correctionMinimumHours + machine.maintenanceInterval <= machine.hours && (
                <button className="maintenance-scheduled-hours" type="button" onClick={() => update('serviceHours', String(correctionMinimumHours + machine.maintenanceInterval))}>
                  Usar hora programada: {formatHours(correctionMinimumHours + machine.maintenanceInterval)} h
                </button>
              )}
            </label>
            <label className="form-field" htmlFor="maintenance-technician"><span><UserRound /> Técnico responsable</span><Input id="maintenance-technician" value={form.technician} onChange={(event) => update('technician', event.target.value)} placeholder="Ej. Carlos Pérez" /></label>
            <label className="form-field maintenance-full" htmlFor="maintenance-task"><span><ClipboardCheck /> Tarea ejecutada</span><Input id="maintenance-task" value={form.completedTask} onChange={(event) => update('completedTask', event.target.value)} placeholder="Describe la intervención completada" /></label>
            <label className="form-field maintenance-full" htmlFor="maintenance-summary"><span><CheckCircle2 /> Trabajo realizado</span><Textarea id="maintenance-summary" value={form.workSummary} onChange={(event) => update('workSummary', event.target.value)} placeholder="Explica concretamente qué se inspeccionó, ajustó, limpió o reemplazó." /></label>
            <label className="form-field" htmlFor="maintenance-parts"><span><PackageOpen /> Repuestos o insumos</span><Input id="maintenance-parts" value={form.partsUsed} onChange={(event) => update('partsUsed', event.target.value)} placeholder="Ej. Aceite ISO VG 46 y filtro" /><small>Opcional. Escribe “ninguno” únicamente si fue comprobado.</small></label>
            <label className="form-field" htmlFor="maintenance-source"><span><Database /> Fuente o evidencia</span><Input id="maintenance-source" value={form.source} onChange={(event) => update('source', event.target.value)} placeholder="Ej. Orden OT-024 y lista de chequeo" /><small>Documento, fotografía, orden o revisión que respalda el registro.</small></label>
            <label className="form-field maintenance-full" htmlFor="maintenance-observations"><span><AlertTriangle /> Hallazgos u observaciones</span><Textarea id="maintenance-observations" value={form.observations} onChange={(event) => update('observations', event.target.value)} placeholder="Opcional: condición encontrada, anomalías pendientes o recomendaciones." /></label>
            <label className="form-field" htmlFor="maintenance-validation"><span><ShieldCheck /> Estado de validación</span><NativeSelect id="maintenance-validation" className="form-native-select" value={form.dataStatus} onChange={(event) => update('dataStatus', event.target.value as DataStatus)}><NativeSelectOption value="Demostrativo">Demostrativo · prueba</NativeSelectOption><NativeSelectOption value="Pendiente de validación">Pendiente · requiere revisión</NativeSelectOption><NativeSelectOption value="Validado">Validado · evidencia confirmada</NativeSelectOption></NativeSelect></label>
            <label className={`maintenance-reset-control ${form.resetsPreventivePlan ? 'active' : ''}`} htmlFor="maintenance-reset">
              <Checkbox id="maintenance-reset" checked={form.resetsPreventivePlan} onCheckedChange={(checked) => update('resetsPreventivePlan', checked)} />
              <RotateCcw />
              <span><strong>Reiniciar ciclo preventivo</strong><small>Actívalo solo si esta intervención cumplió la tarea del plan y su intervalo debe comenzar desde estas horas.</small></span>
            </label>
          </div>}

          {isCorrectingLatestRecord && <fieldset className="maintenance-correction-fields"><legend>Corrección con trazabilidad</legend><p>Se conservará una copia completa del registro anterior. Confirma los datos de la intervención original, incluida su fecha.</p><label className="form-field" htmlFor="correction-person">Persona que corrige<Input id="correction-person" required value={correction.responsible} onChange={event => setCorrection({ ...correction, responsible: event.target.value })} /></label><label className="form-field" htmlFor="correction-reason">Motivo de la corrección<Textarea id="correction-reason" required value={correction.reason} onChange={event => setCorrection({ ...correction, reason: event.target.value })} /></label></fieldset>}
          <div className={`maintenance-result-preview ${!serviceHoursAreValid ? 'invalid' : isCorrectingLatestRecord ? 'correction' : form.resetsPreventivePlan ? 'reset' : 'unchanged'}`}>
            {!serviceHoursAreValid ? <AlertTriangle /> : isCorrectingLatestRecord ? <ClipboardCheck /> : <RotateCcw />}
            <div>
              <span>{isCorrectingLatestRecord ? 'CORRECCIÓN DEL ÚLTIMO REGISTRO' : 'RESULTADO AL GUARDAR'}</span>
              <strong>{!serviceHoursAreValid ? 'Revisa las horas del servicio' : form.resetsPreventivePlan ? `Próximo servicio a las ${formatHours(projectedNextService)} h` : 'El ciclo preventivo no cambiará'}</strong>
              <small>{serviceHoursValidationMessage ?? (isCorrectingLatestRecord ? `Conservará la versión anterior del servicio guardado a las ${formatHours(machine.lastServiceHours)} h; no creará un duplicado.` : form.resetsPreventivePlan ? `El estado calculado quedará como “${projectedStatus}”.` : `La máquina conservará su estado “${machine.status}” y su base de ${formatHours(machine.lastServiceHours)} h.`)}</small>
              {fairMode && serviceHoursAreValid && <small>{projectedNextService > machine.hours ? `${formatHours(projectedNextService - machine.hours)} h restantes.` : `Servicio vencido por ${formatHours(machine.hours - projectedNextService)} h.`} Horómetro actual: {formatHours(machine.hours)} h.</small>}
            </div>
          </div>

          {form.maintenanceType !== 'Preventivo' && form.resetsPreventivePlan && <div className="maintenance-caution"><AlertTriangle /><span>Una intervención {form.maintenanceType.toLowerCase()} solo debe reiniciar el plan si también cumplió completamente la tarea preventiva programada.</span></div>}
          {error && <div className="maintenance-error" role="alert"><AlertTriangle /> {error}</div>}

          <DialogFooter className="maintenance-dialog-actions">
            <div><ShieldCheck /><span>Si reinicias el plan, el índice preventivo se recalcula desde estas horas. No diagnostica la condición física de la máquina.</span></div>
            <div><Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button><Button type="submit"><Save data-icon="inline-start" /> Guardar mantenimiento</Button></div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
