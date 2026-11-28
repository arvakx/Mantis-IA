import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatePreventiveSchedule, calculatePreventiveState } from '../lib/preventive-maintenance';

void test('programa un plan por horas desde el último mantenimiento', () => {
  const plan = {
    trigger: 'usage' as const,
    intervalUsage: 500,
    lastCompletedUsage: 2000,
    leadUsage: 75,
  };

  assert.deepEqual(calculatePreventiveSchedule(plan), { nextDueUsage: 2500, nextDueAt: null });
  assert.equal(calculatePreventiveState(plan, { usage: 2424, today: '2026-10-10' }), 'current');
  assert.equal(calculatePreventiveState(plan, { usage: 2425, today: '2026-10-10' }), 'due_soon');
  assert.equal(calculatePreventiveState(plan, { usage: 2547, today: '2026-10-10' }), 'overdue');
});

void test('programa un plan calendario con aviso previo', () => {
  const plan = {
    trigger: 'calendar' as const,
    intervalDays: 90,
    lastCompletedAt: '2026-07-15',
    leadDays: 10,
  };

  assert.deepEqual(calculatePreventiveSchedule(plan), { nextDueUsage: null, nextDueAt: '2026-10-13' });
  assert.equal(calculatePreventiveState(plan, { today: '2026-10-02' }), 'current');
  assert.equal(calculatePreventiveState(plan, { today: '2026-10-03' }), 'due_soon');
  assert.equal(calculatePreventiveState(plan, { today: '2026-10-13' }), 'overdue');
});

void test('en lo que ocurra primero prevalece la condición más urgente', () => {
  const plan = {
    trigger: 'whichever_first' as const,
    intervalUsage: 500,
    intervalDays: 90,
    lastCompletedUsage: 2000,
    lastCompletedAt: '2026-07-15',
    leadUsage: 75,
    leadDays: 10,
  };

  assert.equal(calculatePreventiveState(plan, { usage: 2300, today: '2026-10-13' }), 'overdue');
  assert.equal(calculatePreventiveState(plan, { usage: 2450, today: '2026-10-01' }), 'due_soon');
});

void test('un plan incompleto no inventa un vencimiento', () => {
  assert.deepEqual(calculatePreventiveSchedule({ trigger: 'usage', intervalUsage: 500 }), {
    nextDueUsage: null,
    nextDueAt: null,
  });
  assert.equal(
    calculatePreventiveState({ trigger: 'usage', intervalUsage: 500 }, { usage: 100, today: '2026-10-10' }),
    null,
  );
});

void test('un vencimiento guardado manda sobre el cálculo, para que cambiar la frecuencia no lo mueva', () => {
  const base = { trigger: 'calendar' as const, intervalDays: 60, lastCompletedAt: '2026-01-01' };
  assert.equal(calculatePreventiveSchedule(base).nextDueAt, '2026-03-02');
  assert.equal(calculatePreventiveSchedule({ ...base, dueAt: '2026-01-31' }).nextDueAt, '2026-01-31');
  assert.equal(calculatePreventiveSchedule({ ...base, trigger: 'usage', intervalUsage: 100, lastCompletedUsage: 10, dueAt: '2026-01-31' }).nextDueAt, null);
});
