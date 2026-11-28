import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { changedFields, checklistProblems, normalizeResults, parseChecklist, sanitizeChecklist, ChecklistError } from '../lib/plan-versioning';

let n = 0;
const id = () => `gen${++n}`;

void describe('sanitizeChecklist', () => {
  void test('ignora filas vacías, conserva ids válidos y genera los que faltan', () => {
    const steps = sanitizeChecklist([{ id: 'a1', text: ' Revisar filtro ', kind: 'check' }, { text: '   ' }, { text: 'Medir presión', kind: 'number', unit: 'bar' }], id);
    assert.deepEqual(steps.map(s => s.text), ['Revisar filtro', 'Medir presión']);
    assert.equal(steps[0].id, 'a1');
    assert.ok(steps[1].id.startsWith('gen'));
    assert.equal(steps[1].unit, 'bar');
  });
  void test('un id repetido o raro se reemplaza y el tipo desconocido pasa a casilla', () => {
    const steps = sanitizeChecklist([{ id: 'x', text: 'A' }, { id: 'x', text: 'B', kind: 'raro' }, { id: '../mal', text: 'C' }], id);
    assert.equal(new Set(steps.map(s => s.id)).size, 3);
    assert.equal(steps[1].kind, 'check');
  });
  void test('la unidad solo aplica a pasos numéricos y obligatorio es lo normal', () => {
    const [s] = sanitizeChecklist([{ text: 'Nota', kind: 'text', unit: 'kg' }], id);
    assert.equal(s.unit, '');
    assert.equal(s.required, true);
    assert.equal(sanitizeChecklist([{ text: 'Opcional', required: false }], id)[0].required, false);
  });
  void test('rechaza más de 40 pasos y entradas que no son listas', () => {
    assert.throws(() => sanitizeChecklist(Array.from({ length: 41 }, (_, i) => ({ text: `p${i}` })), id), ChecklistError);
    assert.throws(() => sanitizeChecklist('hola', id), ChecklistError);
    assert.deepEqual(sanitizeChecklist(undefined), []);
  });
});

void test('parseChecklist: texto dañado o vacío da lista vacía', () => {
  assert.deepEqual(parseChecklist('{no json'), []);
  assert.deepEqual(parseChecklist(''), []);
  assert.deepEqual(parseChecklist(undefined), []);
});

void describe('resultados y problemas', () => {
  const steps = sanitizeChecklist([
    { id: 's1', text: 'Limpiar óptica', kind: 'check' },
    { id: 's2', text: 'Presión', kind: 'number', unit: 'bar' },
    { id: 's3', text: 'Observación', kind: 'text', required: false },
  ], id);
  void test('todo respondido: sin problemas', () => {
    const r = normalizeResults(steps, [{ stepId: 's1', result: 'pass' }, { stepId: 's2', value: '5,2' }]);
    assert.deepEqual(checklistProblems(steps, r), []);
  });
  void test('falta responder pasos obligatorios, no los opcionales', () => {
    const p = checklistProblems(steps, normalizeResults(steps, []));
    assert.equal(p.length, 2);
    assert.ok(p[0].includes('Paso 1'));
  });
  void test('"no aplica" cuenta como respondido', () => {
    const r = normalizeResults(steps, [{ stepId: 's1', result: 'na' }, { stepId: 's2', result: 'na' }]);
    assert.deepEqual(checklistProblems(steps, r), []);
  });
  void test('número inválido y "no cumple" sin nota son problemas', () => {
    const r = normalizeResults(steps, [{ stepId: 's1', result: 'fail' }, { stepId: 's2', value: 'abc' }]);
    const p = checklistProblems(steps, r);
    assert.ok(p.some(x => x.includes('nota')));
    assert.ok(p.some(x => x.includes('no es un número')));
    assert.deepEqual(checklistProblems(steps, normalizeResults(steps, [{ stepId: 's1', result: 'fail', note: 'Rota' }, { stepId: 's2', value: 4 }])), []);
  });
  void test('descarta respuestas de pasos que no existen', () => {
    assert.deepEqual(normalizeResults(steps, [{ stepId: 'zzz', result: 'pass' }]).map(r => r.stepId), ['s1', 's2', 's3']);
  });
});

void describe('changedFields', () => {
  const base = { title: 'T', procedure: 'P', checklist: [], triggerType: 'calendar', intervalUsage: null, intervalDays: 30, scheduleBasis: 'completion', source: 'Manual' };
  void test('sin cambios reales devuelve lista vacía', () => assert.deepEqual(changedFields(base, { ...base }), []));
  void test('nombra lo que cambió', () => {
    assert.deepEqual(changedFields(base, { ...base, intervalDays: 60, procedure: 'Q' }), ['procedimiento', 'intervalo de días']);
  });
});
