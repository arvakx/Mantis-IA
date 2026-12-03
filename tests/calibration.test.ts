import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calibrationStatus, decideResult, isCalibrationCurrent, parseDecimal, pointConforms, sanitizePoints, CalibrationError, type CalibrationStatus } from '../lib/calibration';

const point = (error: number | string, uncertainty: number | string, tolerance: number | string) => ({ label: 'p', unit: 'g', nominal: '100', error, uncertainty, tolerance });

void test('números con coma o punto', () => {
  assert.equal(parseDecimal('0,02'), 0.02);
  assert.equal(parseDecimal(' -1.5 '), -1.5);
  assert.equal(parseDecimal(''), null);
  assert.ok(Number.isNaN(parseDecimal('abc')));
  assert.ok(Number.isNaN(parseDecimal('1,2,3')));
});

void test('regla |error| + U ≤ tolerancia: dentro, en el límite y fuera', () => {
  assert.equal(pointConforms({ error: 0.01, uncertainty: 0.02, tolerance: 0.05 }), true);
  assert.equal(pointConforms({ error: -0.03, uncertainty: 0.02, tolerance: 0.05 }), true); // justo en el límite
  assert.equal(pointConforms({ error: 0.1, uncertainty: 0.2, tolerance: 0.3 }), true);     // sin fallo por coma flotante
  assert.equal(pointConforms({ error: -0.04, uncertainty: 0.02, tolerance: 0.05 }), false);
});

void test('el error solo cabe, pero con la incertidumbre ya no: no conforme', () => {
  assert.equal(pointConforms({ error: 0.04, uncertainty: 0.02, tolerance: 0.05 }), false);
});

void test('un punto fuera hace no conforme todo el resultado; con puntos no se puede forzar a mano', () => {
  const ok = sanitizePoints([point('0,01', '0,01', '0,05'), point('0,02', '0,01', '0,05')]);
  assert.equal(decideResult(ok, 'non_conforming'), 'conforming');
  const bad = sanitizePoints([point(0.01, 0.01, 0.05), point(0.05, 0.01, 0.05)]);
  assert.equal(decideResult(bad, 'conforming'), 'non_conforming');
});

void test('sin puntos el resultado se indica a mano y es obligatorio', () => {
  assert.equal(decideResult([], 'conforming'), 'conforming');
  assert.throws(() => decideResult([], ''), CalibrationError);
});

void test('validación de puntos: rechaza datos incompletos o imposibles; vacío no es error', () => {
  assert.throws(() => sanitizePoints([point('', 0.01, 0.05)]), /error/);
  assert.throws(() => sanitizePoints([point(0.01, -1, 0.05)]), /incertidumbre/);
  assert.throws(() => sanitizePoints([point(0.01, 0.01, 0)]), /tolerancia/);
  assert.throws(() => sanitizePoints('x'), CalibrationError);
  assert.throws(() => sanitizePoints(Array.from({ length: 41 }, () => point(0, 0, 1))), /40/);
  assert.deepEqual(sanitizePoints(undefined), []);
  assert.deepEqual(sanitizePoints([]), []);
});

void test('estado metrológico del equipo', () => {
  assert.equal(calibrationStatus({ requires: false, planStates: [], lastResult: null }), 'none');
  assert.equal(calibrationStatus({ requires: true, planStates: [], lastResult: null }), 'no_plan');
  assert.equal(calibrationStatus({ requires: true, planStates: ['current', 'due_soon'], lastResult: 'conforming' }), 'due_soon');
  assert.equal(calibrationStatus({ requires: true, planStates: ['current', 'overdue'], lastResult: null }), 'overdue');
  assert.equal(calibrationStatus({ requires: true, planStates: ['current', 'unknown'], lastResult: null }), 'unknown');
  // Un resultado no conforme pesa más que un plan vigente.
  assert.equal(calibrationStatus({ requires: true, planStates: ['current'], lastResult: 'non_conforming' }), 'non_conforming');
});

void test('qué cuenta como calibración al día', () => {
  assert.equal(isCalibrationCurrent('current'), true);
  assert.equal(isCalibrationCurrent('due_soon'), true);
  for (const s of ['overdue', 'unknown', 'no_plan', 'non_conforming'] as CalibrationStatus[]) assert.equal(isCalibrationCurrent(s), false);
});
