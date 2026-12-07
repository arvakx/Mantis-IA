// Reglas del calendario mensual y de las etiquetas de equipo. Sin base de datos.
// Ver docs/product/CALENDARIO_Y_ETIQUETAS.md.
import { projectSchedule, type SchedulePlan } from './reports';

export const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
const DAY = 86400000;
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** «2026-12» válido (años 2000–2100) o null. */
export function validMonth(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return null;
  const y = Number(value.slice(0, 4));
  return y >= 2000 && y <= 2100 ? value : null;
}
export function monthRange(month: string) {
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`, last = toDay(Date.UTC(y, m, 0));
  return { first, last };
}
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** Semanas del mes, de lunes a domingo. Los días de otros meses van como null. */
export function monthGrid(month: string): (string | null)[][] {
  const { first, last } = monthRange(month);
  const offset = (new Date(toMs(first)).getUTCDay() + 6) % 7; // lunes = 0
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let t = toMs(first); t <= toMs(last); t += DAY) cells.push(toDay(t));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export type CalendarState = 'overdue' | 'due_soon' | 'current' | 'unknown' | 'projected' | 'done';
export type CalendarEntry = {
  day: string; state: CalendarState; kind: string; title: string;
  assetId: string; assetCode: string; assetName: string; location: string;
  planId: string | null; orderId: string | null; orderCode: string | null; orderStatus: string | null;
  assignedUserId: string | null; assignedName: string | null; alsoByUsage: boolean;
};
export type OpenOrder = { id: string; code: string; status: string; preventive_plan_id: string; assigned_user_id: string | null; assigned_name: string | null };
export type DoneOrder = {
  id: string; code: string; task: string; type: string; kind: string | null; performed_at: string; validation_status: string;
  asset_id: string; asset_code: string; asset_name: string; location: string; assigned_user_id: string | null; technician_name: string | null;
};

/**
 * Entradas del calendario de un mes.
 * - Trabajos hechos (ejecución enviada o validada) en su fecha de ejecución.
 * - Vencimientos de los planes desde hoy: el primero es el real (con su estado y su orden abierta, si la hay);
 *   los siguientes son proyecciones. Un mes que ya pasó solo muestra lo hecho.
 * - «overdue»: lo que ya venció antes de hoy, para mostrarlo aparte en el mes actual.
 */
export function buildCalendar(input: {
  month: string; today: string; plans: (SchedulePlan & { asset_id: string })[];
  planStates: Record<string, string>; openOrders: OpenOrder[]; done: DoneOrder[];
}) {
  const { first, last } = monthRange(input.month);
  const byPlan = new Map(input.openOrders.map(o => [o.preventive_plan_id, o]));
  const entries: CalendarEntry[] = [];
  for (const d of input.done) {
    const day = d.performed_at.slice(0, 10);
    if (day < first || day > last) continue;
    entries.push({ day, state: 'done', kind: d.type === 'incident' ? 'incident' : d.kind ?? 'maintenance', title: d.task, assetId: d.asset_id, assetCode: d.asset_code, assetName: d.asset_name, location: d.location, planId: null, orderId: d.id, orderCode: d.code, orderStatus: d.validation_status === 'validated' ? 'validated' : 'completed', assignedUserId: d.assigned_user_id, assignedName: d.technician_name, alsoByUsage: false });
  }
  const withOrder = (planId: string) => {
    const o = byPlan.get(planId);
    return o ? { orderId: o.id, orderCode: o.code, orderStatus: o.status, assignedUserId: o.assigned_user_id, assignedName: o.assigned_name } : { orderId: null, orderCode: null, orderStatus: null, assignedUserId: null, assignedName: null };
  };
  let overdue: CalendarEntry[] = [];
  if (last >= input.today) {
    const s = projectSchedule(input.plans, input.today, last, 400);
    for (const e of s.months.flatMap(m => m.entries)) {
      if (e.day < first) continue;
      const state: CalendarState = e.projected ? 'projected' : ((input.planStates[e.planId] as CalendarState) ?? 'unknown');
      entries.push({ day: e.day, state, kind: e.kind, title: e.title, assetId: e.assetId, assetCode: e.assetCode, assetName: e.assetName, location: e.location, planId: e.planId, ...(e.projected ? withOrder('') : withOrder(e.planId)), alsoByUsage: e.alsoByUsage });
    }
    if (first <= input.today) overdue = s.overdue.map(e => ({ day: e.day, state: 'overdue' as const, kind: e.kind, title: e.title, assetId: e.assetId, assetCode: e.assetCode, assetName: e.assetName, location: e.location, planId: e.planId, ...withOrder(e.planId), alsoByUsage: e.alsoByUsage }));
  }
  const order: CalendarState[] = ['overdue', 'due_soon', 'unknown', 'current', 'projected', 'done'];
  entries.sort((a, b) => a.day.localeCompare(b.day) || order.indexOf(a.state) - order.indexOf(b.state) || a.assetCode.localeCompare(b.assetCode));
  return { month: input.month, first, last, today: input.today, entries, overdue };
}

/** Lo que dice la etiqueta de un equipo. «NO USAR» si está fuera de servicio o su calibración no es conforme o está vencida. */
export function labelStatus(input: { availability: string; status: string; calibration: string | null }) {
  if (input.status !== 'active') return { stop: true, text: 'NO USAR · equipo desactivado' };
  if (input.availability === 'out_of_service') return { stop: true, text: 'NO USAR · fuera de servicio' };
  if (input.calibration === 'non_conforming') return { stop: true, text: 'NO USAR · calibración no conforme' };
  if (input.calibration === 'overdue') return { stop: true, text: 'NO USAR · calibración vencida' };
  return { stop: false, text: '' };
}

export const LABEL_SIZES = { small: { label: 'Pequeña (5 × 3 cm)', w: 50, h: 30 }, medium: { label: 'Mediana (7 × 4 cm)', w: 70, h: 40 } } as const;
export type LabelSize = keyof typeof LABEL_SIZES;
