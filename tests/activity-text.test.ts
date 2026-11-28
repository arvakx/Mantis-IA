import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeEvent } from '../lib/activity-text';

void test('las acciones conocidas se leen como frases, sin JSON', () => {
  assert.equal(describeEvent('order.start', '{"from":"assigned","to":"in_progress"}'), 'Trabajo iniciado o retomado.');
  assert.equal(describeEvent('order.block', JSON.stringify({ reason: 'Falta repuesto' })), 'Orden bloqueada: Falta repuesto.');
  assert.equal(describeEvent('order.block', '{}'), 'Orden bloqueada.');
  assert.equal(describeEvent('order.return', JSON.stringify({ reason: 'Completar resultado' })), 'Devuelta para corrección: Completar resultado.');
  assert.equal(describeEvent('evidence.added', JSON.stringify({ name: 'foto.png', checksum: 'abc' })), 'Archivo adjuntado: foto.png.');
  assert.equal(describeEvent('meter.reading', JSON.stringify({ previous: 10, value: 12.5 })), 'Lectura registrada: 12.5 (anterior: 10).');
});

void test('disponibilidad y planes usan nombres en español', () => {
  assert.equal(
    describeEvent('asset.availability', JSON.stringify({ from: 'pending_review', to: 'available', note: 'Verificado' })),
    'Disponibilidad cambiada de «Pendiente de revisión» a «Disponible». Motivo: Verificado',
  );
  assert.equal(
    describeEvent('plan.updated', JSON.stringify({ title: 'Limpieza', version: 2, fields: ['procedimiento', 'intervalo de días'], note: 'Rev. B' })),
    'Plan «Limpieza» pasó a la versión 2. Cambió: procedimiento, intervalo de días. Nota: Rev. B',
  );
  assert.equal(describeEvent('order.created', JSON.stringify({ code: 'OT-1', planVersion: 3 })), 'Orden OT-1 creada con la versión 3 del plan.');
});

void test('datos dañados o acciones desconocidas no rompen nada', () => {
  assert.equal(describeEvent('order.assign', '{no json'), 'Orden asignada.');
  assert.equal(describeEvent('algo.nuevo', '{"x":1}'), 'algo.nuevo');
  assert.equal(describeEvent('order.cancel', null), 'Orden cancelada.');
});

void test('eventos de equipos y de validación con excepción', () => {
  assert.equal(describeEvent('asset.updated', JSON.stringify({ fields: ['nombre', 'ubicación'] })), 'Equipo editado. Cambió: nombre, ubicación.');
  assert.equal(describeEvent('asset.deactivated', JSON.stringify({ reason: 'Baja' })), 'Equipo desactivado: Baja.');
  assert.equal(describeEvent('asset.reactivated', '{}'), 'Equipo reactivado.');
  assert.equal(describeEvent('order.validate', '{}'), 'Ejecución validada por el responsable.');
  assert.match(describeEvent('order.validate', JSON.stringify({ selfValidation: 'Lab de una persona' })), /excepción del Propietario\). Motivo: Lab de una persona/);
});
