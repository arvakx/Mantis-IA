// Reglas de los indicadores de cumplimiento. Sin base de datos: una sola definición para todo el sistema.
// Las fórmulas escritas (FORMULAS) se muestran en pantalla y están en docs/product/INDICADORES.md.

export const PENDING_STATUSES = ['open', 'assigned', 'in_progress', 'blocked'] as const;
export const PERIODS = [30, 90, 365] as const;
const DAY_MS = 86400000;

export const FORMULAS = {
  pending: 'Órdenes en estado Pendiente, Asignada, En ejecución o Bloqueada. No incluye las Por validar ni las canceladas.',
  review: 'Órdenes cuya ejecución ya se envió y falta que el responsable la valide. El trabajo ya se hizo.',
  overdue: 'Órdenes pendientes (las 4 de «Pendientes») cuya fecha límite ya pasó, o cuya meta de horas o ciclos ya se alcanzó con la lectura actual del equipo. Una orden Por validar nunca cuenta como vencida. Los hallazgos no tienen fecha límite: no se vencen.',
  plansWithoutOrder: 'Planes preventivos activos, de equipos activos, que ya están vencidos y todavía no tienen una orden abierta. Nadie está actuando sobre ellos.',
  onTime: 'Entre las órdenes validadas en el período que tenían fecha o meta: a tiempo ÷ validadas con fecha o meta × 100. A tiempo = se ejecutó en la fecha límite o antes (por la fecha de ejecución, no la de validación) y, si tenía meta de uso, con la lectura del servicio en la meta o por debajo. Sin órdenes con fecha o meta se muestra «—», no 0 %.',
  backlog: 'Pendientes + Por validar al día de hoy. La edad se cuenta desde que se creó la orden. Creadas = órdenes creadas en el período; Cerradas = órdenes validadas en el período; Neto = Creadas − Cerradas (positivo: el trabajo crece).',
} as const;

export type OpenOrder = {
  status: string; due_at: string | null; due_meter_value: number | null; current_value: number | null; created_at: string;
};
export type ValidatedOrder = {
  due_at: string | null; due_meter_value: number | null; performed_at: string | null; meter_value: number | null;
};

const dayOf = (value: string | null | undefined) => (typeof value === 'string' && value.length >= 10 ? value.slice(0, 10) : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const isPending = (status: string) => (PENDING_STATUSES as readonly string[]).includes(status);

/** Vencida: pendiente con fecha límite pasada o meta de uso alcanzada. */
export function isOverdueOrder(order: OpenOrder, today: string): boolean {
  if (!isPending(order.status)) return false;
  const due = dayOf(order.due_at);
  if (due !== null && due < today) return true;
  const meter = num(order.due_meter_value), current = num(order.current_value);
  return meter !== null && current !== null && current >= meter;
}

export const hasDeadline = (order: Pick<ValidatedOrder, 'due_at' | 'due_meter_value'>) =>
  dayOf(order.due_at) !== null || num(order.due_meter_value) !== null;

/** A tiempo: ejecutada en la fecha límite o antes y, si hay meta de uso, con la lectura en la meta o por debajo. */
export function isOnTime(order: ValidatedOrder): boolean {
  const due = dayOf(order.due_at), performed = dayOf(order.performed_at);
  if (due !== null && (performed === null || performed > due)) return false;
  const meterDue = num(order.due_meter_value), meter = num(order.meter_value);
  if (meterDue !== null && meter !== null && meter > meterDue) return false;
  return true;
}

export function ageInDays(createdAt: string, today: string): number {
  const created = dayOf(createdAt);
  if (created === null) return 0;
  return Math.max(0, Math.floor((toMs(today) - toMs(created)) / DAY_MS));
}

/** Primer día de un período de N días que termina hoy (incluido). */
export function periodStart(today: string, days: number): string {
  return new Date(toMs(today) - (days - 1) * DAY_MS).toISOString().slice(0, 10);
}

export type Indicators = {
  period: { days: number; from: string; to: string };
  pending: number;
  review: number;
  overdue: number;
  plansWithoutOrder: number;
  onTime: { withDeadline: number; onTime: number; late: number; percent: number | null };
  backlog: {
    total: number; averageAge: number | null; oldest: number | null;
    ages: { upTo7: number; from8To30: number; over30: number };
    created: number; closed: number; net: number;
  };
};

export function computeIndicators(input: {
  open: OpenOrder[]; validated: ValidatedOrder[]; plansWithoutOrder: number;
  created: number; closed: number; today: string; days: number;
}): Indicators {
  const pendingOrders = input.open.filter(o => isPending(o.status));
  const review = input.open.filter(o => o.status === 'completed').length;
  const overdue = input.open.filter(o => isOverdueOrder(o, input.today)).length;
  const withDeadline = input.validated.filter(hasDeadline);
  const onTime = withDeadline.filter(isOnTime).length;
  const backlogOrders = [...pendingOrders, ...input.open.filter(o => o.status === 'completed')];
  const ages = backlogOrders.map(o => ageInDays(o.created_at, input.today));
  return {
    period: { days: input.days, from: periodStart(input.today, input.days), to: input.today },
    pending: pendingOrders.length,
    review,
    overdue,
    plansWithoutOrder: input.plansWithoutOrder,
    onTime: {
      withDeadline: withDeadline.length, onTime, late: withDeadline.length - onTime,
      percent: withDeadline.length ? Math.round((onTime / withDeadline.length) * 1000) / 10 : null,
    },
    backlog: {
      total: backlogOrders.length,
      averageAge: ages.length ? Math.round((ages.reduce((a, b) => a + b, 0) / ages.length) * 10) / 10 : null,
      oldest: ages.length ? Math.max(...ages) : null,
      ages: { upTo7: ages.filter(a => a <= 7).length, from8To30: ages.filter(a => a > 7 && a <= 30).length, over30: ages.filter(a => a > 30).length },
      created: input.created, closed: input.closed, net: input.created - input.closed,
    },
  };
}
