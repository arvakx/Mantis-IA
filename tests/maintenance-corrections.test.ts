import { test } from 'node:test';
import assert from 'node:assert/strict';
import { correctMaintenanceRecord, type MaintenanceRecord } from '../lib/maintenance-records';
import { initialMachines } from '../lib/machines';
import { parseBackup, serializeBackup } from '../lib/backup';

const original: MaintenanceRecord = { id: 'service-test', machineId: initialMachines[0].id, maintenanceType: 'Preventivo', performedAt: '2026-09-17T12:00:00Z', serviceHours: 2547, technician: 'Técnico', completedTask: 'Cambio de aceite', workSummary: 'Aceite sustituido', partsUsed: 'Aceite', observations: '', source: 'OT-01', resetsPreventivePlan: true, dataStatus: 'Demostrativo' };
const reason = { responsible: 'Revisor', reason: 'Transcripción incorrecta del horómetro' };
void test('corregir preserva originales y acumula versiones sin mutación', () => {
  const corrected = correctMaintenanceRecord(original, { ...original, serviceHours: 2500 }, reason);
  assert.equal(original.correctionHistory, undefined);
  assert.equal(corrected.correctionHistory?.[0].before.serviceHours, 2547);
  assert.equal(corrected.correctionHistory?.[0].after.serviceHours, 2500);
  const again = correctMaintenanceRecord(corrected, { ...corrected, observations: 'Aclaración' }, reason);
  assert.equal(again.correctionHistory?.length, 2);
  assert.equal(corrected.correctionHistory?.length, 1);
});
void test('rechaza correcciones sin autor, motivo, de otro activo o que anulan el ciclo', () => {
  assert.throws(() => correctMaintenanceRecord(original, original, { ...reason, reason: ' ' }));
  assert.throws(() => correctMaintenanceRecord(original, original, { ...reason, responsible: '' }));
  assert.throws(() => correctMaintenanceRecord(original, { ...original, machineId: 'other' }, reason));
  assert.throws(() => correctMaintenanceRecord(original, { ...original, resetsPreventivePlan: false }, reason));
});
void test('respaldo conserva versiones y admite registros antiguos sin historial', () => {
  for (const record of [original, correctMaintenanceRecord(original, { ...original, serviceHours: 2500 }, reason)]) {
    const data = { machines: initialMachines, maintenance: [record], cases: [], readings: [], documents: [] };
    assert.deepEqual(parseBackup(serializeBackup(data)).maintenance, [record]);
  }
});
void test('respaldo rechaza historial incompleto', () => {
  const record = correctMaintenanceRecord(original, original, reason);
  record.correctionHistory![0].responsible = '';
  assert.throws(() => serializeBackup({ machines: initialMachines, maintenance: [record], cases: [], readings: [], documents: [] }));
});
