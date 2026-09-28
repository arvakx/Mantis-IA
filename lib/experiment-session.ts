import type { ExperimentScenarioId } from './experiment-scenarios';

export const EXPERIMENT_ACTIVE_KEY = 'mantis-ia-experiment-active-v1';
export const EXPERIMENT_RESULTS_KEY = 'mantis-ia-experiment-results-v1';

export type ExperimentTaskId = 'locate' | 'register' | 'confirm';
export type ExperimentPhase = 'Piloto' | 'Definitiva';

export type ExperimentTaskResult = {
  id: ExperimentTaskId;
  startedAt: number | null;
  finishedAt: number | null;
  elapsedMs: number | null;
  completed: boolean | null;
  errors: number | null;
  note: string;
};

export type ExperimentSession = {
  id: string;
  participantCode: string;
  scenarioId: ExperimentScenarioId;
  phase: ExperimentPhase;
  profile: string;
  startedAt: number;
  finishedAt: number | null;
  status: 'active' | 'completed' | 'cancelled';
  currentTaskIndex: number;
  tasks: ExperimentTaskResult[];
};

export const experimentTaskDefinitions: Array<{ id: ExperimentTaskId; title: string; instruction: string }> = [
  { id: 'locate', title: '1. Ubicar la prioridad', instruction: 'Identifica qué máquina requiere atención inmediata y explica el motivo.' },
  { id: 'register', title: '2. Registrar mantenimiento', instruction: 'Registra la intervención usando la orden entregada por el moderador.' },
  { id: 'confirm', title: '3. Confirmar los datos', instruction: 'Encuentra el registro creado y confirma sus horas, técnico y fuente.' },
];

function copy(session: ExperimentSession): ExperimentSession {
  return { ...session, tasks: session.tasks.map((task) => ({ ...task })) };
}

export function createExperimentSession(input: {
  participantCode: string;
  scenarioId: ExperimentScenarioId;
  phase?: ExperimentPhase;
  profile?: string;
  now?: number;
  id?: string;
}): ExperimentSession {
  const now = input.now ?? Date.now();
  return {
    id: input.id ?? `exp-${now}`,
    participantCode: input.participantCode.trim().toUpperCase(),
    scenarioId: input.scenarioId,
    phase: input.phase ?? 'Piloto',
    profile: input.profile?.trim() ?? '',
    startedAt: now,
    finishedAt: null,
    status: 'active',
    currentTaskIndex: 0,
    tasks: experimentTaskDefinitions.map(({ id }) => ({ id, startedAt: null, finishedAt: null, elapsedMs: null, completed: null, errors: null, note: '' })),
  };
}

export function startCurrentExperimentTask(session: ExperimentSession, now = Date.now()): ExperimentSession {
  if (session.status !== 'active') return session;
  const next = copy(session);
  const task = next.tasks[next.currentTaskIndex];
  if (task && task.startedAt === null) task.startedAt = now;
  return next;
}

export function stopCurrentExperimentTask(session: ExperimentSession, now = Date.now()): ExperimentSession {
  if (session.status !== 'active') return session;
  const next = copy(session);
  const task = next.tasks[next.currentTaskIndex];
  if (task?.startedAt !== null && task.finishedAt === null) {
    task.finishedAt = now;
    task.elapsedMs = Math.max(0, now - task.startedAt);
  }
  return next;
}

export function reviewCurrentExperimentTask(
  session: ExperimentSession,
  review: { completed: boolean; errors: number; note?: string },
  now = Date.now(),
): ExperimentSession {
  const next = copy(session);
  const task = next.tasks[next.currentTaskIndex];
  if (!task || task.elapsedMs === null) return session;
  task.completed = review.completed;
  task.errors = Math.max(0, Math.trunc(review.errors));
  task.note = review.note?.trim() ?? '';
  if (next.currentTaskIndex === next.tasks.length - 1) {
    next.status = 'completed';
    next.finishedAt = now;
  } else {
    next.currentTaskIndex += 1;
  }
  return next;
}

export function cancelExperimentSession(session: ExperimentSession, now = Date.now()): ExperimentSession {
  return { ...copy(session), status: 'cancelled', finishedAt: now };
}

function csvCell(value: string | number | boolean | null): string {
  const text = value === null ? '' : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function experimentSessionsToCsv(sessions: ExperimentSession[]): string {
  const header = ['sesion', 'participante', 'fase', 'perfil', 'escenario', 'estado', 'tarea', 'segundos', 'completada', 'errores', 'observacion', 'inicio', 'fin'];
  const rows = sessions.flatMap((session) => session.tasks.map((task) => {
    const definition = experimentTaskDefinitions.find((item) => item.id === task.id);
    return [
      session.id, session.participantCode, session.phase, session.profile, session.scenarioId, session.status,
      definition?.title ?? task.id, task.elapsedMs === null ? '' : (task.elapsedMs / 1000).toFixed(2),
      task.completed === null ? '' : task.completed ? 'Sí' : 'No', task.errors, task.note,
      new Date(session.startedAt).toISOString(), session.finishedAt === null ? '' : new Date(session.finishedAt).toISOString(),
    ].map(csvCell).join(',');
  }));
  return `\uFEFF${header.map(csvCell).join(',')}\n${rows.join('\n')}`;
}
