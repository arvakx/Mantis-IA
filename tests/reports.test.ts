import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, footerText, projectSchedule, readReportFilters, type SchedulePlan } from '../lib/reports';

const TODAY = '2026-12-03';
const plan = (p: Partial<SchedulePlan>): SchedulePlan => ({
  id: 'p', title: 'Plan', kind: 'maintenance', asset_code: 'EQ-1', asset_name: 'Equipo', location: 'Sala',
  trigger_type: 'calendar', interval_days: 30, interval_usage: null, schedule_basis: 'completion',
  next_due_at: '2026-12-20', next_due_usage: null, current_value: null, unit: null, ...p,
});

void test('filtros: tipo obligatorio, valores fuera de lista vuelven al defecto', () => {
  assert.equal(readReportFilters(new URLSearchParams('report=otro'), TODAY), null);
  const c = readReportFilters(new URLSearchParams('report=compliance&days=7&location=%20Sala%201%20'), TODAY)!;
  assert.equal(c.days, 90); assert.equal(c.from, '2026-09-05'); assert.equal(c.to, TODAY); assert.equal(c.location, 'Sala 1');
  const s = readReportFilters(new URLSearchParams('report=schedule&months=12'), TODAY)!;
  assert.equal(s.from, TODAY); assert.equal(s.to, '2027-12-03');
  assert.equal(readReportFilters(new URLSearchParams('report=schedule&inactive=1'), TODAY)!.inactive, false, 'solo el inventario incluye desactivados');
  assert.equal(readReportFilters(new URLSearchParams('report=inventory&inactive=1'), TODAY)!.inactive, true);
});

void test('sumar meses respeta el fin de mes', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-12-03', 3), '2027-03-03');
});

void test('cronograma: primera fecha real y las siguientes proyectadas', () => {
  const r = projectSchedule([plan({})], TODAY, '2027-03-03');
  assert.deepEqual(r.months.flatMap(m => m.entries.map(e => [e.day, e.projected])), [['2026-12-20', false], ['2027-01-19', true], ['2027-02-18', true]]);
  assert.deepEqual(r.months.map(m => m.month), ['2026-12', '2027-01', '2027-02']);
});

void test('cronograma: un plan vencido va a «vencidos» y se proyecta desde hoy (desde la ejecución) o con su cadencia (fijo)', () => {
  const late = projectSchedule([plan({ next_due_at: '2026-11-01' })], TODAY, '2027-01-31');
  assert.equal(late.overdue.length, 1); assert.equal(late.overdue[0].day, '2026-11-01');
  assert.equal(late.months[0].entries[0].day, '2027-01-02'); assert.equal(late.months[0].entries[0].projected, true);
  const fixed = projectSchedule([plan({ next_due_at: '2026-11-01', schedule_basis: 'fixed' })], TODAY, '2027-01-31');
  assert.deepEqual(fixed.months.flatMap(m => m.entries.map(e => e.day)), ['2026-12-31', '2027-01-30']);
});

void test('cronograma: por uso y sin fecha van aparte; «lo que ocurra primero» se marca', () => {
  const r = projectSchedule([
    plan({ id: 'u', trigger_type: 'usage', next_due_at: null, next_due_usage: 500, current_value: 420.5, unit: 'h' }),
    plan({ id: 'n', next_due_at: null }),
    plan({ id: 'w', trigger_type: 'whichever_first', next_due_at: '2026-12-10' }),
  ], TODAY, '2026-12-31');
  assert.equal(r.byUsage.length, 1); assert.equal(r.byUsage[0].remaining, 79.5);
  assert.equal(r.noDate.length, 1);
  assert.equal(r.months[0].entries[0].alsoByUsage, true);
});

void test('cronograma: tope de repeticiones por plan', () => {
  const r = projectSchedule([plan({ interval_days: 1 })], TODAY, '2027-12-31', 10);
  assert.equal(r.total, 10);
});

void test('texto del pie de página sin caracteres que rompan la regla CSS', () => {
  assert.equal(footerText(['Lab "A"', '', 'x\\y']), 'Lab  A  · x y');
});
