import assert from 'node:assert/strict';
import test from 'node:test';
import { getExperimentScenario } from '../lib/experiment-scenarios';
import { getNextServiceAt } from '../lib/machines';

for (const expected of [
  { id: 'A' as const, machine: 'COMP-01', hours: 2547, last: 2000, interval: 500, overdue: 47 },
  { id: 'B' as const, machine: 'COMP-02', hours: 1840, last: 1500, interval: 300, overdue: 40 },
]) {
  void test(`prueba ${expected.id}: restaura un escenario limpio y reproducible`, () => {
    const scenario = getExperimentScenario(expected.id);
    const priority = scenario.data.machines.find((machine) => machine.id === expected.machine);
    assert.ok(priority);
    assert.equal(scenario.data.machines.length, 12);
    assert.equal(scenario.data.machines.filter((machine) => machine.status === 'Vencida').length, 1);
    assert.deepEqual([scenario.data.cases, scenario.data.readings, scenario.data.maintenance, scenario.data.documents], [[], [], [], []]);
    assert.equal(priority.hours, expected.hours);
    assert.equal(priority.lastServiceHours, expected.last);
    assert.equal(priority.maintenanceInterval, expected.interval);
    assert.equal(priority.hours - getNextServiceAt(priority), expected.overdue);
    assert.equal(priority.status, 'Vencida');
  });
}

void test('cada preparación entrega una copia independiente', () => {
  const first = getExperimentScenario('A');
  first.data.machines[0].hours = 1;
  assert.equal(getExperimentScenario('A').data.machines[0].hours, 860);
});
