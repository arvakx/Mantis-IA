import fs from 'node:fs/promises';
import { Workbook, SpreadsheetFile, FileBlob } from '@oai/artifact-tool';
const out = 'outputs/feria-20260923';
const stagedInstructions = [
 ['Tarea 1','El moderador entregará la primera instrucción al iniciar el cronómetro.'],
 ['Tarea 2','Espera la orden de servicio del moderador. No se incluye aquí para evitar anticipar respuestas.'],
 ['Tarea 3','El moderador entregará la última instrucción después de retirar la orden de servicio.'],
];
if (process.argv.includes('--stage-instructions')) {
 for (const scenario of ['A','B']) {
  const file = `${out}/Office_${scenario}.xlsx`;
  const w = await SpreadsheetFile.importXlsx(await FileBlob.load(file));
  const inv = w.worksheets.getItem('Inventario');
  const log = w.worksheets.getItem('Servicios');
  const originalInventory = JSON.stringify(inv.getRange('A1:G4').values);
  const originalLog = JSON.stringify(log.getRange('A1:H9').values);
  const formulas = JSON.stringify(inv.getRange('F2:G4').formulas);
  w.worksheets.getItem('Instrucciones').getRange('A6:B8').values = stagedInstructions;
  w.recalculate();
  if (JSON.stringify(inv.getRange('A1:G4').values) !== originalInventory ||
      JSON.stringify(log.getRange('A1:H9').values) !== originalLog ||
      JSON.stringify(inv.getRange('F2:G4').formulas) !== formulas) throw Error('Cambio no autorizado en datos o fórmulas');
  const before = inv.getRange('D2').values[0][0];
  inv.getRange('D2').values = [[scenario === 'A' ? 2500 : 1800]];
  w.recalculate();
  const expected = scenario === 'A' ? [3000,453] : [2100,260];
  if (JSON.stringify(inv.getRange('F2:G2').values[0]) !== JSON.stringify(expected)) throw Error('Fallo de recálculo');
  inv.getRange('D2').values = [[before]];
  w.recalculate();
  if (JSON.stringify(inv.getRange('A1:G4').values) !== originalInventory) throw Error('No se restauraron entradas de prueba');
  console.log((await w.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#NUM!',options:{useRegex:true,maxResults:10}})).ndjson);
  const preview = await w.render({sheetName:'Instrucciones',range:'A1:B9',scale:1,format:'png'});
  await fs.writeFile(`${out}/Office_${scenario}-Instrucciones.png`,new Uint8Array(await preview.arrayBuffer()));
  await (await SpreadsheetFile.exportXlsx(w)).save(file);
  console.log(`Office ${scenario}: instrucciones separadas; datos conservados; recálculo comprobado.`);
 }
 process.exit(0);
}
function sheet(w, name, headers, rows, widths) {
  const s = w.worksheets.add(name); s.showGridLines = false;
  s.getRangeByIndexes(0,0,1,headers.length).values=[headers];
  if(rows.length)s.getRangeByIndexes(1,0,rows.length,headers.length).values=rows;
  const area=s.getRangeByIndexes(0,0,Math.max(rows.length+1,8),headers.length);
  area.format.font={name:'Arial',size:11,color:'#18243B'};
  area.format.rowHeight=32; area.format.wrapText=true;
  s.getRangeByIndexes(0,0,1,headers.length).format={fill:'#172D50',font:{name:'Arial',size:11,bold:true,color:'#FFFFFF'},rowHeight:46};
  widths.forEach((width,c)=>s.getRangeByIndexes(0,c,Math.max(rows.length+1,8),1).format.columnWidth=width);
  s.freezePanes.freezeRows(1); return s;
}
async function finish(w,file,ranges){
  w.recalculate();
  console.log((await w.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#NUM!',options:{useRegex:true,maxResults:10}})).ndjson);
  for(const [name,range] of ranges){const image=await w.render({sheetName:name,range,scale:1,format:'png'});await fs.writeFile(`${out}/${file}-${name}.png`,new Uint8Array(await image.arrayBuffer()));}
  await (await SpreadsheetFile.exportXlsx(w)).save(`${out}/${file}.xlsx`);
}
for(const scenario of ['A','B']){
 const a=scenario==='A', w=Workbook.create();
 const records=a?[
 ['COMP-01','Compresor principal',2547,2000,500],['TOR-01','Torno',1960,1500,500],['BOM-01','Bomba',730,500,500]]:
 [['COMP-02','Compresor auxiliar',1840,1500,300],['TOR-02','Torno auxiliar',1480,1200,300],['BOM-02','Bomba auxiliar',1050,900,300]];
 const inv=sheet(w,'Inventario',['Código','Activo','Horas actuales','Último servicio (h)','Intervalo (h)','Próximo servicio (h)','Restantes (h)'],records.map(r=>[...r,null,null]),[18,27,18,20,18,22,20]);
 for(let r=2;r<=4;r++){inv.getRange(`F${r}:G${r}`).formulas=[[`=D${r}+E${r}`,`=F${r}-C${r}`]];}
 inv.getRange('C2:E4').format.fill='#FFF5D6'; inv.getRange('C2:G4').setNumberFormat('#,##0');
 const log=sheet(w,'Servicios',['Código','Fecha ejecución','Horas ejecución','Técnico','Tarea','Trabajo realizado','Fuente','Reinicia plan'],Array.from({length:8},()=>Array(8).fill(null)),[18,20,19,24,32,44,26,18]);
 log.getRange('A2:H9').format.fill='#FFF5D6';log.getRange('H2:H9').dataValidation={rule:{type:'list',values:['Sí','No']}};
 const guide=sheet(w,'Instrucciones',['Concepto','Indicación'],[
 ['Origen','Escenario sintético para evaluar el prototipo. No corresponde a una máquina real.'],
 ['Uso','Consulta Inventario. Registra cada intervención en Servicios. Si reinicia el plan, actualiza Último servicio (h) en Inventario.'],
 ['Horómetro','Horas actuales acumuladas. Una intervención histórica no cambia este valor.'],
 ['Programación','Próximo servicio = último servicio + intervalo. Un saldo negativo indica retraso.'],
 ...stagedInstructions,
 ['Archivo','Trabaja sobre una copia nueva por participante. Guarda al terminar. Celdas amarillas editables.']
 ],[22,110]); guide.getRange('A7:B7').format.rowHeight=90;guide.getRange('A2:B9').format.rowHeight=60;guide.getRange('A7:B7').format.rowHeight=100;
 await finish(w,`Office_${scenario}`,[['Inventario','A1:G4'],['Servicios','A1:H4'],['Instrucciones','A1:B9']]);
}
const w=Workbook.create();
const headers=['Participante','Fase','Perfil','Orden','Escenario','Método','T1 (s)','T2 (s)','T3 (s)','T1 finalizada','T2 finalizada','T3 finalizada',...Array.from({length:10},(_,i)=>`C${i+1}`),'Omisiones','Errores','Facilidad 1–5','Incidencias','Tiempo total (s)','Aciertos'];
const s=sheet(w,'Mediciones',headers,Array.from({length:30},()=>Array(headers.length).fill(null)),headers.map((_,i)=>i===25?40:i<6?18:15));
s.getRange('A2:Z31').format.fill='#FFF5D6';
s.getRange('B2:B31').dataValidation={rule:{type:'list',values:['Piloto','Definitiva']}};
s.getRange('E2:E31').dataValidation={rule:{type:'list',values:['A','B']}};
s.getRange('F2:F31').dataValidation={rule:{type:'list',values:['Office','Mantis']}};
s.getRange('J2:L31').dataValidation={rule:{type:'list',values:['Sí','No']}};
s.dataValidations.add({range:'M2:V31',rule:{type:'whole',operator:'between',formula1:0,formula2:1}});
s.dataValidations.add({range:'Y2:Y31',rule:{type:'whole',operator:'between',formula1:1,formula2:5}});
for(let r=2;r<=31;r++)s.getRange(`AA${r}:AB${r}`).formulas=[[`=IF(COUNT(G${r}:I${r})=3,SUM(G${r}:I${r}),"")`,`=IF(COUNT(M${r}:V${r})=10,SUM(M${r}:V${r})/10,"")`]];
s.getRange('AB2:AB31').setNumberFormat('0%');
const guide=sheet(w,'Criterios',['Campo','Cómo registrar'],[
 ['Origen','Registrar únicamente observaciones reales. Los escenarios son sintéticos; tiempos y respuestas no deben simularse.'],
 ['Unidad','Una fila por participante y método. Dos filas por participante. No mezclar piloto y definitiva.'],
 ['Tiempo','Segundos observados, incluidos intentos fallidos. Marcar finalización por separado. Vacío significa no medido.'],
 ['C1','Activo prioritario correcto.'],['C2','Justificación y horas de retraso correctas.'],['C3','Servicio asociado al activo correcto.'],['C4','Horas de ejecución correctas.'],['C5','Técnico correcto.'],['C6','Tarea y trabajo coherentes con la orden.'],['C7','Fuente correcta.'],['C8','Próximo servicio correcto.'],['C9','Horómetro conservado.'],['C10','Recupera horas, técnico y fuente del historial.'],
 ['Criterios','Registrar 1 si cumple y 0 si no cumple. Dejar vacío solo si todavía no fue evaluado.'],
 ['Facilidad','Preguntar al finalizar: ¿qué tan fácil fue? 1 = muy difícil; 5 = muy fácil.'],
 ['Orden','1 = Office A/Mantis B; 2 = Mantis B/Office A; 3 = Office B/Mantis A; 4 = Mantis A/Office B.'],
 ['Incidencias','Anotar interrupciones, ayuda, fallos técnicos o límite de tiempo alcanzado. No eliminar resultados desfavorables.']
 ],[23,95]);guide.getRange('A2:B18').format.rowHeight=46;
s.getRange('G2:I2').values=[[30,60,15]];s.getRange('M2:V2').values=[[1,1,1,1,1,1,1,1,0,0]];w.recalculate();
if(s.getRange('AA2').values[0][0]!==105||s.getRange('AB2').values[0][0]!==0.8)throw Error('Fallo cálculo');
s.getRange('G2:I2').clear({applyTo:'contents'});s.getRange('M2:V2').clear({applyTo:'contents'});
await finish(w,'Mediciones_reales',[['Mediciones','A1:L5'],['Criterios','A1:B18']]);
console.log('Tres archivos terminados; mediciones entregadas vacías.');
