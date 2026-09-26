import type { DataStatus } from '@/lib/machines';

export type MaintenanceType = 'Preventivo' | 'Correctivo' | 'Inspección';

export type MaintenanceSnapshot = {
  id: string;
  machineId: string;
  maintenanceType: MaintenanceType;
  performedAt: string;
  serviceHours: number;
  technician: string;
  completedTask: string;
  workSummary: string;
  partsUsed: string;
  observations: string;
  source: string;
  resetsPreventivePlan: boolean;
  dataStatus: DataStatus;
};

export type CorrectionReason = { responsible: string; reason: string };
export type MaintenanceRecord = MaintenanceSnapshot & {
  correctionHistory?: (CorrectionReason & { at: string; before: MaintenanceSnapshot; after: MaintenanceSnapshot })[];
};

export function sortMaintenanceByExecution(records: readonly MaintenanceRecord[]): MaintenanceRecord[] {
  const timestamp = (record: MaintenanceRecord) => {
    const value = Date.parse(record.performedAt);
    return Number.isFinite(value) ? value : -Infinity;
  };
  return [...records].sort((a, b) => timestamp(b) - timestamp(a));
}

export function correctMaintenanceRecord(previous: MaintenanceRecord, next: MaintenanceRecord, correction: CorrectionReason): MaintenanceRecord {
  if (previous.id !== next.id || previous.machineId !== next.machineId) throw new Error('La corrección debe pertenecer al mismo mantenimiento.');
  if (!correction.responsible.trim() || !correction.reason.trim()) throw new Error('Indica quién corrige y el motivo.');
  if (previous.resetsPreventivePlan && !next.resetsPreventivePlan) throw new Error('La corrección debe conservar el reinicio del ciclo preventivo.');
  const { correctionHistory: history = [], ...before } = previous;
  const { correctionHistory: ignored, ...after } = next;
  void ignored;
  return structuredClone({ ...after, correctionHistory: [...history, { responsible: correction.responsible.trim(), reason: correction.reason.trim(), at: new Date().toISOString(), before, after }] });
}

export function formatMaintenanceDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha sin registrar';

  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatMaintenanceDay(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha válida';

  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}
