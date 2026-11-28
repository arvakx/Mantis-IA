// Reglas puras (sin base de datos) de versionado de planes y listas de verificación.

export type StepKind = 'check' | 'number' | 'text';
export type ChecklistStep = { id: string; text: string; kind: StepKind; unit: string; required: boolean };
export type StepAnswer = 'pass' | 'fail' | 'na';
export type ChecklistResult = { stepId: string; result: StepAnswer | ''; value: string; note: string };

export const MAX_STEPS = 40;
const KINDS: readonly StepKind[] = ['check', 'number', 'text'];
const ANSWERS: readonly StepAnswer[] = ['pass', 'fail', 'na'];

export class ChecklistError extends Error {}

const clip = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Limpia la lista que llega del formulario. Ignora filas vacías y conserva los ids existentes. */
export function sanitizeChecklist(input: unknown, makeId: () => string = () => crypto.randomUUID()): ChecklistStep[] {
  if (input === undefined || input === null || input === '') return [];
  if (!Array.isArray(input)) throw new ChecklistError('La lista de verificación no es válida.');
  const steps: ChecklistStep[] = [];
  const used = new Set<string>();
  for (const raw of input) {
    if (!isRecord(raw)) continue;
    const text = clip(raw.text, 300);
    if (!text) continue;
    if (steps.length >= MAX_STEPS) throw new ChecklistError(`La lista admite hasta ${MAX_STEPS} pasos.`);
    const kind = KINDS.includes(raw.kind as StepKind) ? (raw.kind as StepKind) : 'check';
    let id = clip(raw.id, 40);
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || used.has(id)) id = makeId();
    used.add(id);
    steps.push({ id, text, kind, unit: kind === 'number' ? clip(raw.unit, 20) : '', required: raw.required !== false });
  }
  return steps;
}

/** Lee la lista guardada como texto JSON; si está dañada devuelve una lista vacía. */
export function parseChecklist(json: unknown): ChecklistStep[] {
  if (typeof json !== 'string' || !json) return [];
  try { return sanitizeChecklist(JSON.parse(json), () => crypto.randomUUID()); } catch { return []; }
}

/** Deja solo respuestas de pasos que existen, en el orden de la lista. */
export function normalizeResults(steps: ChecklistStep[], input: unknown): ChecklistResult[] {
  const byId = new Map<string, Record<string, unknown>>();
  if (Array.isArray(input)) for (const r of input) if (isRecord(r) && typeof r.stepId === 'string') byId.set(r.stepId, r);
  return steps.map(step => {
    const r = byId.get(step.id) ?? {};
    return {
      stepId: step.id,
      result: ANSWERS.includes(r.result as StepAnswer) ? (r.result as StepAnswer) : '',
      value: clip(typeof r.value === 'number' ? String(r.value) : r.value, 200),
      note: clip(r.note, 500),
    };
  });
}

function isAnswered(step: ChecklistStep, r: ChecklistResult) {
  if (r.result === 'na') return true;
  return step.kind === 'check' ? r.result !== '' : r.value !== '';
}

/** Lista de problemas que impiden enviar a revisión (vacía = todo en orden). */
export function checklistProblems(steps: ChecklistStep[], results: ChecklistResult[]): string[] {
  const problems: string[] = [];
  steps.forEach((step, i) => {
    const r = results.find(x => x.stepId === step.id) ?? { stepId: step.id, result: '', value: '', note: '' };
    const label = `Paso ${i + 1}`;
    if (step.required && !isAnswered(step, r)) problems.push(`${label}: falta responder «${step.text}».`);
    if (step.kind === 'number' && r.value !== '' && r.result !== 'na' && !Number.isFinite(Number(r.value.replace(',', '.')))) {
      problems.push(`${label}: «${r.value}» no es un número.`);
    }
    if (r.result === 'fail' && !r.note) problems.push(`${label}: explica en la nota por qué no cumple.`);
  });
  return problems;
}

export type PlanSnapshot = {
  title: string;
  procedure: string;
  checklist: ChecklistStep[];
  triggerType: string;
  intervalUsage: number | null;
  intervalDays: number | null;
  scheduleBasis: string;
  source: string;
};

const FIELD_LABELS: Array<[keyof PlanSnapshot, string]> = [
  ['title', 'tarea'],
  ['procedure', 'procedimiento'],
  ['checklist', 'lista de verificación'],
  ['triggerType', 'criterio'],
  ['intervalUsage', 'intervalo de uso'],
  ['intervalDays', 'intervalo de días'],
  ['scheduleBasis', 'base del calendario'],
  ['source', 'fuente'],
];

/** Nombres de los campos que cambiaron entre dos versiones (vacío = no hay cambios reales). */
export function changedFields(before: PlanSnapshot, after: PlanSnapshot): string[] {
  return FIELD_LABELS.filter(([key]) => JSON.stringify(before[key]) !== JSON.stringify(after[key])).map(([, label]) => label);
}
