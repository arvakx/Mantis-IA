import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCaseQuality, findCoherenceWarnings, hasDetail, type CaseQualityInput } from '../lib/case-quality';
import { initialMachines } from '../lib/machines';

const solidCase: CaseQualityInput = {
  functionalFailure: 'No logra suministrar la presión mínima de 6 bar',
  failureMode: 'Filtro de admisión obstruido',
  failureCause: 'Acumulación de partículas por polvo del taller',
  failureEffect: 'El manómetro baja y las herramientas neumáticas pierden fuerza',
  consequences: ['Operacional'],
  consequenceReason: 'Las herramientas neumáticas se detienen y la práctica se interrumpe',
  proposedTask: 'Limpiar o reemplazar el filtro de admisión según diferencia de presión',
  taskStrategy: 'Por condición',
  intervalTrigger: 'Cada 250 h o ΔP superior a 0,4 bar',
  source: 'Manual del fabricante sección 7',
};

const validatedMachine = { ...initialMachines[0], dataStatus: 'Validado' as const, performanceStandard: 'Mantener 6 bar en la línea principal' };

void test('texto sin sentido no cumple el mínimo de detalle', () => {
  assert.equal(hasDetail('asdf'), false);
  assert.equal(hasDetail('asdf asdf asdf asdf'), false);
  assert.equal(hasDetail('xxxx qqqq zzzz wwww'), false);
  assert.equal(hasDetail('No logra suministrar la presión mínima'), true);
});

void test('un caso relleno con «asdf» no supera ningún criterio del formulario', () => {
  const junk = Object.fromEntries(Object.entries(solidCase).map(([key, value]) => [key, typeof value === 'string' ? 'asdf' : value])) as CaseQualityInput;
  const checks = evaluateCaseQuality({ ...junk, consequences: ['Seguridad'], taskStrategy: 'Por condición' }, validatedMachine);
  const formChecks = checks.slice(2);
  assert.equal(formChecks.filter((check) => check.complete).length, 0);
});

void test('un caso completo con activo validado alcanza 9 de 9', () => {
  const checks = evaluateCaseQuality(solidCase, validatedMachine);
  assert.deepEqual(checks.filter((check) => !check.complete).map((check) => check.label), []);
});

void test('con datos demostrativos el caso queda en 7 de 9', () => {
  const checks = evaluateCaseQuality(solidCase, initialMachines[0]);
  assert.equal(checks.filter((check) => check.complete).length, 7);
});

void test('modo de falla igual a la causa no se acepta', () => {
  const checks = evaluateCaseQuality({ ...solidCase, failureCause: solidCase.failureMode }, validatedMachine);
  assert.equal(checks.find((check) => check.label === 'Modo y causa de falla')?.complete, false);
});

void test('el intervalo necesita un número salvo en operar hasta fallar o rediseño', () => {
  const noNumber = evaluateCaseQuality({ ...solidCase, intervalTrigger: 'cuando se pueda' }, validatedMachine);
  assert.equal(noNumber.find((check) => check.label === 'Intervalo o disparador definido')?.complete, false);
  const runToFailure = evaluateCaseQuality({ ...solidCase, taskStrategy: 'Operar hasta fallar', intervalTrigger: 'Costo de falla bajo y repuesto disponible' }, validatedMachine);
  assert.equal(runToFailure.find((check) => check.label === 'Intervalo o disparador definido')?.complete, true);
});

void test('el caso coherente no genera advertencias', () => {
  assert.deepEqual(findCoherenceWarnings(solidCase), []);
});

void test('seguridad con operar hasta fallar genera advertencia', () => {
  const ids = findCoherenceWarnings({ ...solidCase, consequences: ['Seguridad'], taskStrategy: 'Operar hasta fallar' }).map((warning) => warning.id);
  assert.ok(ids.includes('safety-run-to-failure'));
});

void test('tarea por condición sin límite medible genera advertencia', () => {
  const ids = findCoherenceWarnings({ ...solidCase, intervalTrigger: 'Cada 250 h' }).map((warning) => warning.id);
  assert.ok(ids.includes('condition-without-limit'));
});

void test('tarea que no se relaciona con el modo de falla genera advertencia', () => {
  const ids = findCoherenceWarnings({ ...solidCase, proposedTask: 'Pintar la carcasa exterior del equipo' }).map((warning) => warning.id);
  assert.ok(ids.includes('task-mode-link'));
});
