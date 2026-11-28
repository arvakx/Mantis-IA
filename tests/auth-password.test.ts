import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashPassword, isValidEmail, normalizeEmail, validatePassword, verifyPassword } from '../lib/auth/password';

void test('la contraseña se almacena derivada con sal y puede verificarse', async () => {
  const password = 'MantisSeguro2026';
  const stored = await hashPassword(password);
  assert.notEqual(stored.hash, password);
  assert.ok(stored.salt.length >= 20);
  assert.equal(stored.iterations, 100_000);
  assert.equal(await verifyPassword(password, stored.hash, stored.salt, stored.iterations), true);
  assert.equal(await verifyPassword('ContraseñaIncorrecta1', stored.hash, stored.salt, stored.iterations), false);
});

void test('la política exige longitud, mayúsculas, minúsculas y número', () => {
  assert.equal(validatePassword('Corta1'), 'Usa al menos 12 caracteres.');
  assert.equal(validatePassword('SOLOMAYUSCULAS123'), 'Incluye mayúsculas y minúsculas.');
  assert.equal(validatePassword('SinNumerosLargos'), 'Incluye por lo menos un número.');
  assert.equal(validatePassword('MantisSeguro2026'), null);
});

void test('normaliza y valida el correo antes de crear la cuenta', () => {
  assert.equal(normalizeEmail('  GABO@USTA.EDU.CO '), 'gabo@usta.edu.co');
  assert.equal(isValidEmail('gabo@usta.edu.co'), true);
  assert.equal(isValidEmail('correo-invalido'), false);
});
