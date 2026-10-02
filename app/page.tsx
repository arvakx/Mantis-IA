'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Activity, AlertTriangle, ArrowUpRight, Bell, Bot, CheckCircle2, ClipboardCheck,
  ChevronRight, Clock3, FileText, FolderOpen, Gauge,
  LayoutDashboard, Menu, Pencil, Plus, RotateCcw, ScanLine, Search, Send, Settings,
  ShieldCheck, Sparkles, Wrench,
} from 'lucide-react';

import { MachineEditorSheet } from '@/components/machine-editor-sheet';
import { DocumentLibrary } from '@/components/document-library';
import { BackupDialog, downloadText } from '@/components/backup-dialog';
import { STORAGE_KEY, RECOVERY_KEY, parseBackup, validateData, saveSnapshot, restoreSnapshot, type MantisData } from '@/lib/backup';
import { MaintenanceCaseWorkspace } from '@/components/maintenance-case-workspace';
import { MaintenanceRecordDialog } from '@/components/maintenance-record-dialog';
import { MachineProfileSheet } from '@/components/machine-profile-sheet';
import { MeterReadingDialog } from '@/components/meter-reading-dialog';
import { ExperimentRunner } from '@/components/experiment-runner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle,
} from '@/components/ui/sheet';
import {
  ATTENTION_THRESHOLD,
  calculateMachineStatus,
  calculatePreventiveIndex,
  formatHours,
  getNextServiceAt,
  getServiceProgress,
  initialMachines,
  statusStyles,
  type Machine,
  type MachineStatus,
} from '@/lib/machines';
import { migrateMaintenanceCase, type MaintenanceCase } from '@/lib/maintenance-cases';
import { correctMaintenanceRecord, type CorrectionReason, formatMaintenanceDate, formatMaintenanceDay, sortMaintenanceByExecution, type MaintenanceRecord } from '@/lib/maintenance-records';
import { formatReadingDate, type MeterReading } from '@/lib/meter-readings';
import { estimateDailyUsage, forecastNextService, formatForecastDate } from '@/lib/usage-forecast';
import { initialDocuments, migrateStoredDocument, type AssetDocument } from '@/lib/documents';
import { experimentScenarios, getExperimentScenario, type ExperimentScenarioId } from '@/lib/experiment-scenarios';
import {
  EXPERIMENT_ACTIVE_KEY,
  EXPERIMENT_RESULTS_KEY,
  cancelExperimentSession,
  createExperimentSession,
  experimentSessionsToCsv,
  type ExperimentPhase,
  type ExperimentSession,
} from '@/lib/experiment-session';

type WebMcpContext = {
  registerTool: (
    tool: {
      name: string;
      title: string;
      description: string;
      inputSchema: Record<string, unknown>;
      annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
      execute: (input: unknown) => unknown;
    },
    options?: { signal?: AbortSignal },
  ) => void | Promise<void>;
};

type ActiveView = 'overview' | 'machines' | 'documents';

const navItems = [
  { id: 'overview' as const, label: 'Centro operativo', icon: LayoutDashboard },
  { id: 'machines' as const, label: 'Máquinas', icon: Gauge },
  { id: 'documents' as const, label: 'Documentación', icon: FolderOpen },
];

const MACHINES_STORAGE_KEY = 'mantis-ia-assets-v1';
const CASES_STORAGE_KEY = 'mantis-ia-rcm-cases-v1';
const READINGS_STORAGE_KEY = 'mantis-ia-meter-readings-v1';
const MAINTENANCE_STORAGE_KEY = 'mantis-ia-maintenance-records-v1';
const DOCUMENTS_STORAGE_KEY = 'mantis-ia-documents-v1';
const EXPERIMENT_MODE_SESSION_KEY = 'mantis-experiment-mode-v1';
const LEGACY_PENDING_STANDARD = 'Pendiente de validación con el experto de mantenimiento.';
const EXPERIMENT_PARTICIPANT_CODES = Array.from({ length: 10 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`);
// Conservamos el prototipo de asistencia sin exponerlo hasta integrar y validar una función real.
const AI_FEATURES_ENABLED = false;
const EXPERIMENT_RESET_CODE = 'MANTIS';

type StoredMachine = Omit<Machine, 'lastServiceHours' | 'maintenanceInterval' | 'manufacturer' | 'model' | 'serialNumber'> & {
  lastServiceHours?: number;
  maintenanceInterval?: number;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  dueAt?: number;
};

function migrateStoredMachine(machine: StoredMachine): Machine {
  const seededMachine = initialMachines.find((item) => item.id === machine.id);
  const legacyDueAt = Number(machine.dueAt);
  const lastServiceHours = Number.isFinite(machine.lastServiceHours)
    ? Number(machine.lastServiceHours)
    : seededMachine?.lastServiceHours ?? 0;
  const maintenanceInterval = Number.isFinite(machine.maintenanceInterval) && Number(machine.maintenanceInterval) > 0
    ? Number(machine.maintenanceInterval)
    : seededMachine?.maintenanceInterval ?? (Number.isFinite(legacyDueAt) ? Math.max(legacyDueAt - lastServiceHours, 1) : 500);
  const migrated = { ...machine };
  delete migrated.dueAt;

  return {
    ...migrated,
    origin: machine.origin ?? (seededMachine ? 'factory' : 'user'),
    manufacturer: typeof machine.manufacturer === 'string' ? machine.manufacturer : '',
    model: typeof machine.model === 'string' ? machine.model : '',
    serialNumber: typeof machine.serialNumber === 'string' ? machine.serialNumber : '',
    lastServiceHours,
    maintenanceInterval,
    status: calculateMachineStatus(machine.hours, lastServiceHours, maintenanceInterval),
    performanceStandard: machine.performanceStandard === LEGACY_PENDING_STANDARD ? '' : machine.performanceStandard,
  };
}

export default function Home() {
  const [machines, setMachines] = useState(initialMachines);
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [selectedId, setSelectedId] = useState('COMP-01');
  const [filter, setFilter] = useState<'Todas' | MachineStatus | 'Validados'>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assetProfileOpen, setAssetProfileOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'create' | 'edit'>('create');
  const [storageReady, setStorageReady] = useState(false);
  const [maintenanceCases, setMaintenanceCases] = useState<MaintenanceCase[]>([]);
  const [meterReadings, setMeterReadings] = useState<MeterReading[]>([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState<MaintenanceRecord[]>([]);
  const [documents, setDocuments] = useState<AssetDocument[]>(initialDocuments);
  const [caseWorkspaceOpen, setCaseWorkspaceOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<MaintenanceCase | undefined>();
  const [readingDialogOpen, setReadingDialogOpen] = useState(false);
  const [maintenanceDialogOpen, setMaintenanceDialogOpen] = useState(false);
  const [resetDemoOpen, setResetDemoOpen] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState('');
  const [experimentScenarioId, setExperimentScenarioId] = useState<ExperimentScenarioId>('A');
  const [experimentParticipantCode, setExperimentParticipantCode] = useState('');
  const [experimentPhase, setExperimentPhase] = useState<ExperimentPhase>('Definitiva');
  const [experimentProfile, setExperimentProfile] = useState('Estudiante');
  const [activeExperiment, setActiveExperiment] = useState<ExperimentSession | null>(null);
  const [experimentResults, setExperimentResults] = useState<ExperimentSession[]>([]);
  const [experimentStorageReady, setExperimentStorageReady] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [experimentModeEnabled, setExperimentModeEnabled] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [assistantReply, setAssistantReply] = useState<string | null>(null);
  const [assistantSource, setAssistantSource] = useState('Plan preventivo registrado');
  const [notice, setNotice] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredMachines = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase('es');
    return machines.filter((machine) => {
      const matchesStatus = filter === 'Todas'
        || (filter === 'Validados' ? machine.dataStatus === 'Validado' : machine.status === filter);
      const searchableText = `${machine.id} ${machine.name} ${machine.type} ${machine.manufacturer} ${machine.model} ${machine.serialNumber} ${machine.location}`.toLocaleLowerCase('es');
      return matchesStatus && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });
  }, [filter, machines, searchQuery]);
  // Las acciones explícitas trabajan siempre con el id solicitado. El filtro solo
  // decide qué filas se ven; nunca puede sustituir silenciosamente la máquina de un diálogo.
  const selected = machines.find((machine) => machine.id === selectedId)
    ?? filteredMachines[0]
    ?? machines[0]
    ?? initialMachines[0];
  useEffect(() => {
    if (filteredMachines.length === 0 || filteredMachines.some((machine) => machine.id === selectedId)) return;
    const timer = window.setTimeout(() => setSelectedId(filteredMachines[0].id), 0);
    return () => window.clearTimeout(timer);
  }, [filteredMachines, selectedId]);
  const overdueCount = machines.filter((machine) => machine.status === 'Vencida').length;
  const warningCount = machines.filter((machine) => machine.status === 'Atención próxima').length;
  const attentionCount = overdueCount + warningCount;
  const validatedCount = machines.filter((machine) => machine.dataStatus === 'Validado').length;
  const validatedPercent = machines.length > 0 ? Math.round((validatedCount / machines.length) * 100) : 0;
  const priorityMachines = useMemo(() => machines
    .filter((machine) => machine.status !== 'Operativa')
    .slice()
    .sort((a, b) => {
      const rank: Record<MachineStatus, number> = { Vencida: 0, 'Atención próxima': 1, Operativa: 2 };
      return rank[a.status] - rank[b.status] || (getNextServiceAt(a) - a.hours) - (getNextServiceAt(b) - b.hours);
    })
    .slice(0, 3), [machines]);
  const selectedReadings = useMemo(
    () => meterReadings.filter((reading) => reading.machineId === selected.id),
    [meterReadings, selected.id],
  );
  const selectedMaintenanceRecords = useMemo(
    () => sortMaintenanceByExecution(maintenanceRecords.filter((record) => record.machineId === selected.id)),
    [maintenanceRecords, selected.id],
  );
  const selectedDocuments = useMemo(
    () => documents.filter((document) => document.machineId === selected.id),
    [documents, selected.id],
  );
  const selectedActivityItems = useMemo(() => [
    ...maintenanceRecords
      .filter((record) => record.machineId === selected.id)
      .map((record) => ({ id: record.id, kind: 'maintenance' as const, at: record.performedAt, title: record.completedTask, detail: `${record.maintenanceType} · ${record.technician}` })),
    ...maintenanceCases
      .filter((maintenanceCase) => maintenanceCase.machineId === selected.id)
      .map((maintenanceCase) => ({ id: maintenanceCase.id, kind: 'rcm' as const, at: maintenanceCase.createdAt, title: maintenanceCase.title, detail: `${maintenanceCase.id} · ${maintenanceCase.reviewStatus}` })),
    ...meterReadings
      .filter((reading) => reading.machineId === selected.id)
      .map((reading) => ({ id: reading.id, kind: 'reading' as const, at: reading.recordedAt, title: `${formatHours(reading.currentHours)} h registradas`, detail: reading.responsible })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 3),
  [maintenanceCases, maintenanceRecords, meterReadings, selected.id],
  );

  const [backupOpen, setBackupOpen] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [storageBlocked, setStorageBlocked] = useState(false);
  const data: MantisData = useMemo(() => ({ machines, cases: maintenanceCases, readings: meterReadings, maintenance: maintenanceRecords, documents }), [machines, maintenanceCases, meterReadings, maintenanceRecords, documents]);

  function applyData(next: MantisData) {
    setMachines(next.machines); setMaintenanceCases(next.cases); setMeterReadings(next.readings);
    setMaintenanceRecords(next.maintenance); setDocuments(next.documents);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        let next: MantisData;
        if (saved !== null) {
          next = parseBackup(saved);
        } else {
          const readLegacy = (key: string, fallback: unknown): unknown => {
            const raw = window.localStorage.getItem(key);
            return raw === null ? fallback : JSON.parse(raw);
          };
          const oldMachines = readLegacy(MACHINES_STORAGE_KEY, initialMachines);
          const oldCases = readLegacy(CASES_STORAGE_KEY, []);
          const oldDocuments = readLegacy(DOCUMENTS_STORAGE_KEY, initialDocuments);
          if (!Array.isArray(oldMachines) || !Array.isArray(oldCases) || !Array.isArray(oldDocuments)) throw new Error('Datos antiguos inválidos.');
          next = validateData({
            machines: oldMachines.map(migrateStoredMachine),
            cases: oldCases.map(migrateMaintenanceCase),
            readings: readLegacy(READINGS_STORAGE_KEY, []),
            maintenance: readLegacy(MAINTENANCE_STORAGE_KEY, []),
            documents: oldDocuments.map(migrateStoredDocument),
          });
        }
        applyData(next);
      } catch {
        setStorageBlocked(true);
        setStorageError('No se pudieron cargar tus registros. No se han borrado ni sobrescrito. La vista es demostrativa; abre Respaldo para descargar la copia original.');
      } finally { setStorageReady(true); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const params = new URLSearchParams(window.location.search);
        const requestedMode = params.get('experiment');
        if (requestedMode === '1') window.sessionStorage.setItem(EXPERIMENT_MODE_SESSION_KEY, '1');
        if (requestedMode === '0') window.sessionStorage.removeItem(EXPERIMENT_MODE_SESSION_KEY);
        setExperimentModeEnabled(requestedMode === '1' || (requestedMode === null && window.sessionStorage.getItem(EXPERIMENT_MODE_SESSION_KEY) === '1'));
      } catch {
        setExperimentModeEnabled(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const active = window.localStorage.getItem(EXPERIMENT_ACTIVE_KEY);
        const results = window.localStorage.getItem(EXPERIMENT_RESULTS_KEY);
        if (active) setActiveExperiment(JSON.parse(active) as ExperimentSession);
        if (results) setExperimentResults(JSON.parse(results) as ExperimentSession[]);
      } catch {
        setNotice('El control experimental inició sin recuperar sesiones anteriores.');
      } finally { setExperimentStorageReady(true); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!experimentStorageReady) return;
    try {
      if (activeExperiment) window.localStorage.setItem(EXPERIMENT_ACTIVE_KEY, JSON.stringify(activeExperiment));
      else window.localStorage.removeItem(EXPERIMENT_ACTIVE_KEY);
    } catch { /* La prueba continúa en memoria. */ }
  }, [activeExperiment, experimentStorageReady]);

  useEffect(() => {
    if (!experimentStorageReady) return;
    try { window.localStorage.setItem(EXPERIMENT_RESULTS_KEY, JSON.stringify(experimentResults)); }
    catch { /* La prueba continúa en memoria. */ }
  }, [experimentResults, experimentStorageReady]);

  useEffect(() => {
    if (!storageReady || storageBlocked) return;
    let message = '';
    let active = true;
    try { saveSnapshot(window.localStorage, data); }
    catch { message = 'No se pudo guardar en el navegador. Los cambios están solo en memoria: descarga un respaldo antes de cerrar o recargar.'; }
    queueMicrotask(() => { if (active) setStorageError(message); });
    return () => { active = false; };
  }, [data, storageReady, storageBlocked]);

  useEffect(() => {
    if (!storageError || storageBlocked) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [storageError, storageBlocked]);

  function restoreData(next: MantisData) {
    if (!storageReady) throw new Error('Espera a que termine la carga.');
    restoreSnapshot(window.localStorage, data, next, storageBlocked);
    setStorageBlocked(false);
    applyData(next); setSelectedId(next.machines[0].id); setFilter('Todas'); setSearchQuery('');
    setEditorOpen(false); setAssetProfileOpen(false); setCaseWorkspaceOpen(false); setReadingDialogOpen(false);
    setMaintenanceDialogOpen(false); setActiveView('machines'); setStorageError(''); setNotice(null);
  }

  function exportOriginal() {
    const keys = [STORAGE_KEY, RECOVERY_KEY, MACHINES_STORAGE_KEY, CASES_STORAGE_KEY, READINGS_STORAGE_KEY, MAINTENANCE_STORAGE_KEY, DOCUMENTS_STORAGE_KEY];
    const raw = Object.fromEntries(keys.map(key => [key, window.localStorage.getItem(key)]));
    downloadText(JSON.stringify({ purpose: 'Recuperación técnica: copia sin modificar', raw }, null, 2), `mantis-recuperacion-original-${Date.now()}.json`);
  }

  useEffect(() => {
    function focusInventorySearch(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      setActiveView('machines');
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }

    window.addEventListener('keydown', focusInventorySearch);
    return () => window.removeEventListener('keydown', focusInventorySearch);
  }, []);

  useEffect(() => {
    if (!AI_FEATURES_ENABLED) return;
    const context = (document as Document & { modelContext?: WebMcpContext }).modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();

    const reportError = (error: unknown) => {
      console.warn('No fue posible registrar una herramienta de Mantis.', error);
    };

    void Promise.resolve(context.registerTool({
      name: 'list_maintenance_priorities',
      title: 'Listar prioridades de mantenimiento',
      description: 'Consulta las máquinas visibles y devuelve primero las que tienen mantenimiento vencido o próximo.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true, untrustedContentHint: false },
      execute: () => ({
        priorities: machines
          .filter((machine) => machine.status !== 'Operativa')
          .map((machine) => ({ id: machine.id, name: machine.name, status: machine.status, hours: machine.hours, nextServiceAt: getNextServiceAt(machine), maintenanceInterval: machine.maintenanceInterval })),
      }),
    }, { signal: lifecycle.signal })).catch(reportError);

    void Promise.resolve(context.registerTool({
      name: 'record_machine_hours',
      title: 'Registrar horas de máquina',
      description: 'Suma una lectura positiva de horas a una máquina existente y actualiza el tablero visible.',
      inputSchema: {
        type: 'object',
        properties: {
          machineId: { type: 'string', description: 'Identificador como COMP-01.' },
          additionalHours: { type: 'number', minimum: 0.1, maximum: 24 },
        },
        required: ['machineId', 'additionalHours'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      execute: (input) => {
        const value = input as { machineId?: unknown; additionalHours?: unknown };
        if (typeof value.machineId !== 'string' || typeof value.additionalHours !== 'number' || value.additionalHours <= 0 || value.additionalHours > 24) {
          throw new Error('La máquina y una lectura entre 0,1 y 24 horas son obligatorias.');
        }
        const machineId = value.machineId;
        const additionalHours = value.additionalHours;
        const machine = machines.find((item) => item.id === machineId);
        if (!machine) throw new Error('La máquina indicada no existe.');
        setMachines((current) => current.map((item) => {
          if (item.id !== machineId) return item;
          const hours = item.hours + additionalHours;
          return { ...item, hours, status: calculateMachineStatus(hours, item.lastServiceHours, item.maintenanceInterval) };
        }));
        setMeterReadings((current) => [{
          id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `reading-${Date.now()}`,
          machineId,
          previousHours: machine.hours,
          currentHours: machine.hours + additionalHours,
          addedHours: additionalHours,
          recordedAt: new Date().toISOString(),
          responsible: 'Registro mediante Mantis',
          source: 'Actualización solicitada mediante herramienta local',
          note: 'Pendiente de confirmación contra el horómetro físico.',
          dataStatus: 'Pendiente de validación',
        }, ...current]);
        setSelectedId(machineId);
        setNotice(`Lectura registrada: +${additionalHours} h en ${machineId}`);
        window.setTimeout(() => setNotice(null), 2600);
        return { machineId, previousHours: machine.hours, currentHours: machine.hours + additionalHours };
      },
    }, { signal: lifecycle.signal })).catch(reportError);

    return () => lifecycle.abort();
  }, [machines]);

  function saveMeterReading(reading: MeterReading) {
    if (!storageReady || storageBlocked) return;
    setMachines((current) => current.map((machine) => machine.id === reading.machineId
      ? {
          ...machine,
          hours: reading.currentHours,
          status: calculateMachineStatus(reading.currentHours, machine.lastServiceHours, machine.maintenanceInterval),
        }
      : machine));
    setMeterReadings((current) => [reading, ...current]);
    setReadingDialogOpen(false);
    setNotice(reading.addedHours > 0
      ? `Lectura guardada: +${formatHours(reading.addedHours)} h en ${reading.machineId}`
      : `Lectura de ${reading.machineId} confirmada sin aumento`);
    window.setTimeout(() => setNotice(null), 2600);
  }

  function saveMaintenanceRecord(record: MaintenanceRecord, correction?: CorrectionReason) {
    if (!storageReady || storageBlocked) return;
    const previous = maintenanceRecords.find((item) => item.id === record.id);
    const isCorrection = Boolean(previous);
    if (previous) {
      if (!correction) return;
      record = correctMaintenanceRecord(previous, record, correction);
    }
    setMachines((current) => current.map((machine) => {
      if (machine.id !== record.machineId || !record.resetsPreventivePlan) return machine;
      return {
        ...machine,
        lastServiceHours: record.serviceHours,
        lastService: formatMaintenanceDay(record.performedAt),
        status: calculateMachineStatus(machine.hours, record.serviceHours, machine.maintenanceInterval),
      };
    }));
    setMaintenanceRecords((current) => isCorrection
      ? current.map((item) => item.id === record.id ? record : item)
      : [record, ...current]);
    setMaintenanceDialogOpen(false);
    setNotice(isCorrection
      ? `Último mantenimiento corregido en ${record.machineId}`
      : record.resetsPreventivePlan
      ? `Mantenimiento guardado y ciclo preventivo actualizado en ${record.machineId}`
      : `Mantenimiento guardado sin modificar el ciclo de ${record.machineId}`);
    window.setTimeout(() => setNotice(null), 3200);
  }

  function resetDemoScenario() {
    if (!storageReady || storageBlocked) return;
    const scenario = getExperimentScenario(experimentScenarioId);
    try { restoreSnapshot(window.localStorage, data, scenario.data); }
    catch { setStorageError('No se pudo guardar la copia de seguridad previa. El escenario no se reinició.'); return; }
    applyData(scenario.data);
    setSelectedId(scenario.data.machines[0]?.id ?? scenario.priorityMachineId);
    setFilter('Todas');
    setSearchQuery('');
    setActiveView('overview');
    setAssetProfileOpen(false);
    setCaseWorkspaceOpen(false);
    setReadingDialogOpen(false);
    setMaintenanceDialogOpen(false);
    if (activeExperiment?.status === 'active') {
      setExperimentResults((current) => [...current, cancelExperimentSession(activeExperiment)]);
    }
    setActiveExperiment(createExperimentSession({
      participantCode: experimentParticipantCode,
      scenarioId: experimentScenarioId,
      phase: experimentPhase,
      profile: experimentProfile,
    }));
    setResetDemoOpen(false);
    setResetConfirmation('');
    setMobileNavOpen(false);
    setNotice(`${scenario.title} preparada para ${experimentParticipantCode.trim().toUpperCase()}: inventario limpio con ${scenario.data.machines.length} máquinas`);
    window.setTimeout(() => setNotice(null), 3200);
  }

  function completeExperiment(session: ExperimentSession) {
    setExperimentResults((current) => [...current, session]);
    setActiveExperiment(null);
    setNotice(`Prueba de ${session.participantCode} completada y guardada.`);
    window.setTimeout(() => setNotice(null), 3600);
  }

  function exportExperimentResults() {
    const sessions = activeExperiment ? [...experimentResults, activeExperiment] : experimentResults;
    if (sessions.length === 0) {
      setNotice('Todavía no hay resultados experimentales para exportar.');
      window.setTimeout(() => setNotice(null), 2600);
      return;
    }
    downloadText(experimentSessionsToCsv(sessions), `mantis-resultados-experimento-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  function openEditor(mode: 'create' | 'edit') {
    setEditorMode(mode);
    setAssetProfileOpen(false);
    setEditorOpen(true);
  }

  function selectMachineFromExternalAction(machineId: string) {
    // Una tarjeta o acceso externo al inventario debe revelar su máquina antes de abrir acciones.
    setFilter('Todas');
    setSearchQuery('');
    setSelectedId(machineId);
  }

  function saveMachine(machine: Machine) {
    if (!storageReady || storageBlocked) return;
    setMachines((current) => editorMode === 'create'
      ? [...current, machine]
      : current.map((item) => item.id === selected.id ? { ...machine, hours: item.hours, lastServiceHours: item.lastServiceHours, status: calculateMachineStatus(item.hours, item.lastServiceHours, machine.maintenanceInterval) } : item));
    setSelectedId(machine.id);
    setActiveView('machines');
    setEditorOpen(false);
    setNotice(editorMode === 'create' ? `${machine.id} se registró correctamente` : `Cambios guardados en ${machine.id}`);
    window.setTimeout(() => setNotice(null), 2800);
  }

  function saveMaintenanceCase(maintenanceCase: MaintenanceCase) {
    if (!storageReady || storageBlocked) return;
    const previous = maintenanceCases.find(item => item.id === maintenanceCase.id);
    if (previous?.reviewStatus === 'Validado por técnico') return;
    setMaintenanceCases((current) => previous
      ? current.map(item => item.id === maintenanceCase.id ? maintenanceCase : item)
      : [maintenanceCase, ...current]);
    setEditingCase(undefined);
    setCaseWorkspaceOpen(false);
    setNotice(`${maintenanceCase.id} guardado como ${maintenanceCase.reviewStatus.toLowerCase()}`);
    window.setTimeout(() => setNotice(null), 3200);
  }

  function saveDocument(document: AssetDocument) {
    if (!storageReady || storageBlocked) return;
    setDocuments((current) => [document, ...current]);
    setNotice(`${document.id} vinculado a ${document.machineId}`);
    window.setTimeout(() => setNotice(null), 2800);
  }

  function updateDocument(document: AssetDocument) {
    if (!storageReady || storageBlocked) return;
    setDocuments((current) => current.map((item) => item.id === document.id ? document : item));
    setNotice(document.status === 'Vigente'
      ? `${document.id} validado por ${document.validatedBy}`
      : `${document.id} volvió a revisión pendiente`);
    window.setTimeout(() => setNotice(null), 2800);
  }

  function deleteDocument(documentId: string) {
    setDocuments((current) => current.filter((item) => item.id !== documentId));
    setNotice('Documento e historial de validación eliminados.');
    window.setTimeout(() => setNotice(null), 2800);
  }

  function deleteMachine(machineId: string) {
    const machine = machines.find((item) => item.id === machineId);
    if (!machine || machine.origin !== 'user') return;
    setMachines((current) => current.filter((item) => item.id !== machineId));
    setMeterReadings((current) => current.filter((item) => item.machineId !== machineId));
    setMaintenanceRecords((current) => current.filter((item) => item.machineId !== machineId));
    setMaintenanceCases((current) => current.filter((item) => item.machineId !== machineId));
    setDocuments((current) => current.filter((item) => item.machineId !== machineId));
    setSelectedId(machines.find((item) => item.id !== machineId)?.id ?? initialMachines[0].id);
    setEditorOpen(false);
    setNotice(`${machineId} y sus registros asociados fueron eliminados.`);
    window.setTimeout(() => setNotice(null), 3200);
  }

  function askAssistant(event: { preventDefault: () => void }) {
    event.preventDefault();
    if (!prompt.trim()) return;
    const normalizedPrompt = prompt.trim().toLocaleLowerCase('es');
    const serviceDelta = getNextServiceAt(selected) - selected.hours;

    if (normalizedPrompt.includes('historial')) {
      const latestMaintenance = selectedMaintenanceRecords[0];
      const latestReading = selectedReadings[0];
      setAssistantReply(`El historial local de ${selected.name} contiene ${selectedMaintenanceRecords.length} mantenimiento${selectedMaintenanceRecords.length === 1 ? '' : 's'} y ${selectedReadings.length} lectura${selectedReadings.length === 1 ? '' : 's'} de horómetro.${latestMaintenance ? ` La última intervención registrada fue “${latestMaintenance.completedTask}”.` : ' Todavía no hay una intervención ejecutada.'}${latestReading ? ` La lectura más reciente dejó el horómetro en ${formatHours(latestReading.currentHours)} h.` : ' Todavía no existe una lectura trazable.'}`);
      setAssistantSource('Historial local del activo');
    } else if (normalizedPrompt.includes('inspeccion')) {
      setAssistantReply(`Empieza verificando la tarea registrada: “${selected.nextTask}”. Confirma el horómetro físico, revisa la fuente del plan y documenta cualquier hallazgo antes de intervenir. ${selected.performanceStandard ? `El estándar cargado es: ${selected.performanceStandard}` : 'El estándar de desempeño sigue pendiente, por lo que esta orientación no debe tomarse como un procedimiento aprobado.'}`);
      setAssistantSource('Plan preventivo y ficha del activo');
    } else {
      setAssistantReply(serviceDelta <= 0
        ? `${selected.name} superó el punto programado de servicio en ${formatHours(Math.abs(serviceDelta))} h. La prioridad proviene únicamente del horómetro y del intervalo cargado; conviene verificar ambos datos y la evidencia antes de autorizar una nueva jornada.`
        : `${selected.name} tiene ${formatHours(serviceDelta)} h restantes antes del próximo servicio programado. Esta alerta se calcula con el horómetro actual, las horas del último servicio y el intervalo preventivo registrado.`);
      setAssistantSource('Contador e intervalo preventivo');
    }
    setPrompt('');
  }

  function renderMachineRows(items: Machine[]) {
    if (items.length === 0) {
      return <div className="machine-empty"><Search /><strong>No encontramos máquinas</strong><span>Prueba con otra búsqueda o cambia el filtro seleccionado.</span></div>;
    }

    return items.map((machine) => {
      const difference = getNextServiceAt(machine) - machine.hours;
      const preventiveIndex = calculatePreventiveIndex(machine);
      return (
        <button key={machine.id} data-status={machine.status} className={`machine-row ${selected.id === machine.id ? 'selected' : ''}`} aria-current={selected.id === machine.id ? 'true' : undefined} onClick={(event) => selectMachineRow(machine.id, event.currentTarget)}>
          <span className="machine-identity"><i><Activity /></i><span><strong>{machine.name}</strong><small>{machine.id} · {machine.location}</small></span></span>
          <span><Badge aria-label={machine.status} className={`status-badge ${statusStyles[machine.status]}`}><span className="status-label-full">{machine.status}</span><span className="status-label-compact" aria-hidden="true">{machine.status === 'Atención próxima' ? 'Próxima' : machine.status}</span></Badge></span>
          <span className="mono-value">{formatHours(machine.hours)} h</span>
          <span className={difference < 0 ? 'due-critical' : 'due-value'}>{difference < 0 ? `${Math.abs(difference)} h vencidas` : `en ${difference} h`}</span>
          <span className="condition-cell" aria-label={`Índice preventivo: ${preventiveIndex} de 100; porcentaje del intervalo todavía disponible`}><strong>{preventiveIndex}/100</strong><i aria-hidden="true"><b style={{ width: `${preventiveIndex}%` }} /></i></span>
          <span className="row-arrow"><ChevronRight /></span>
        </button>
      );
    });
  }

  function selectMachineRow(machineId: string, row: HTMLElement) {
    setSelectedId(machineId);
    // En pantallas angostas el detalle queda debajo de la lista: llevar la vista hasta él.
    window.requestAnimationFrame(() => {
      const list = row.closest('.inventory-panel');
      const detail = document.querySelector('.detail-column');
      if (!list || !detail) return;
      const stacked = detail.getBoundingClientRect().top >= list.getBoundingClientRect().bottom - 1;
      if (stacked) detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const selectedNextServiceAt = getNextServiceAt(selected);
  const selectedServiceDelta = selectedNextServiceAt - selected.hours;
  const selectedServiceIsDue = selectedServiceDelta <= 0;
  const selectedPreventiveIndex = calculatePreventiveIndex(selected);
  const selectedForecast = forecastNextService(selectedServiceDelta, estimateDailyUsage(selected, selectedReadings));
  const attentionHours = Math.round(selected.maintenanceInterval * ATTENTION_THRESHOLD);

  const machineDetailColumn = filteredMachines.length === 0 ? (
    <aside className="detail-column">
      <article className="machine-detail machine-detail-empty"><Search /><h3>Sin máquinas para mostrar</h3><p>Cambia el filtro o la búsqueda para volver a ver el detalle de un activo.</p><Button variant="outline" onClick={() => { setFilter('Todas'); setSearchQuery(''); }}>Limpiar filtros</Button></article>
    </aside>
  ) : (
    <aside className="detail-column">
      <article className={`machine-detail ${selectedServiceIsDue ? 'machine-detail-overdue' : ''}`}>
        <div className="detail-head"><div className="asset-code"><ScanLine /></div><div><p>{selected.id}</p><h3>{selected.name}</h3><span>{selected.manufacturer || selected.model ? `${selected.manufacturer}${selected.manufacturer && selected.model ? ' · ' : ''}${selected.model}` : selected.type}</span></div><button aria-label="Abrir ficha completa" onClick={() => setAssetProfileOpen(true)}><ArrowUpRight /></button></div>
        <div className="detail-signal-grid">
          <div className="detail-score"><div className="score-ring" style={{ '--score': `${selectedPreventiveIndex}%` } as React.CSSProperties}><span>{selectedPreventiveIndex}</span></div><div><p>ÍNDICE PREVENTIVO</p><strong>{selectedPreventiveIndex}/100 · Calculado</strong><span>Porcentaje del intervalo de mantenimiento todavía disponible.</span></div></div>
          <div className={`service-state-banner ${selectedServiceIsDue ? 'overdue' : 'upcoming'}`}>{selectedServiceIsDue ? <AlertTriangle /> : <Clock3 />}<div><span>{selectedServiceDelta < 0 ? 'MANTENIMIENTO VENCIDO' : selectedServiceDelta === 0 ? 'MANTENIMIENTO REQUERIDO' : 'SERVICIO PROGRAMADO'}</span><strong>{selectedServiceDelta < 0 ? `${formatHours(Math.abs(selectedServiceDelta))} h vencidas` : selectedServiceDelta === 0 ? 'Debe realizarse ahora' : `${formatHours(selectedServiceDelta)} h restantes`}</strong><small>{selectedServiceIsDue ? `Venció a las ${formatHours(selectedNextServiceAt)} h` : `Programado a las ${formatHours(selectedNextServiceAt)} h`}</small></div></div>
        </div>
        <div className="detail-stats detail-stats-four"><div><span>HORAS ACTUALES</span><strong>{formatHours(selected.hours)} h</strong></div><div><span>ÚLTIMO SERVICIO</span><strong>{formatHours(selected.lastServiceHours)} h</strong></div><div><span>INTERVALO</span><strong>{formatHours(selected.maintenanceInterval)} h</strong></div><div className={selectedServiceIsDue ? 'service-deadline-expired' : ''}><span>{selectedServiceIsDue ? 'VENCIÓ A LAS' : 'PRÓXIMO SERVICIO'}</span><strong>{formatHours(selectedNextServiceAt)} h</strong></div></div>
        <div className="next-task"><div className="task-heading"><span>{selectedServiceIsDue ? 'TAREA PENDIENTE' : 'PRÓXIMA TAREA'}</span><Badge variant="outline">Preventivo</Badge></div><strong>{selected.nextTask}</strong><p>{selectedServiceDelta < 0 ? `Debió ejecutarse a las ${formatHours(selectedNextServiceAt)} h y acumula ${formatHours(Math.abs(selectedServiceDelta))} h de retraso.` : selectedServiceDelta === 0 ? `Debe ejecutarse ahora, al alcanzar las ${formatHours(selectedNextServiceAt)} h.` : `Programada para las ${formatHours(selectedNextServiceAt)} h. Último servicio: ${selected.lastService}.`}</p><div className="task-progress"><span style={{ width: `${getServiceProgress(selected)}%` }} /></div></div>
        <details className="math-strip">
          <summary><span>{selectedForecast.kind === 'date' ? `Fecha estimada ≈ ${formatForecastDate(selectedForecast.date)}` : selectedForecast.kind === 'long-term' ? 'Fecha estimada: más de un año' : selectedForecast.kind === 'due' ? 'Servicio vencido' : 'Fecha estimada: sin datos'}</span><em>¿Cómo se calcula?</em></summary>
          <div><b>Índice</b> = (próximo servicio − horas actuales) ÷ intervalo × 100<p className="math-values">({formatHours(selectedNextServiceAt)} − {formatHours(selected.hours)}) ÷ {formatHours(selected.maintenanceInterval)} × 100 = <b>{selectedPreventiveIndex}</b>{selectedServiceDelta < 0 ? ' (mínimo 0)' : ''}</p><small>«Atención próxima» cuando quedan ≤ {Math.round(ATTENTION_THRESHOLD * 100)} % del intervalo ({formatHours(attentionHours)} h en esta máquina).</small></div>
          <div><b>Fecha estimada</b> = hoy + horas restantes ÷ ritmo de uso{selectedForecast.kind === 'due' ? <small>El intervalo ya se cumplió: la intervención debe programarse ahora.</small> : selectedForecast.kind === 'unknown' ? <small>Sin datos suficientes o la base tiene más de dos años. Registra dos lecturas recientes en días distintos.</small> : <small>{formatHours(selectedServiceDelta)} h ÷ {selectedForecast.rate.hoursPerDay.toLocaleString('es-CO', { maximumFractionDigits: 1 })} h/día ≈ {selectedForecast.kind === 'long-term' ? 'más de un año' : `${Math.max(1, Math.round(selectedForecast.days))} días`}, según {selectedForecast.rate.basis === 'lecturas' ? 'las lecturas registradas' : 'las horas desde el último servicio'}. Proyección lineal: supone uso constante.</small>}</div>
        </details>
        <div className="detail-actions detail-actions-four"><Button onClick={() => setReadingDialogOpen(true)}><Plus data-icon="inline-start" /> Lectura</Button><Button className="maintenance-record-action" onClick={() => setMaintenanceDialogOpen(true)}><Wrench data-icon="inline-start" /> Servicio</Button><Button variant="outline" onClick={() => openEditor('edit')}><Pencil data-icon="inline-start" /> Editar</Button><Button variant="outline" onClick={() => setCaseWorkspaceOpen(true)}><ClipboardCheck data-icon="inline-start" /> Caso RCM</Button></div>
      </article>
      <article className="activity-card">
        <div className="section-head compact"><div><h3>Actividad reciente</h3><p>Trazabilidad de esta máquina</p></div><button onClick={() => setAssetProfileOpen(true)}>Abrir ficha</button></div>
        <section className="activity-list" aria-label={`Actividad reciente de ${selected.name}`}>
          {selectedActivityItems.map((item) => <div className="activity-item" key={`${item.kind}-${item.id}`}><span className={`activity-dot ${item.kind === 'maintenance' ? 'success' : item.kind === 'rcm' ? 'violet' : 'warning'}`}>{item.kind === 'maintenance' ? <Wrench /> : item.kind === 'rcm' ? <ClipboardCheck /> : <Clock3 />}</span><div><strong>{item.title}</strong><p>{item.detail} · {item.kind === 'maintenance' ? formatMaintenanceDate(item.at) : item.kind === 'reading' ? formatReadingDate(item.at) : formatMaintenanceDate(item.at)}</p></div></div>)}
          {selectedActivityItems.length === 0 && <div className="activity-empty"><Clock3 /><strong>Sin actividad registrada</strong><span>Las lecturas, servicios y casos RCM aparecerán aquí.</span></div>}
        </section>
      </article>
    </aside>
  );

  const viewHeading = activeView === 'overview'
    ? { breadcrumb: 'Centro operativo', title: 'Prioridades del turno', description: 'Identifica qué atender primero y actúa con criterios trazables.' }
    : activeView === 'machines'
      ? { breadcrumb: 'Máquinas', title: 'Inventario de activos', description: 'Registra, consulta y valida la información técnica de cada máquina.' }
      : { breadcrumb: 'Documentación', title: 'Expedientes técnicos', description: 'Organiza la evidencia documental vinculada a cada activo.' };

  return (
    <main className="mantis-shell">
      <aside className={`side-rail ${mobileNavOpen ? 'side-rail-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true"><Image src="/mantis-logo-96.png" alt="" width={48} height={48} priority /></div>
          <div><p>Mantis</p><span>Gestión visual de mantenimiento</span></div>
        </div>

        <nav className="primary-nav" aria-label="Navegación principal">
          <p className="nav-caption">OPERACIÓN</p>
          {navItems.map(({ label, icon: Icon, id }) => (
            <button
              key={label}
              aria-label={label}
              title={label}
              className={id && activeView === id ? 'nav-item active' : 'nav-item'}
              aria-current={id && activeView === id ? 'page' : undefined}
              onClick={() => {
                if (id) setActiveView(id);
                setMobileNavOpen(false);
              }}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
          {experimentModeEnabled && <details className="system-tools">
            <summary><Settings aria-hidden="true" /><span>Herramientas</span></summary>
            <div>
              <button className="nav-item" type="button" aria-label="Respaldo y recuperación" title="Respaldo y recuperación" onClick={() => { setBackupOpen(true); setMobileNavOpen(false); }}><ShieldCheck aria-hidden="true" /><span>Respaldo</span></button>
              {AI_FEATURES_ENABLED && <button className="nav-item" onClick={() => setAssistantOpen(true)}>
                <Bot aria-hidden="true" /><span>Agente IA</span><Sparkles className="nav-spark" aria-hidden="true" />
              </button>}
              <button className="nav-item reset-demo-nav" type="button" aria-label="Preparar una nueva prueba experimental" title="Uso exclusivo para restaurar el escenario de una sesión experimental" onClick={() => { setResetConfirmation(''); setResetDemoOpen(true); setMobileNavOpen(false); }}><RotateCcw aria-hidden="true" /><span>Preparar prueba</span></button>
            </div>
          </details>}
          <button hidden data-future-feature="settings" className="nav-item"><Settings aria-hidden="true" /><span>Configuración</span></button>
        </nav>

        <div className="rail-foot" title="Indica que la interfaz de demostración está disponible; no representa monitoreo de las máquinas.">
          <div className="system-pulse"><span /> Prototipo activo</div>
          <p>Demo científica · v0.1</p>
        </div>
      </aside>
      {mobileNavOpen && <button className="mobile-nav-backdrop" aria-label="Cerrar navegación" onClick={() => setMobileNavOpen(false)} />}

      <section className="workspace">
        <header className="top-bar">
          <div className="top-heading">
            <Button variant="ghost" size="icon" className="mobile-menu" aria-label="Abrir navegación" onClick={() => setMobileNavOpen((open) => !open)}><Menu /></Button>
            <div className="mobile-brand" aria-label="Mantis"><Image src="/mantis-logo-96.png" alt="" width={34} height={34} /><span>Mantis</span></div>
            <div><p>Laboratorio Piloto <ChevronRight aria-hidden="true" /> {viewHeading.breadcrumb}</p><div className="top-title-line"><h1>{viewHeading.title}</h1><span>{viewHeading.description}</span></div></div>
          </div>
          <div className="top-actions">
            <Button hidden data-future-feature="notifications" variant="ghost" size="icon" className="icon-button" aria-label="Notificaciones"><Bell /><span className="notification-dot" /></Button>
            <div className="profile-chip" aria-label="Sesión de demostración"><span>GC</span><div><strong>Gabo</strong><small>Modo demostración</small></div></div>
          </div>
        </header>

        <div className={`content-wrap ${activeView === 'machines' ? 'inventory-content' : activeView === 'documents' ? 'documents-content' : 'operations-content'}`}>
          {activeView === 'overview' ? (
            <>
              <section className="visual-hero">
                <div className="visual-hero-copy">
                  <Badge className="hero-status"><Clock3 /> PLAN DEL TURNO</Badge>
                  <h2><em>{attentionCount}</em> {attentionCount === 1 ? 'activo requiere' : 'activos requieren'}<br />una decisión <strong>ahora.</strong></h2>
                  <p>Orden calculado con las horas de uso y los intervalos preventivos registrados. El índice preventivo muestra cuánto intervalo queda disponible.</p>
                  <div className="hero-actions"><Button className="turn-inventory-button" onClick={() => setActiveView('machines')}><Gauge data-icon="inline-start" /> Abrir inventario</Button><Button variant="ghost" className="hero-case-button" onClick={() => setCaseWorkspaceOpen(true)}><ClipboardCheck data-icon="inline-start" /> Nuevo caso RCM</Button></div>
                </div>
                <div className="hero-scanline" aria-hidden="true" />
              </section>

              <section className="priority-showcase" aria-labelledby="priority-showcase-title">
                <div className="priority-showcase-head">
                  <div><span>COLA DE TRABAJO</span><h3 id="priority-showcase-title">Atender primero</h3><p>Cada tarjeta explica el motivo, la siguiente tarea y permite actuar sin buscar en todo el inventario.</p></div>
                  <Button variant="ghost" className="section-head-action" onClick={() => setActiveView('machines')}>Todas las máquinas <ChevronRight data-icon="inline-end" /></Button>
                </div>
                <div className="priority-card-stack">
                  {priorityMachines.map((machine, index) => (
                    <article className={`priority-panel priority-machine-card priority-tone-${index + 1}`} key={machine.id}>
                      <div className="priority-copy">
                        <div className="priority-label"><span /> {machine.status === 'Vencida' ? 'PRIORIDAD CRÍTICA' : 'ATENCIÓN PRÓXIMA'}</div>
                        <h3>{machine.name}</h3><p>{machine.id} · {machine.location}</p>
                        <div className="priority-reason">{machine.status === 'Vencida' ? <AlertTriangle aria-hidden="true" /> : <Clock3 aria-hidden="true" />}<div><strong>{machine.status === 'Vencida' ? `Mantenimiento vencido por ${formatHours(machine.hours - getNextServiceAt(machine))} h` : `Próximo servicio en ${formatHours(getNextServiceAt(machine) - machine.hours)} h`}</strong><span>{machine.nextTask}</span></div></div>
                        <div className="priority-actions">
                          <Button className="light-action" onClick={() => { selectMachineFromExternalAction(machine.id); setMaintenanceDialogOpen(true); }}><Wrench data-icon="inline-start" /> Registrar servicio</Button>
                          <Button variant="ghost" className="transparent-action" onClick={() => { selectMachineFromExternalAction(machine.id); setActiveView('machines'); }}>Abrir máquina <ChevronRight data-icon="inline-end" /></Button>
                        </div>
                      </div>
                      <div className="health-orbit" style={{ '--health': `${calculatePreventiveIndex(machine)}%` } as React.CSSProperties} aria-label={`Índice preventivo: ${calculatePreventiveIndex(machine)} de 100; porcentaje del intervalo todavía disponible.`}><div className="health-orbit-content"><strong>{calculatePreventiveIndex(machine)}</strong><span>Índice preventivo</span><small className="orbit-status-note">Intervalo disponible</small></div><i className="orbit-dot" /></div>
                      <div className="technical-grid" aria-hidden="true" />
                      <div className="priority-image-glow" aria-hidden="true" />
                    </article>
                  ))}
                  {priorityMachines.length === 0 && <article className="priority-clear-state"><CheckCircle2 /><div><strong>Sin prioridades inmediatas</strong><span>No hay mantenimientos vencidos ni activos próximos a su intervalo preventivo.</span></div><Button variant="outline" onClick={() => setActiveView('machines')}>Revisar inventario</Button></article>}
                </div>
              </section>
            </>
          ) : activeView === 'machines' ? (
            <>
              <section className="inventory-intro">
                <div className="inventory-heading">
                  <Badge><Gauge /> INVENTARIO TÉCNICO</Badge>
                  <h2>Máquinas</h2>
                  <p>Consulta los activos del laboratorio, revisa su condición y conserva la trazabilidad de sus datos.</p>
                </div>
                <div className="validation-legend">
                  <div className="validation-legend-icon"><ShieldCheck /></div>
                  <div><strong>Control de calidad de los datos</strong><span><b>Demostrativo:</b> solo prueba · <b>Pendiente:</b> requiere fuente o revisión técnica · <b>Validado:</b> cuenta con fuente y revisión.</span></div>
                </div>
              </section>

              <section className="metric-grid inventory-metrics" aria-label="Resumen y filtros del inventario">
                <button className="metric-card metric-violet" aria-pressed={filter === 'Todas'} onClick={() => setFilter('Todas')}><div className="metric-icon neutral"><Gauge /></div><div className="metric-copy"><p>Máquinas registradas</p><strong>{machines.length}</strong><span>mostrar inventario total</span></div><div className="mini-bars" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div><ArrowUpRight className="metric-arrow" /></button>
                <button className="metric-card metric-amber" aria-pressed={filter === 'Atención próxima'} onClick={() => setFilter('Atención próxima')}><div className="metric-icon warning"><Clock3 /></div><div className="metric-copy"><p>Atención próxima</p><strong>{warningCount}</strong><span>quedan ≤ {Math.round(ATTENTION_THRESHOLD * 100)} % del intervalo</span></div><div className="mini-trend" aria-hidden="true"><i /><i /><i /><i /><i /></div><ArrowUpRight className="metric-arrow" /></button>
                <button className="metric-card metric-coral critical-card" aria-pressed={filter === 'Vencida'} onClick={() => setFilter('Vencida')}><div className="metric-icon critical"><AlertTriangle /></div><div className="metric-copy"><p>Mantenimiento vencido</p><strong>{overdueCount}</strong><span>mostrar activos prioritarios</span></div><div className="mini-bars coral" aria-hidden="true"><i /><i /><i /><i /><i /></div><ArrowUpRight className="metric-arrow" /></button>
                <button className="metric-card metric-mint" aria-pressed={filter === 'Validados'} onClick={() => setFilter('Validados')}><div className="metric-icon success"><ShieldCheck /></div><div className="metric-copy"><p>Activos validados</p><strong>{validatedCount}/{machines.length}</strong><span>filtrar con fuente y revisión</span></div><div className="metric-mini-ring" style={{ '--validation-progress': `${validatedPercent}%` } as React.CSSProperties}><span>{validatedPercent}%</span></div><ArrowUpRight className="metric-arrow" /></button>
              </section>

              <section className="inventory-layout">
                <article className="machine-panel inventory-panel">
                  <div className="section-head inventory-section-head">
                    <div><h3>Inventario completo</h3><p>{filteredMachines.length} de {machines.length} activos visibles</p></div>
                    <div className="inventory-controls">
                      <div className="search-shell inventory-search"><Search aria-hidden="true" /><input ref={searchInputRef} aria-label="Buscar en el inventario de máquinas" placeholder="Buscar máquina, código, modelo o serie..." value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} /><kbd>Ctrl K</kbd></div>
                      <div className="filter-pills" aria-label="Filtrar máquinas">
                        {(['Todas', 'Operativa', 'Atención próxima', 'Vencida', 'Validados'] as const).map((item) => (
                          <button key={item} className={filter === item ? 'active' : ''} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item === 'Todas' ? 'Todas' : item === 'Operativa' ? 'Operativas' : item}</button>
                        ))}
                      </div>
                      <Button className="inventory-register" onClick={() => openEditor('create')}><Plus data-icon="inline-start" /> Registrar activo</Button>
                    </div>
                  </div>
                  <div className="machine-table" aria-label="Inventario de máquinas">
                    <div className="machine-row table-head"><span>MÁQUINA</span><span>ESTADO</span><span>HORAS</span><span>PRÓXIMO SERVICIO</span><span>ÍNDICE PREVENTIVO</span><span /></div>
                    {renderMachineRows(filteredMachines)}
                  </div>
                </article>
                {machineDetailColumn}
              </section>
            </>
          ) : (
            <DocumentLibrary documents={documents} machines={machines} onSave={saveDocument} onUpdate={updateDocument} onDelete={deleteDocument} />
          )}
        </div>
      </section>

      {storageError && <div className="storage-error" role="alert"><strong>{storageError}</strong><Button onClick={() => setBackupOpen(true)}>Abrir respaldo</Button></div>}
      {notice && !storageError && <div className="notice-toast"><CheckCircle2 /> {notice}</div>}
      {experimentModeEnabled && activeExperiment && <ExperimentRunner key={`${activeExperiment.id}-${activeExperiment.currentTaskIndex}`} session={activeExperiment} onChange={setActiveExperiment} onComplete={completeExperiment} onExport={exportExperimentResults} />}
      <BackupDialog key={String(backupOpen)} open={backupOpen} onOpenChange={setBackupOpen} data={data} ready={storageReady} blocked={storageBlocked} onRestore={restoreData} onExportOriginal={exportOriginal} onUndo={() => { const raw = window.localStorage.getItem(RECOVERY_KEY); if (!raw) throw new Error('No hay copia previa a una restauración.'); return parseBackup(raw); }} />

      <AlertDialog open={resetDemoOpen} onOpenChange={(open) => { setResetDemoOpen(open); if (!open) setResetConfirmation(''); }}>
        <AlertDialogContent className="demo-reset-dialog experiment-reset-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Preparar una nueva prueba</AlertDialogTitle>
            <AlertDialogDescription>Elige el escenario asignado al participante. Mantis cargará doce máquinas y dejará en blanco los registros creados durante la prueba anterior.</AlertDialogDescription>
          </AlertDialogHeader>
          <fieldset className="experiment-scenario-options" aria-label="Escenario de la prueba">
            {(Object.keys(experimentScenarios) as ExperimentScenarioId[]).map((id) => {
              const scenario = experimentScenarios[id];
              const selectedScenario = id === experimentScenarioId;
              return <button key={id} type="button" aria-pressed={selectedScenario} className={selectedScenario ? 'active' : ''} onClick={() => { setExperimentScenarioId(id); setResetConfirmation(''); }}>
                <span>{id}</span><p><strong>{scenario.title}</strong><small>{scenario.description}</small></p>
              </button>;
            })}
          </fieldset>
          <div className="experiment-participant-fields">
            <label htmlFor="experiment-participant"><span>Código del participante</span><select id="experiment-participant" value={experimentParticipantCode} onChange={(event) => setExperimentParticipantCode(event.target.value)}><option value="">Seleccionar</option>{EXPERIMENT_PARTICIPANT_CODES.map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
            <label htmlFor="experiment-phase"><span>Fase</span><select id="experiment-phase" value={experimentPhase} onChange={(event) => setExperimentPhase(event.target.value as ExperimentPhase)}><option value="Piloto">Piloto</option><option value="Definitiva">Definitiva</option></select></label>
            <label htmlFor="experiment-profile"><span>Perfil</span><Input id="experiment-profile" value={experimentProfile} onChange={(event) => setExperimentProfile(event.target.value)} placeholder="Ej. Estudiante" /></label>
          </div>
          <div className="experiment-reset-checklist" aria-label="Estado inicial que se restaurará">
            <div><span>01</span><p><strong>Prioridad por identificar</strong><small>Una máquina vencida que el participante deberá localizar sin recibir pistas</small></p></div>
            <div><span>02</span><p><strong>Historial limpio</strong><small>Sin registros creados por el participante anterior</small></p></div>
            <div><span>03</span><p><strong>Doce máquinas de prueba</strong><small>Inventario sintético correspondiente al escenario {experimentScenarioId}</small></p></div>
          </div>
          <label className="experiment-reset-confirmation" htmlFor="experiment-reset-code">
            <span>Escribe <strong>{EXPERIMENT_RESET_CODE}</strong> para confirmar</span>
            <Input id="experiment-reset-code" autoComplete="off" value={resetConfirmation} onChange={(event) => setResetConfirmation(event.target.value.toUpperCase())} placeholder={EXPERIMENT_RESET_CODE} />
          </label>
          <AlertDialogFooter>
            <div className="experiment-dialog-actions-secondary">{experimentResults.length > 0 && <Button type="button" variant="outline" onClick={exportExperimentResults}>Exportar {experimentResults.length} prueba{experimentResults.length === 1 ? '' : 's'}</Button>}</div>
            <AlertDialogCancel>Conservar prueba actual</AlertDialogCancel>
            <AlertDialogAction disabled={resetConfirmation.trim() !== EXPERIMENT_RESET_CODE || experimentParticipantCode.trim().length < 2} onClick={resetDemoScenario}>Preparar prueba {experimentScenarioId}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {caseWorkspaceOpen && <MaintenanceCaseWorkspace machines={machines} initialMachineId={selected.id} initialCase={editingCase} onClose={() => { setCaseWorkspaceOpen(false); setEditingCase(undefined); }} onSave={saveMaintenanceCase} />}

      <MachineProfileSheet
        key={`${selected.id}-${assetProfileOpen}`}
        machine={selected}
        cases={maintenanceCases.filter((item) => item.machineId === selected.id)}
        readings={selectedReadings}
        maintenanceRecords={selectedMaintenanceRecords}
        documents={selectedDocuments}
        open={assetProfileOpen}
        onOpenChange={setAssetProfileOpen}
        assistantEnabled={AI_FEATURES_ENABLED}
        onAskAssistant={() => {
          setAssetProfileOpen(false);
          setAssistantOpen(true);
        }}
        onEdit={() => openEditor('edit')}
        onRegisterMaintenance={() => { setAssetProfileOpen(false); setMaintenanceDialogOpen(true); }}
        onRegisterReading={() => { setAssetProfileOpen(false); setReadingDialogOpen(true); }}
        onContinueCase={(item) => { setEditingCase(item); setAssetProfileOpen(false); setCaseWorkspaceOpen(true); }}
        onCreateCase={() => { setAssetProfileOpen(false); setCaseWorkspaceOpen(true); }}
        onOpenDocuments={() => {
          setAssetProfileOpen(false);
          setActiveView('documents');
        }}
      />

      {readingDialogOpen && (
        <MeterReadingDialog
          key={`${selected.id}-${readingDialogOpen}`}
          machine={selected}
          readings={selectedReadings}
          open
          onOpenChange={setReadingDialogOpen}
          onSave={saveMeterReading}
        />
      )}

      {maintenanceDialogOpen && (
        <MaintenanceRecordDialog
          key={`${selected.id}-${maintenanceDialogOpen}`}
          machine={selected}
          maintenanceRecords={selectedMaintenanceRecords}
          correctableRecord={selectedMaintenanceRecords.find((record) => record.resetsPreventivePlan && record.serviceHours === selected.lastServiceHours)}
          correctionMinimumHours={Math.max(
            initialMachines.find((machine) => machine.id === selected.id)?.lastServiceHours ?? 0,
            ...selectedMaintenanceRecords
              .filter((record) => record.resetsPreventivePlan && record.serviceHours < selected.lastServiceHours)
              .map((record) => record.serviceHours),
          )}
          open
          onOpenChange={setMaintenanceDialogOpen}
          onSave={saveMaintenanceRecord}
        />
      )}

      {editorOpen && (
        <MachineEditorSheet
          open
          mode={editorMode}
          machine={editorMode === 'edit' ? selected : undefined}
          existingIds={machines.map((machine) => machine.id)}
          onOpenChange={setEditorOpen}
          onSave={saveMachine}
          canDelete={editorMode === 'edit' && selected.origin === 'user'}
          onDelete={() => deleteMachine(selected.id)}
          onRegisterReading={() => { setEditorOpen(false); setReadingDialogOpen(true); }}
        />
      )}

      {AI_FEATURES_ENABLED && <Sheet open={assistantOpen} onOpenChange={setAssistantOpen}>
        <SheetContent className="assistant-sheet sm:max-w-[520px]" showCloseButton>
          <SheetHeader className="assistant-head"><div className="assistant-avatar"><Bot /></div><div><div className="assistant-title-row"><SheetTitle>Asistente Mantis</SheetTitle><Badge className="demo-badge">MODO DEMO</Badge></div><SheetDescription>Asistente demostrativo con respuestas trazables.</SheetDescription></div></SheetHeader>
          <div className="assistant-context"><span>CONTEXTO ACTIVO</span><div><Activity /><strong>{selected.name}</strong><small>{selected.id} · {formatHours(selected.hours)} h</small></div></div>
          <div className="assistant-thread">
            <div className="assistant-welcome"><Sparkles /><h3>¿Qué necesitas entender?</h3><p>Puedo explicar alertas, resumir historiales y guiar registros usando los datos disponibles.</p></div>
            {!assistantReply && <div className="suggestion-grid"><button onClick={() => setPrompt('¿Por qué esta máquina requiere atención?')}>¿Por qué requiere atención?</button><button onClick={() => setPrompt('¿Qué debo inspeccionar primero?')}>¿Qué inspecciono primero?</button><button onClick={() => setPrompt('Resume el historial reciente')}>Resumir historial</button></div>}
            {assistantReply && <div className="assistant-response"><div className="response-icon"><Bot /></div><div><p>{assistantReply}</p><div className="source-chip"><FileText /> Fuente: {assistantSource} · {selected.id}</div><div className="assistant-response-actions"><Button onClick={() => { setAssistantOpen(false); setMaintenanceDialogOpen(true); }}><Wrench data-icon="inline-start" /> Registrar servicio</Button><Button variant="outline" onClick={() => { setAssistantOpen(false); setCaseWorkspaceOpen(true); }}><ClipboardCheck data-icon="inline-start" /> Abrir caso RCM</Button></div></div></div>}
          </div>
          <form className="assistant-composer" onSubmit={askAssistant}><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Pregunta sobre esta máquina..." aria-label="Pregunta para el asistente demostrativo" /><div><span><ShieldCheck /> Las acciones requieren confirmación</span><Button type="submit" size="icon" aria-label="Enviar pregunta"><Send /></Button></div></form>
        </SheetContent>
      </Sheet>}
    </main>
  );
}
