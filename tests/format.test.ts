import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dec } from '../lib/format';

void test('coma decimal, sin separador de miles ni ceros sobrantes', () => {
  assert.equal(dec(30.5), '30,5');
  assert.equal(dec(99.58), '99,58');
  assert.equal(dec(-0.0002), '-0,0002');
  assert.equal(dec(1840), '1840');
  assert.equal(dec('0.0005'), '0,0005');
});

void test('vacío o no numérico se muestra como «—»', () => {
  assert.equal(dec(null), '—');
  assert.equal(dec(undefined), '—');
  assert.equal(dec(''), '—');
  assert.equal(dec('abc'), '—');
});
