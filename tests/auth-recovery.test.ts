import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canIssueReset, resetExpiry, resetUsable, RESET_TTL_MINUTES } from '../lib/auth/reset-rules';
import { resetMessage } from '../lib/notifications';

const now = new Date('2026-12-01T12:00:00Z');

void test('un código sirve una vez y solo hasta que vence', () => {
  const live = { usedAt: null, expiresAt: '2026-12-01T12:30:00Z' };
  assert.equal(resetUsable(live, now), true);
  assert.equal(resetUsable({ ...live, usedAt: '2026-12-01T11:59:00Z' }, now), false, 'ya usado');
  assert.equal(resetUsable({ ...live, expiresAt: '2026-12-01T12:00:00Z' }, now), false, 'vence justo ahora');
  assert.equal(resetUsable({ ...live, expiresAt: 'no es fecha' }, now), false);
  assert.equal(resetUsable(null, now), false);
  assert.equal(resetUsable(undefined, now), false);
});

void test('el código vence en 60 minutos', () => {
  assert.equal(RESET_TTL_MINUTES, 60);
  assert.equal(resetExpiry(now), '2026-12-01T13:00:00.000Z');
});

void test('quién puede entregar un código a quién', () => {
  assert.equal(canIssueReset('owner', 'manager', false), true);
  assert.equal(canIssueReset('owner', 'technician', false), true);
  assert.equal(canIssueReset('owner', 'owner', false), false, 'ni a otro propietario');
  assert.equal(canIssueReset('manager', 'technician', false), true);
  assert.equal(canIssueReset('manager', 'viewer', false), true);
  assert.equal(canIssueReset('manager', 'manager', false), false);
  assert.equal(canIssueReset('manager', 'owner', false), false);
  assert.equal(canIssueReset('technician', 'viewer', false), false);
  assert.equal(canIssueReset('viewer', 'technician', false), false);
  assert.equal(canIssueReset('owner', 'technician', true), false, 'nadie lo hace para sí mismo');
});

void test('el correo de recuperación lleva el enlace y no promete nada si no fuiste tú', () => {
  const m = resetMessage({ name: 'Ana', link: 'https://mantis.example/restablecer?token=abc' });
  assert.match(m.subject, /contraseña nueva/);
  assert.ok(m.body.includes('https://mantis.example/restablecer?token=abc'));
  assert.match(m.body, /1 hora/);
  assert.match(m.body, /ignora este correo/);
});
