import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canTransitionWorkOrder,
  isOpenWorkOrder,
  workOrderStatusLabel,
} from '../lib/work-order-lifecycle';

void test('una orden preventiva sigue el ciclo controlado', () => {
  assert.equal(canTransitionWorkOrder('open', 'in_progress'), true);
  assert.equal(canTransitionWorkOrder('in_progress', 'completed'), true);
  assert.equal(canTransitionWorkOrder('completed', 'validated'), true);
});

void test('una orden no puede saltarse estados ni reabrirse después de validarse', () => {
  assert.equal(canTransitionWorkOrder('open', 'completed'), false);
  assert.equal(canTransitionWorkOrder('in_progress', 'validated'), false);
  assert.equal(canTransitionWorkOrder('validated', 'in_progress'), false);
});

void test('los estados se muestran en lenguaje operativo claro', () => {
  assert.equal(workOrderStatusLabel('open'), 'Pendiente');
  assert.equal(workOrderStatusLabel('in_progress'), 'En ejecución');
  assert.equal(workOrderStatusLabel('completed'), 'Por validar');
  assert.equal(workOrderStatusLabel('validated'), 'Validada');
});

void test('una orden deja de bloquear nuevas órdenes cuando ya fue validada o cancelada', () => {
  assert.equal(isOpenWorkOrder('open'), true);
  assert.equal(isOpenWorkOrder('in_progress'), true);
  assert.equal(isOpenWorkOrder('completed'), true);
  assert.equal(isOpenWorkOrder('validated'), false);
  assert.equal(isOpenWorkOrder('cancelled'), false);
});
