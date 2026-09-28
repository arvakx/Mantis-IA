import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialMachines } from '../lib/machines';
import { initialDocuments } from '../lib/documents';
import { parseBackup, serializeBackup, restoreSnapshot, saveSnapshot, STORAGE_KEY, RECOVERY_KEY, type MantisData } from '../lib/backup';

const fixture = (): MantisData => structuredClone({ machines: initialMachines, documents: initialDocuments, cases: [], readings: [], maintenance: [] });
function memory() {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}
void test('respaldo completo hace ida y vuelta sin cambiar semillas', () => {
  const data = fixture();
  assert.deepEqual(parseBackup(serializeBackup(data)), data);
});
void test('rechaza archivo ajeno, JSON roto y versión desconocida', () => {
  for (const text of ['{', '{}', JSON.stringify({ application: 'Otra aplicación', version: 1 }), JSON.stringify({ application: 'Mantis', version: 2 })]) assert.throws(() => parseBackup(text));
});
void test('rechaza colecciones faltantes, vacías e identificadores duplicados', () => {
  const data = fixture(); data.machines = [];
  assert.throws(() => serializeBackup(data));
  data.machines = [initialMachines[0], initialMachines[0]];
  assert.throws(() => serializeBackup(data));
});
void test('rechaza referencia a máquina inexistente sin escribir', () => {
  const data = fixture(); data.documents[0].machineId = 'NO-EXISTE';
  const storage = memory();
  assert.throws(() => saveSnapshot(storage, data));
  assert.equal(storage.values.size, 0);
});
void test('rechaza contadores incoherentes y fechas documentales inválidas', () => {
  const data = fixture(); data.machines[0].maintenanceInterval = 0;
  assert.throws(() => serializeBackup(data));
  const other = fixture(); other.documents[0].uploadedAt = 'no-fecha';
  assert.throws(() => serializeBackup(other));
});
void test('recalcula prioridad sin elevar estado de validación', () => {
  const data = fixture(); data.machines[0].status = 'Operativa';
  const restored = parseBackup(serializeBackup(data));
  assert.equal(restored.machines[0].status, 'Vencida');
  assert.equal(restored.machines[0].dataStatus, 'Demostrativo');
});
void test('restauración conserva también cambios en memoria no guardados', () => {
  const storage = memory(); const current = fixture(); saveSnapshot(storage, current);
  current.machines[0].name = 'Cambio en memoria';
  restoreSnapshot(storage, current, fixture());
  assert.equal(parseBackup(storage.getItem(RECOVERY_KEY)!).machines[0].name, 'Cambio en memoria');
  assert.equal(parseBackup(storage.getItem(STORAGE_KEY)!).machines[0].name, initialMachines[0].name);
});
void test('fallo al guardar copia previa no modifica instantánea actual', () => {
  const storage = memory(); saveSnapshot(storage, fixture()); const before = storage.getItem(STORAGE_KEY);
  assert.throws(() => restoreSnapshot({ getItem: storage.getItem, setItem: () => { throw new Error('QuotaExceeded'); } }, fixture(), fixture()));
  assert.equal(storage.getItem(STORAGE_KEY), before);
});
void test('fallo al guardar restauración conserva instantánea y copia previa', () => {
  const storage = memory(); saveSnapshot(storage, fixture()); const before = storage.getItem(STORAGE_KEY);
  assert.throws(() => restoreSnapshot({ getItem: storage.getItem, setItem: (key, value) => { if (key === STORAGE_KEY) throw new Error('QuotaExceeded'); storage.setItem(key, value); } }, fixture(), fixture()));
  assert.equal(storage.getItem(STORAGE_KEY), before);
  assert.deepEqual(parseBackup(storage.getItem(RECOVERY_KEY)!), fixture());
});
void test('se conserva instantánea dañada al restaurar recuperación', () => {
  const storage = memory(); storage.setItem(STORAGE_KEY, '{roto');
  restoreSnapshot(storage, fixture(), fixture(), true);
  assert.equal(storage.getItem(RECOVERY_KEY), '{roto');
  assert.deepEqual(parseBackup(storage.getItem(STORAGE_KEY)!), fixture());
});
void test('no altera ninguna clave ajena o antigua', () => {
  const storage = memory(); storage.setItem('mantis-ia-assets-v1', 'original'); storage.setItem('otra-app', 'dato');
  restoreSnapshot(storage, fixture(), fixture());
  assert.equal(storage.getItem('mantis-ia-assets-v1'), 'original'); assert.equal(storage.getItem('otra-app'), 'dato');
});
