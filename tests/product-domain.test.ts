import { test } from 'node:test';
import assert from 'node:assert/strict';
import { optionalNumber, validDay, planAssessment, parseAssetCsv, nextFixedDate, csvCell } from '../lib/product-domain';
import { canTransitionWorkOrder } from '../lib/work-order-lifecycle';

void test('datos vacíos no se convierten en lecturas de cero',()=>{
  for(const value of ['', ' ', null, undefined, 'abc', -1]) assert.equal(optionalNumber(value),null);
  assert.equal(optionalNumber('0'),0);
  assert.equal(validDay('2026-02-30'),null);
});
void test('un plan mixto incompleto no se presenta como vigente',()=>{
  const plan={trigger_type:'whichever_first' as const,interval_usage:100,interval_days:30,last_completed_usage:null,last_completed_at:'2026-11-01',lead_usage:5,lead_days:5,current_value:null,last_reading_at:null,reading_max_age_days:30};
  assert.equal(planAssessment(plan,'2026-11-05').state,'unknown');
  assert.equal(planAssessment(plan,'2026-12-05').state,'overdue');
  assert.ok(planAssessment(plan,'2026-12-05').reasons.length);
});
void test('una lectura antigua no da un estado vigente',()=>{
  const p={trigger_type:'usage' as const,interval_usage:100,last_completed_usage:0,interval_days:null,last_completed_at:null,lead_usage:5,lead_days:5,current_value:50,last_reading_at:'2026-01-01',reading_max_age_days:30};
  assert.equal(planAssessment(p,'2026-11-05').state,'unknown');
});
void test('el calendario fijo conserva la cadencia tras un trabajo tardío',()=>{
  assert.equal(nextFixedDate('2026-01-01',30,'2026-02-15'),'2026-03-02');
  assert.equal(nextFixedDate('2026-01-31',30,'2026-01-25'),'2026-03-02');
});
void test('CSV maneja comillas y rechaza duplicados antes de guardar',()=>{
  assert.equal(parseAssetCsv('codigo,nombre,tipo\nA,"Balanza, mesa",Medición')[0].name,'Balanza, mesa');
  assert.throws(()=>parseAssetCsv('codigo;nombre;tipo\nA;Uno;Tipo\na;Dos;Tipo'),/duplicado/);
  assert.throws(()=>parseAssetCsv('codigo,nombre,tipo\nA,"incompleto'),/Comillas/);
  assert.equal(csvCell('=HYPERLINK("x")'),'"\'=HYPERLINK(""x"")"');
});
void test('bloqueos y devoluciones mantienen el cierre controlado',()=>{
  assert.equal(canTransitionWorkOrder('in_progress','blocked'),true);
  assert.equal(canTransitionWorkOrder('blocked','completed'),false);
  assert.equal(canTransitionWorkOrder('completed','in_progress'),true);
  assert.equal(canTransitionWorkOrder('validated','in_progress'),false);
});
