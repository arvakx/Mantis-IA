import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCalendar, labelStatus, monthGrid, monthRange, shiftMonth, validMonth } from '../lib/calendar';

const plan = (p: Record<string, unknown>) => ({
  id: 'p1', asset_id: 'a1', title: 'Limpieza', kind: 'maintenance', asset_code: 'EQ-1', asset_name: 'Equipo', location: 'Sala',
  trigger_type: 'calendar', interval_days: 7, interval_usage: null, schedule_basis: 'completion',
  next_due_at: '2026-12-10', next_due_usage: null, current_value: null, unit: null, ...p,
}) as never;

void test('meses: validación, rango y desplazamiento', () => {
  assert.equal(validMonth('2026-12'), '2026-12');
  assert.equal(validMonth('2026-13'), null); assert.equal(validMonth('1999-01'), null); assert.equal(validMonth(5), null);
  assert.deepEqual(monthRange('2026-02'), { first: '2026-02-01', last: '2026-02-28' });
  assert.equal(shiftMonth('2026-12', 1), '2027-01'); assert.equal(shiftMonth('2026-01', -1), '2025-12');
});

void test('cuadrícula de lunes a domingo', () => {
  const g = monthGrid('2026-12'); // el 1 de diciembre de 2026 es martes
  assert.equal(g[0][0], null); assert.equal(g[0][1], '2026-12-01');
  assert.ok(g.every(w => w.length === 7));
  assert.equal(g.flat().filter(Boolean).length, 31);
});

void test('calendario del mes actual: vencimiento real con su orden, proyecciones y vencidos aparte', () => {
  const c = buildCalendar({
    month: '2026-12', today: '2026-12-07',
    plans: [plan({}), plan({ id: 'p2', asset_id: 'a2', asset_code: 'EQ-2', next_due_at: '2026-11-20', interval_days: 30, kind: 'calibration' })],
    planStates: { p1: 'due_soon', p2: 'overdue' },
    openOrders: [{ id: 'o1', code: 'OT-1', status: 'assigned', preventive_plan_id: 'p1', assigned_user_id: 'u1', assigned_name: 'Carlos' }],
    done: [{ id: 'o9', code: 'OT-9', task: 'Hallazgo', type: 'incident', kind: null, performed_at: '2026-12-03T12:00:00-05:00', validation_status: 'validated', asset_id: 'a1', asset_code: 'EQ-1', asset_name: 'Equipo', location: 'Sala', assigned_user_id: 'u1', technician_name: 'Carlos' }],
  });
  const p1 = c.entries.filter(e => e.planId === 'p1');
  assert.deepEqual(p1.map(e => [e.day, e.state]), [['2026-12-10', 'due_soon'], ['2026-12-17', 'projected'], ['2026-12-24', 'projected'], ['2026-12-31', 'projected']]);
  assert.equal(p1[0].orderCode, 'OT-1'); assert.equal(p1[0].assignedName, 'Carlos'); assert.equal(p1[1].orderId, null, 'una proyección no tiene orden');
  assert.equal(c.overdue.length, 1); assert.equal(c.overdue[0].kind, 'calibration');
  assert.equal(c.entries.find(e => e.planId === 'p2'), undefined, 'la siguiente de un plan vencido se proyecta desde hoy: 6 de enero');
  const done = c.entries.find(e => e.state === 'done'); assert.equal(done?.day, '2026-12-03'); assert.equal(done?.kind, 'incident');
});

void test('un mes pasado solo muestra lo hecho; uno futuro, lo que vence en él', () => {
  const past = buildCalendar({ month: '2026-11', today: '2026-12-07', plans: [plan({})], planStates: {}, openOrders: [], done: [] });
  assert.equal(past.entries.length, 0); assert.equal(past.overdue.length, 0);
  const next = buildCalendar({ month: '2027-01', today: '2026-12-07', plans: [plan({})], planStates: { p1: 'current' }, openOrders: [], done: [] });
  assert.ok(next.entries.every(e => e.day >= '2027-01-01' && e.day <= '2027-01-31' && e.state === 'projected'));
  assert.equal(next.entries.length, 4); assert.equal(next.overdue.length, 0); // 7, 14, 21 y 28 de enero
});

void test('etiqueta: cuándo dice NO USAR', () => {
  assert.equal(labelStatus({ availability: 'available', status: 'active', calibration: 'current' }).stop, false);
  assert.equal(labelStatus({ availability: 'available', status: 'active', calibration: 'due_soon' }).stop, false);
  assert.match(labelStatus({ availability: 'out_of_service', status: 'active', calibration: null }).text, /fuera de servicio/);
  assert.match(labelStatus({ availability: 'available', status: 'active', calibration: 'non_conforming' }).text, /no conforme/);
  assert.match(labelStatus({ availability: 'available', status: 'active', calibration: 'overdue' }).text, /vencida/);
  assert.match(labelStatus({ availability: 'available', status: 'inactive', calibration: null }).text, /desactivado/);
});
