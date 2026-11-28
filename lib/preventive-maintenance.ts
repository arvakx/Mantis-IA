export type PreventiveTrigger = 'usage' | 'calendar' | 'whichever_first';
export type PreventiveState = 'current' | 'due_soon' | 'overdue';

export type PreventivePlanInput = {
  trigger: PreventiveTrigger;
  intervalUsage?: number | null;
  intervalDays?: number | null;
  lastCompletedUsage?: number | null;
  lastCompletedAt?: string | null;
  leadUsage?: number;
  leadDays?: number;
  /** Vencimientos ya guardados: si existen, mandan sobre el cálculo (así editar la frecuencia no mueve el vencimiento en curso). */
  dueUsage?: number | null;
  dueAt?: string | null;
};

export type PreventiveSchedule = {
  nextDueUsage: number | null;
  nextDueAt: string | null;
};

function isPositive(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function parseDay(value: string | null | undefined) {
  if (!value) return null;
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDay(value: Date) {
  return value.toISOString().slice(0, 10);
}

/** Calcula el próximo vencimiento sin mezclarlo con el estado visual de la demo. */
export function calculatePreventiveSchedule(plan: PreventivePlanInput): PreventiveSchedule {
  const usageEnabled = plan.trigger !== 'calendar';
  const calendarEnabled = plan.trigger !== 'usage';

  const calculatedUsage =
    usageEnabled && isPositive(plan.intervalUsage) && typeof plan.lastCompletedUsage === 'number'
      ? plan.lastCompletedUsage + plan.intervalUsage
      : null;
  const nextDueUsage = usageEnabled && typeof plan.dueUsage === 'number' ? plan.dueUsage : calculatedUsage;

  const completedAt = parseDay(plan.lastCompletedAt);
  let nextDueAt: string | null = null;
  if (calendarEnabled && isPositive(plan.intervalDays) && completedAt) {
    completedAt.setUTCDate(completedAt.getUTCDate() + plan.intervalDays);
    nextDueAt = formatDay(completedAt);
  }

  if (calendarEnabled && plan.dueAt && parseDay(plan.dueAt)) nextDueAt = plan.dueAt.slice(0, 10);
  return { nextDueUsage, nextDueAt };
}

function usageState(currentUsage: number | null | undefined, due: number | null, lead: number) {
  if (due === null || typeof currentUsage !== 'number' || !Number.isFinite(currentUsage)) return null;
  if (currentUsage >= due) return 'overdue' as const;
  if (currentUsage >= due - Math.max(lead, 0)) return 'due_soon' as const;
  return 'current' as const;
}

function calendarState(today: string, due: string | null, leadDays: number) {
  const todayDate = parseDay(today);
  const dueDate = parseDay(due);
  if (!todayDate || !dueDate) return null;
  if (todayDate >= dueDate) return 'overdue' as const;
  const warningDate = new Date(dueDate);
  warningDate.setUTCDate(warningDate.getUTCDate() - Math.max(leadDays, 0));
  if (todayDate >= warningDate) return 'due_soon' as const;
  return 'current' as const;
}

const stateWeight: Record<PreventiveState, number> = { current: 0, due_soon: 1, overdue: 2 };

/**
 * Para planes «lo que ocurra primero», prevalece la condición más urgente.
 * Si una dimensión todavía no tiene datos, se usa la que sí puede calcularse.
 */
export function calculatePreventiveState(
  plan: PreventivePlanInput,
  current: { usage?: number | null; today: string },
): PreventiveState | null {
  const schedule = calculatePreventiveSchedule(plan);
  const states: PreventiveState[] = [];

  if (plan.trigger !== 'calendar') {
    const state = usageState(current.usage, schedule.nextDueUsage, plan.leadUsage ?? 0);
    if (state) states.push(state);
  }
  if (plan.trigger !== 'usage') {
    const state = calendarState(current.today, schedule.nextDueAt, plan.leadDays ?? 0);
    if (state) states.push(state);
  }

  return states.length === 0
    ? null
    : states.reduce((mostUrgent, state) =>
        stateWeight[state] > stateWeight[mostUrgent] ? state : mostUrgent,
      );
}
