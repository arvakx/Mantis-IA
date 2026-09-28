import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateMachineStatus, calculatePreventiveIndex, getNextServiceAt, getServiceProgress, initialMachines } from '../lib/machines';
import { initialDocuments, migrateStoredDocument } from '../lib/documents';

void test('escenario inicial: compresor vencido por 47 horas', () => {
  const machine = initialMachines[0];
  assert.equal(machine.hours, 2547);
  assert.equal(getNextServiceAt(machine), 2500);
  assert.equal(machine.hours - getNextServiceAt(machine), 47);
  assert.equal(calculateMachineStatus(machine.hours, machine.lastServiceHours, machine.maintenanceInterval), 'Vencida');
});

void test('servicio histórico a 2500 conserva horómetro y programa a 3000', () => {
  const machine = { ...initialMachines[0], lastServiceHours: 2500 };
  assert.equal(machine.hours, 2547);
  assert.equal(getNextServiceAt(machine), 3000);
  assert.equal(getNextServiceAt(machine) - machine.hours, 453);
  assert.equal(calculateMachineStatus(machine.hours, machine.lastServiceHours, machine.maintenanceInterval), 'Operativa');
});

void test('servicio ejecutado a 2547 programa a 3047', () => {
  assert.equal(getNextServiceAt({ lastServiceHours: 2547, maintenanceInterval: 500 }), 3047);
});

void test('límite exacto de atención: 15% del intervalo', () => {
  assert.equal(calculateMachineStatus(2424, 2000, 500), 'Operativa');
  assert.equal(calculateMachineStatus(2425, 2000, 500), 'Atención próxima');
  assert.equal(calculateMachineStatus(2499, 2000, 500), 'Atención próxima');
  assert.equal(calculateMachineStatus(2500, 2000, 500), 'Vencida');
});

void test('umbral se adapta a intervalos distintos de 500', () => {
  assert.equal(calculateMachineStatus(1849, 1000, 1000), 'Operativa');
  assert.equal(calculateMachineStatus(1850, 1000, 1000), 'Atención próxima');
});

void test('progreso preventivo acotado entre 0 y 100', () => {
  assert.equal(getServiceProgress({ hours: 1900, lastServiceHours: 2000, maintenanceInterval: 500 }), 0);
  assert.equal(getServiceProgress({ hours: 2250, lastServiceHours: 2000, maintenanceInterval: 500 }), 50);
  assert.equal(getServiceProgress(initialMachines[0]), 100);
});

void test('índice preventivo representa el porcentaje real de intervalo disponible', () => {
  assert.equal(calculatePreventiveIndex({ hours: 2000, lastServiceHours: 2000, maintenanceInterval: 500 }), 100);
  assert.equal(calculatePreventiveIndex({ hours: 2250, lastServiceHours: 2000, maintenanceInterval: 500 }), 50);
  assert.equal(calculatePreventiveIndex({ hours: 2500, lastServiceHours: 2000, maintenanceInterval: 500 }), 0);
  assert.equal(calculatePreventiveIndex({ hours: 2547, lastServiceHours: 2000, maintenanceInterval: 500 }), 0);
});

void test('estados de fábrica coinciden con cálculo preventivo', () => {
  for (const machine of initialMachines) {
    assert.equal(machine.status, calculateMachineStatus(machine.hours, machine.lastServiceHours, machine.maintenanceInterval));
    assert.equal(machine.dataStatus, 'Demostrativo');
  }
});

void test('documentos de fábrica no afirman validación humana', () => {
  assert.ok(initialDocuments.every(document => document.status === 'Pendiente de validación'));
});

void test('migración corrige demo antiguo sin modificar el objeto original', () => {
  const legacy = { ...initialDocuments[2], status: 'Vigente' as const };
  assert.equal(migrateStoredDocument(legacy).status, 'Pendiente de validación');
  assert.equal(legacy.status, 'Vigente');
});

void test('migración conserva documentos con responsable de revisión', () => {
  const reviewed = { ...initialDocuments[2], status: 'Vigente' as const, validatedBy: 'Revisor QA' };
  assert.equal(migrateStoredDocument(reviewed), reviewed);
});

void test('migración conserva historial de revisión existente', () => {
  const reviewed = { ...initialDocuments[2], status: 'Vigente' as const, validationHistory: [{ action: 'Validado' as const, responsible: 'QA', at: '2026-09-19T12:00:00Z' }] };
  assert.equal(migrateStoredDocument(reviewed), reviewed);
});

void test('migración es idempotente y no afecta otros documentos', () => {
  for (const document of initialDocuments) {
    assert.deepEqual(migrateStoredDocument(migrateStoredDocument(document)), document);
  }
  const other = { ...initialDocuments[0], status: 'Vigente' as const };
  assert.equal(migrateStoredDocument(other), other);
});
