import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bogotaMs, criticalityClass, orderPriority, readFailure, readScores, reliability, ReliabilityError } from '../lib/reliability';

void test('criticidad: seguridad 3 siempre es A; si no, por la suma', () => {
  assert.equal(criticalityClass({ quality: 1, safety: 3, operation: 1 }), 'A');
  assert.equal(criticalityClass({ quality: 3, safety: 2, operation: 2 }), 'A'); // 7
  assert.equal(criticalityClass({ quality: 2, safety: 2, operation: 2 }), 'B'); // 6
  assert.equal(criticalityClass({ quality: 2, safety: 1, operation: 2 }), 'B'); // 5
  assert.equal(criticalityClass({ quality: 2, safety: 1, operation: 1 }), 'C'); // 4
  assert.equal(criticalityClass({ quality: 1, safety: 1, operation: 1 }), 'C');
});

void test('calificaciones: los tres criterios de 1 a 3 son obligatorios', () => {
  assert.deepEqual(readScores({ quality: '2', safety: 1, operation: 3 }), { quality: 2, safety: 1, operation: 3 });
  assert.throws(() => readScores({ quality: 2, safety: 4, operation: 1 }), /Seguridad/);
  assert.throws(() => readScores({ quality: 2, operation: 1 }), ReliabilityError);
});

void test('un equipo crítico no arranca en prioridad normal', () => {
  assert.equal(orderPriority('medium', 'A'), 'high');
  assert.equal(orderPriority(undefined, 'A'), 'high');
  assert.equal(orderPriority('critical', 'A'), 'critical');
  assert.equal(orderPriority('medium', 'B'), 'medium');
  assert.equal(orderPriority('loquesea', null), 'medium');
});

const NOW = Date.parse('2026-12-03T12:00:00-05:00');
void test('falla: modo y causa de la lista; «otro» exige descripción', () => {
  assert.throws(() => readFailure({ failMode: 'x', failCause: 'misuse' }, NOW), /modo/);
  assert.throws(() => readFailure({ failMode: 'leak', failCause: 'x' }, NOW), /causa/);
  assert.throws(() => readFailure({ failMode: 'other', failCause: 'misuse' }, NOW), /Describe/);
  const f = readFailure({ failMode: 'leak', failCause: 'component', failDescription: ' Empaque roto ' }, NOW);
  assert.equal(f.description, 'Empaque roto'); assert.equal(f.downtimeHours, null);
});

void test('falla: tiempo parado en hora de Bogotá, sin fechas imposibles', () => {
  const f = readFailure({ failMode: 'no_start', failCause: 'component', failStart: '2026-12-01T08:00', failEnd: '2026-12-02T14:30' }, NOW);
  assert.equal(f.downtimeHours, 30.5);
  assert.equal(readFailure({ failMode: 'no_start', failCause: 'component', failStart: '2026-12-03T08:00' }, NOW).downtimeHours, null, 'aún parado: sin fin, sin horas');
  assert.throws(() => readFailure({ failMode: 'no_start', failCause: 'component', failStart: '2026-12-02T08:00', failEnd: '2026-12-01T08:00' }, NOW), /antes/);
  assert.throws(() => readFailure({ failMode: 'no_start', failCause: 'component', failStart: '2026-12-05T08:00' }, NOW), /futuro/);
  assert.throws(() => readFailure({ failMode: 'no_start', failCause: 'component', failEnd: '2026-12-02T08:00' }, NOW), /detuvo/);
  assert.equal(bogotaMs('2026-12-03T07:00'), Date.parse('2026-12-03T12:00:00Z'));
});

void test('falla: si afectó ensayos hay que decir cuáles', () => {
  assert.throws(() => readFailure({ failMode: 'drift', failCause: 'unknown', failAffected: 'yes' }, NOW), /ensayos/);
  assert.equal(readFailure({ failMode: 'drift', failCause: 'unknown', failAffected: 'yes', failAffectedDetail: 'Humedad 12/11' }, NOW).affectedTests, true);
});

void test('confiabilidad: MTBF, MTTR, disponibilidad y rankings', () => {
  const r = reliability([
    { asset_id: 'a', asset_code: 'A-1', failure_mode: 'leak', downtime_hours: 10 },
    { asset_id: 'a', asset_code: 'A-1', failure_mode: 'leak', downtime_hours: null },
    { asset_id: 'b', asset_code: 'B-1', failure_mode: 'noise', downtime_hours: 20 },
  ], 30, 10);
  assert.equal(r.failures, 3); assert.equal(r.mtbfDays, 100);           // 10 × 30 ÷ 3
  assert.equal(r.mttrHours, 15);                                         // 30 h ÷ 2 con parada registrada
  assert.equal(r.availability, 99.58);                                   // 1 − 30 ÷ 7200
  assert.equal(r.byMode[0].mode, 'leak'); assert.equal(r.byMode[0].failures, 2);
  assert.equal(r.byAsset[0].code, 'A-1'); assert.equal(r.byAsset[0].mtbfDays, 15);
});

void test('confiabilidad sin fallas: «—» en lugar de cero', () => {
  const r = reliability([], 30, 5);
  assert.equal(r.mtbfDays, null); assert.equal(r.mttrHours, null); assert.equal(r.availability, 100);
  assert.equal(reliability([], 30, 0).availability, null);
});
