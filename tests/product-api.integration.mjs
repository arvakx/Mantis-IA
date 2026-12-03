// Run against the isolated local preview only. Creates synthetic records; never targets production.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const base = process.env.MANTIS_TEST_URL || 'http://127.0.0.1:5185';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const stamp=Date.now(); const password='Mantis-Local-QA-2026!';
async function account(name) {
  const email=`${name}-${stamp}@example.test`;
  const r=await fetch(`${base}/api/auth/register`,{method:'POST',headers:{'content-type':'application/json',origin:base},body:JSON.stringify({email,password,fullName:`QA ${name}`})});
  assert.equal(r.status,201,await r.text());return{email,cookie:r.headers.get('set-cookie').split(';')[0]};
}
async function api(who,payload,path='/api/product/workspace',expected=200){
  const r=await fetch(`${base}${path}`,{method:payload?'POST':'GET',headers:{cookie:who?.cookie??'',origin:base,...(payload?{'content-type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
  const text=await r.text();assert.equal(r.status,expected,text);return text?JSON.parse(text):{};
}
const owner=await account('responsable');
await api(owner,{action:'onboard',organizationName:'QA Mantis',laboratoryName:'Laboratorio de prueba',laboratoryCode:'QA'});
const tech=await account('tecnico'),outsider=await account('externo');
const invite=await api(owner,{action:'invite',role:'technician'});
await api(tech,{action:'join',token:invite.token});
await api(outsider,{action:'onboard',organizationName:'Otro laboratorio QA',laboratoryName:'Externo',laboratoryCode:'EXT'});
console.log('PASS cuentas, invitación y laboratorios separados');
await api(null,null,'/api/product/workspace',401);
const a=await api(owner,{action:'create_asset',code:'BAL-01',name:'Balanza analítica',type:'Medición',location:'Sala 1',meterType:'none'});
await api(owner,{action:'create_plan',assetId:a.assetId,title:'Inspección de balanza',triggerType:'calendar',intervalDays:30,lastCompletedAt:'2026-10-01',procedure:'Verificar limpieza e inspeccionar según el procedimiento aprobado.',source:'Procedimiento QA 1',scheduleBasis:'fixed'});
let plans=await api(owner,null,'/api/product/workspace?view=plans');const plan=plans.items[0];
const duplicate=await Promise.all([
  fetch(`${base}/api/product/workspace`,{method:'POST',headers:{cookie:owner.cookie,origin:base,'content-type':'application/json'},body:JSON.stringify({action:'create_order',planId:plan.id})}),
  fetch(`${base}/api/product/workspace`,{method:'POST',headers:{cookie:owner.cookie,origin:base,'content-type':'application/json'},body:JSON.stringify({action:'create_order',planId:plan.id})}),
]);assert.deepEqual(duplicate.map(r=>r.status).sort((a,b)=>a-b),[200,409]);
let work=await api(owner,null,'/api/product/workspace?view=work');let o=work.items[0];const techId=work.members.find(m=>m.email===tech.email).id;
const mutate=(who,operation,extra={},expected=200)=>api(who,{action:'order_action',operation,orderId:o.id,version:o.version,...extra},'/api/product/workspace',expected);
await mutate(tech,'start',{},403);
await mutate(owner,'assign',{assignedUserId:techId});
await mutate(owner,'start',{},409); // stale version
const refresh=async()=>{o=(await api(owner,null,'/api/product/workspace?view=work')).items.find(i=>i.id===o.id);};
await refresh();await mutate(tech,'start');await refresh();await mutate(tech,'block',{reason:'Esperando equipo disponible'});await refresh();await mutate(tech,'start');await refresh();
await api(outsider,null,`/api/product/evidence?order=${o.id}`,404);
await mutate(tech,'complete',{performedDay:'2026-11-05',technicianName:'Técnico QA',workSummary:'Trabajo realizado sin horómetro'},400);
const form=new FormData();form.set('orderId',o.id);form.set('file',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ5kAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'evidencia-qa.png');
const upload=await fetch(`${base}/api/product/evidence`,{method:'POST',headers:{cookie:tech.cookie,origin:base},body:form});assert.equal(upload.status,200,await upload.text());
const evidence=await api(owner,null,`/api/product/evidence?order=${o.id}`);
await api(outsider,null,`/api/product/evidence?id=${evidence.files[0].id}`,404);
const completion={performedDay:'2026-11-05',technicianName:'Técnico QA',workSummary:'Trabajo realizado sin horómetro'};
await mutate(tech,'complete',completion);await refresh();
plans=await api(owner,null,'/api/product/workspace?view=plans');assert.equal(plans.items[0].next_due_at,plan.next_due_at);
await mutate(tech,'validate',{},403);
await mutate(owner,'return',{reason:'Completar el resultado de la inspección'});await refresh();
await mutate(tech,'complete',{...completion,workSummary:'Inspección completada y resultado conforme.'});await refresh();
await mutate(owner,'validate');
plans=await api(owner,null,'/api/product/workspace?view=plans');assert.equal(plans.items[0].next_due_at,'2026-11-30');
console.log('PASS calendario sin horómetro, asignación, bloqueo, evidencia, devolución, validación y concurrencia');
const assetCsv='codigo,nombre,tipo,ubicacion\n'+Array.from({length:35},(_,i)=>`EQ-${String(i).padStart(3,'0')},Equipo ${i},Instrumento,Sala 2`).join('\n');
await api(owner,{action:'import_assets',csv:assetCsv});
const assets=await api(owner,null,'/api/product/workspace?view=assets');assert.equal(assets.total,36);assert.equal(assets.items.length,25);
assert.equal((await api(owner,null,'/api/product/workspace?view=assets&page=2')).items.length,11);
await api(owner,{action:'import_assets',csv:assetCsv},'/api/product/workspace',409);
assert.equal((await api(owner,null,'/api/product/workspace?view=assets')).total,36);
for(let i=0;i<32;i++)await api(owner,{action:'report_incident',assetId:a.assetId,task:`Hallazgo de prueba ${i}`});
work=await api(owner,null,'/api/product/workspace?view=work');assert.equal(work.total,32);assert.equal(work.stats.pending,32);assert.equal(work.items.length,25);
assert.equal((await api(owner,null,'/api/product/workspace?view=work&page=2')).items.length,7);
const exportR=await fetch(`${base}/api/product/workspace?view=work&export=1`,{headers:{cookie:owner.cookie}});assert.equal(exportR.status,200);const csvText=await exportR.text();assert.equal(csvText.trim().split('\r\n').length,33);assert.ok(csvText.includes('Pendiente'),'el CSV debe traer estados en español');assert.ok(!/,(open|assigned|in_progress|blocked|completed),/.test(csvText),'el CSV no debe traer estados en inglés');
await api(owner,null,'/api/product/workspace?view=inexistente',400);
const single=await api(owner,null,`/api/product/workspace?order=${o.id}`);assert.equal(single.order.id,o.id);assert.equal(single.order.status,'validated');await api(outsider,null,`/api/product/workspace?order=${o.id}`,404);
const empty=await api(outsider,null,'/api/product/workspace?view=assets');assert.equal(empty.total,0);
// Los enlaces antiguos de la feria (QR impresos) redirigen al MVP vigente.
for(const old of ['/feria','/stand']){const r=await fetch(`${base}${old}`,{redirect:'manual'});assert.equal(r.status,307);assert.equal(r.headers.get('location'),'/product');}
console.log('PASS paginación, conteos completos, importación atómica, exportación, aislamiento y QR retirado');
await writeFile('outputs/qa-login.json',JSON.stringify({email:owner.email,password,base}));
console.log('PASS QA local completa; acceso de prueba guardado en outputs/qa-login.json');
