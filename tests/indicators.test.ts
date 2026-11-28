import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ageInDays, computeIndicators, hasDeadline, isOnTime, isOverdueOrder, isPending, periodStart, type OpenOrder } from '../lib/indicators';

const TODAY = '2026-11-27';
const order = (o: Partial<OpenOrder> = {}): OpenOrder => ({ status: 'open', due_at: null, due_meter_value: null, current_value: null, created_at: '2026-11-20T10:00:00Z', ...o });

void test('pendientes son 4 estados; Por validar y canceladas no', () => {
  for (const s of ['open', 'assigned', 'in_progress', 'blocked']) assert.equal(isPending(s), true, s);
  for (const s of ['completed', 'validated', 'cancelled']) assert.equal(isPending(s), false, s);
});

void test('vencida por fecha: el día límite aún no está vencida, el siguiente sí', () => {
  assert.equal(isOverdueOrder(order({ due_at: '2026-11-27' }), TODAY), false);
  assert.equal(isOverdueOrder(order({ due_at: '2026-11-26' }), TODAY), true);
  assert.equal(isOverdueOrder(order({ due_at: '2026-11-26T12:00:00-05:00' }), TODAY), true);
  assert.equal(isOverdueOrder(order({ due_at: '2026-12-01' }), TODAY), false);
});

void test('vencida por meta de uso: se alcanza al llegar a la meta, no antes', () => {
  assert.equal(isOverdueOrder(order({ due_meter_value: 500, current_value: 499.9 }), TODAY), false);
  assert.equal(isOverdueOrder(order({ due_meter_value: 500, current_value: 500 }), TODAY), true);
  assert.equal(isOverdueOrder(order({ due_meter_value: 500, current_value: null }), TODAY), false, 'sin lectura no se puede afirmar');
});

void test('sin fecha ni meta (hallazgos) nunca vence; por validar y bloqueadas según corresponda', () => {
  assert.equal(isOverdueOrder(order(), TODAY), false);
  assert.equal(isOverdueOrder(order({ status: 'completed', due_at: '2026-01-01' }), TODAY), false, 'por validar no vence');
  assert.equal(isOverdueOrder(order({ status: 'blocked', due_at: '2026-01-01' }), TODAY), true);
  assert.equal(isOverdueOrder(order({ status: 'validated', due_at: '2026-01-01' }), TODAY), false);
  assert.equal(isOverdueOrder(order({ status: 'cancelled', due_at: '2026-01-01' }), TODAY), false);
});

void test('a tiempo: ejecutada el mismo día límite cuenta; un día después no', () => {
  assert.equal(isOnTime({ due_at: '2026-11-10', due_meter_value: null, performed_at: '2026-11-10T12:00:00-05:00', meter_value: null }), true);
  assert.equal(isOnTime({ due_at: '2026-11-10', due_meter_value: null, performed_at: '2026-11-11T12:00:00-05:00', meter_value: null }), false);
  assert.equal(isOnTime({ due_at: '2026-11-10', due_meter_value: null, performed_at: null, meter_value: null }), false, 'sin fecha de ejecución no se puede dar por a tiempo');
});

void test('a tiempo con meta de uso: la lectura del servicio debe estar en la meta o por debajo', () => {
  const base = { due_at: null, due_meter_value: 500, performed_at: '2026-11-10', meter_value: 500 };
  assert.equal(isOnTime(base), true);
  assert.equal(isOnTime({ ...base, meter_value: 501 }), false);
  assert.equal(isOnTime({ ...base, due_at: '2026-11-09', meter_value: 400 }), false, 'cumple uso pero llegó tarde por fecha');
  assert.equal(isOnTime({ ...base, meter_value: null }), true, 'sin lectura se evalúa solo la fecha');
});

void test('tener fecha o meta decide si entra en el porcentaje', () => {
  assert.equal(hasDeadline({ due_at: null, due_meter_value: null }), false);
  assert.equal(hasDeadline({ due_at: '2026-11-10', due_meter_value: null }), true);
  assert.equal(hasDeadline({ due_at: null, due_meter_value: 0 }), true);
});

void test('edad y período', () => {
  assert.equal(ageInDays('2026-11-27T23:59:00Z', TODAY), 0);
  assert.equal(ageInDays('2026-11-20T01:00:00Z', TODAY), 7);
  assert.equal(ageInDays('2027-01-01', TODAY), 0, 'una fecha futura no da edad negativa');
  assert.equal(periodStart(TODAY, 30), '2026-10-29');
  assert.equal(periodStart(TODAY, 1), TODAY);
});

void test('ejemplo completo: pendientes, vencidos, % a tiempo y acumulado', () => {
  const open: OpenOrder[] = [
    order({ status: 'open', due_at: '2026-10-31', created_at: '2026-10-01' }),          // vencida, 57 días
    order({ status: 'assigned', due_at: '2026-12-31', created_at: '2026-11-25' }),      // al día, 2 días
    order({ status: 'in_progress', due_meter_value: 50, current_value: 100, created_at: '2026-11-17' }), // vencida por uso, 10 días
    order({ status: 'blocked', due_at: '2026-11-01', created_at: '2026-11-27' }),       // vencida, 0 días
    order({ status: 'completed', due_at: '2026-10-01', created_at: '2026-10-10' }),     // por validar: no vence
    order({ status: 'open', created_at: '2026-11-26' }),                                // hallazgo, 1 día
  ];
  const validated = [
    { due_at: '2026-12-01', due_meter_value: null, performed_at: '2026-11-22', meter_value: null },  // a tiempo
    { due_at: '2026-10-31', due_meter_value: null, performed_at: '2026-11-25', meter_value: null },  // tarde
    { due_at: null, due_meter_value: null, performed_at: '2026-11-20', meter_value: null },          // hallazgo: fuera del %
  ];
  const r = computeIndicators({ open, validated, plansWithoutOrder: 1, created: 9, closed: 3, today: TODAY, days: 30 });
  assert.equal(r.pending, 5);
  assert.equal(r.review, 1);
  assert.equal(r.overdue, 3);
  assert.equal(r.plansWithoutOrder, 1);
  assert.deepEqual(r.onTime, { withDeadline: 2, onTime: 1, late: 1, percent: 50 });
  assert.equal(r.backlog.total, 6);
  assert.equal(r.backlog.oldest, 57);
  assert.deepEqual(r.backlog.ages, { upTo7: 3, from8To30: 1, over30: 2 });
  assert.equal(r.backlog.averageAge, Math.round(((57 + 2 + 10 + 0 + 48 + 1) / 6) * 10) / 10);
  assert.deepEqual([r.backlog.created, r.backlog.closed, r.backlog.net], [9, 3, 6]);
  assert.deepEqual(r.period, { days: 30, from: '2026-10-29', to: TODAY });
});

void test('sin datos: el porcentaje es "—" (null), no 0 %, y no hay promedios inventados', () => {
  const r = computeIndicators({ open: [], validated: [{ due_at: null, due_meter_value: null, performed_at: '2026-11-20', meter_value: null }], plansWithoutOrder: 0, created: 0, closed: 0, today: TODAY, days: 90 });
  assert.equal(r.onTime.percent, null);
  assert.equal(r.onTime.withDeadline, 0);
  assert.equal(r.backlog.averageAge, null);
  assert.equal(r.backlog.oldest, null);
  assert.equal(r.pending + r.review + r.overdue + r.backlog.total, 0);
});

void test('todo a tiempo es 100 % y todo tarde es 0 %', () => {
  const ok = { due_at: '2026-12-01', due_meter_value: null, performed_at: '2026-11-20', meter_value: null };
  assert.equal(computeIndicators({ open: [], validated: [ok, ok], plansWithoutOrder: 0, created: 0, closed: 2, today: TODAY, days: 30 }).onTime.percent, 100);
  const late = { ...ok, performed_at: '2026-12-05' };
  assert.equal(computeIndicators({ open: [], validated: [late], plansWithoutOrder: 0, created: 0, closed: 1, today: TODAY, days: 30 }).onTime.percent, 0);
});
