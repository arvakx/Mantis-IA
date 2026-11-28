import assert from 'node:assert/strict';
import { test } from 'node:test';
import { can } from '../lib/permissions';

void test('el técnico ejecuta trabajo pero no lo valida ni administra planes', () => {
  assert.equal(can('technician', 'work_orders.execute'), true);
  assert.equal(can('technician', 'readings.record'), true);
  assert.equal(can('technician', 'work_orders.validate'), false);
  assert.equal(can('technician', 'plans.manage'), false);
  assert.equal(can('technician', 'rcm.manage'), true);
  assert.equal(can('technician', 'rcm.approve'), false);
});

void test('el responsable del laboratorio puede planear, asignar y validar', () => {
  assert.equal(can('manager', 'plans.manage'), true);
  assert.equal(can('manager', 'rcm.approve'), true);
  assert.equal(can('manager', 'work_orders.assign'), true);
  assert.equal(can('manager', 'work_orders.validate'), true);
  assert.equal(can('manager', 'organization.manage'), false);
});

void test('el observador tiene acceso de solo lectura', () => {
  assert.equal(can('viewer', 'reports.view'), true);
  assert.equal(can('viewer', 'assets.edit'), false);
  assert.equal(can('viewer', 'readings.record'), false);
});
