import { calculateMachineStatus, type Machine } from './machines';
import type { MaintenanceCase } from './maintenance-cases';
import type { MaintenanceRecord } from './maintenance-records';
import type { MeterReading } from './meter-readings';
import type { AssetDocument } from './documents';

export type MantisData = { machines: Machine[]; cases: MaintenanceCase[]; readings: MeterReading[]; maintenance: MaintenanceRecord[]; documents: AssetDocument[] };
export const STORAGE_KEY = 'mantis-ia-snapshot-v1';
export const RECOVERY_KEY = 'mantis-ia-before-restore-v1';
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
type Row = Record<string, unknown>;
function object(value: unknown): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Estructura de respaldo inválida.');
  return value as Row;
}
function strings(row: Row, fields: string[]) {
  for (const field of fields) if (typeof row[field] !== 'string') throw new Error(`Campo inválido: ${field}.`);
}
function numbers(row: Row, fields: string[]) {
  for (const field of fields) if (typeof row[field] !== 'number' || !Number.isFinite(row[field]) || (row[field] as number) < 0) throw new Error(`Número inválido: ${field}.`);
}
function choice(value: unknown, choices: string[]) {
  if (typeof value !== 'string' || !choices.includes(value)) throw new Error('Estado o categoría no reconocido.');
}
function date(value: unknown) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new Error('Fecha inválida en el respaldo.');
}
const dataStates = ['Demostrativo', 'Pendiente de validación', 'Validado'];
export function validateData(value: unknown): MantisData {
  const data = object(value);
  const groups = ['machines', 'cases', 'readings', 'maintenance', 'documents'];
  for (const group of groups) {
    if (!Array.isArray(data[group]) || data[group].length > 20000) throw new Error(`Colección inválida: ${group}.`);
    const ids = new Set<string>();
    for (const item of data[group]) {
      const row = object(item);
      strings(row, ['id']);
      const id = row.id as string;
      if (!id.trim() || ids.has(id)) throw new Error(`Identificador vacío o duplicado en ${group}.`);
      ids.add(id);
    }
  }
  const machines = data.machines as Row[];
  if (!machines.length) throw new Error('El respaldo debe contener al menos una máquina.');
  for (const row of machines) {
    strings(row, ['name', 'type', 'manufacturer', 'model', 'serialNumber', 'location', 'lastService', 'nextTask', 'function', 'operatingContext', 'performanceStandard', 'source']);
    numbers(row, ['hours', 'lastServiceHours', 'maintenanceInterval', 'health']);
    if (!(row.maintenanceInterval as number) || (row.lastServiceHours as number) > (row.hours as number) || (row.health as number) > 100) throw new Error('Contadores de máquina incoherentes.');
    choice(row.dataStatus, dataStates);
    choice(row.status, ['Operativa', 'Atención próxima', 'Vencida']);
  }
  const ids = new Set(machines.map(row => row.id));
  for (const group of groups.slice(1)) for (const row of data[group] as Row[]) {
    strings(row, ['machineId']);
    if (!ids.has(row.machineId)) throw new Error('Hay registros vinculados a una máquina inexistente.');
  }
  for (const row of data.readings as Row[]) {
    strings(row, ['responsible', 'source', 'note']);
    numbers(row, ['previousHours', 'currentHours', 'addedHours']);
    if (Math.abs((row.currentHours as number) - (row.previousHours as number) - (row.addedHours as number)) > 0.00001) throw new Error('Diferencia de lectura incoherente.');
    date(row.recordedAt); choice(row.dataStatus, dataStates);
  }
  for (const row of data.maintenance as Row[]) {
    strings(row, ['technician', 'completedTask', 'workSummary', 'partsUsed', 'observations', 'source']);
    numbers(row, ['serviceHours']); date(row.performedAt); choice(row.dataStatus, dataStates);
    choice(row.maintenanceType, ['Preventivo', 'Correctivo', 'Inspección']);
    if (typeof row.resetsPreventivePlan !== 'boolean') throw new Error('Reinicio preventivo inválido.');
    if (row.correctionHistory !== undefined) {
      if (!Array.isArray(row.correctionHistory)) throw new Error('Historial de correcciones inválido.');
      for (const entry of row.correctionHistory) {
        const correction = object(entry);
        strings(correction, ['responsible', 'reason']); date(correction.at);
        if (!(correction.responsible as string).trim() || !(correction.reason as string).trim()) throw new Error('Corrección sin responsable o motivo.');
        for (const value of [correction.before, correction.after]) {
          const snapshot = object(value);
          strings(snapshot, ['id', 'machineId', 'technician', 'completedTask', 'workSummary', 'partsUsed', 'observations', 'source']);
          numbers(snapshot, ['serviceHours']); date(snapshot.performedAt);
          choice(snapshot.dataStatus, dataStates); choice(snapshot.maintenanceType, ['Preventivo', 'Correctivo', 'Inspección']);
          if (snapshot.id !== row.id || snapshot.machineId !== row.machineId || typeof snapshot.resetsPreventivePlan !== 'boolean' || snapshot.correctionHistory !== undefined) throw new Error('Versión de mantenimiento inválida.');
        }
      }
    }
  }
  for (const row of data.cases as Row[]) {
    strings(row, ['title', 'observation', 'functionSnapshot', 'performanceStandardSnapshot', 'functionalFailure', 'failureMode', 'failureCause', 'failureEffect', 'consequenceReason', 'proposedTask', 'intervalTrigger', 'source', 'reviewedBy']);
    date(row.createdAt); numbers(row, ['completeness']);
    if (row.updatedAt !== undefined) date(row.updatedAt);
    if ((row.completeness as number) > 100 || typeof row.expertApproved !== 'boolean' || !Array.isArray(row.consequences)) throw new Error('Caso RCM inválido.');
    for (const consequence of row.consequences) choice(consequence, ['Seguridad', 'Ambiental', 'Operacional', 'No operacional']);
    choice(row.reviewStatus, ['Borrador', 'Listo para revisión', 'Validado por técnico']);
    choice(row.taskStrategy, ['Por condición', 'Restauración programada', 'Sustitución programada', 'Búsqueda de falla', 'Operar hasta fallar', 'Rediseño']);
  }
  for (const row of data.documents as Row[]) {
    strings(row, ['title', 'fileName', 'responsible', 'version', 'source']); date(row.uploadedAt);
    choice(row.status, ['Vigente', 'Pendiente de validación', 'Vencido']);
    choice(row.category, ['Manual técnico', 'Ficha técnica', 'Orden de trabajo', 'Evidencia', 'Seguridad', 'Certificado']);
    for (const field of ['validatedBy', 'validationNote']) if (row[field] !== undefined) strings(row, [field]);
    if (row.validatedAt !== undefined) date(row.validatedAt);
    if (row.validationHistory !== undefined) {
      if (!Array.isArray(row.validationHistory)) throw new Error('Historial documental inválido.');
      for (const entry of row.validationHistory) {
        const review = object(entry); strings(review, ['responsible']); date(review.at);
        choice(review.action, ['Validado', 'Actualizado', 'Reabierto']);
        if (review.note !== undefined) strings(review, ['note']);
      }
    }
  }
  // Recalcular el estado operativo; nunca elevar la validación técnica al importar.
  const result = structuredClone(data) as MantisData;
  result.machines = result.machines.map(machine => ({ ...machine, status: calculateMachineStatus(machine.hours, machine.lastServiceHours, machine.maintenanceInterval) }));
  return result;
}
export function serializeBackup(data: MantisData) {
  return JSON.stringify({ application: 'Mantis', version: 1, exportedAt: new Date().toISOString(), data: validateData(data) }, null, 2);
}
export function parseBackup(text: string): MantisData {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('El respaldo supera 10 MB.');
  const envelope = object(JSON.parse(text));
  if (!['Mantis', 'Mantis IA'].includes(String(envelope.application)) || envelope.version !== 1) throw new Error('No es un respaldo compatible de Mantis (versión 1).');
  date(envelope.exportedAt);
  return validateData(envelope.data);
}
export function saveSnapshot(storage: Pick<Storage, 'setItem'>, data: MantisData) {
  const serialized = serializeBackup(data);
  if (new TextEncoder().encode(serialized).length > MAX_BACKUP_BYTES) throw new Error('Los datos superan el límite de respaldo de 10 MB.');
  storage.setItem(STORAGE_KEY, serialized);
}
export function restoreSnapshot(storage: Pick<Storage, 'getItem' | 'setItem'>, current: MantisData, incoming: MantisData, preserveOriginal = false) {
  const next = serializeBackup(incoming);
  if (new TextEncoder().encode(next).length > MAX_BACKUP_BYTES) throw new Error('El respaldo supera 10 MB.');
  const previous = preserveOriginal ? storage.getItem(STORAGE_KEY) ?? serializeBackup(current) : serializeBackup(current);
  // Si cualquiera de las escrituras falla, no se cambia la interfaz. setItem es atómico por clave.
  storage.setItem(RECOVERY_KEY, previous);
  storage.setItem(STORAGE_KEY, next);
}
