// Guion del video de presentación del MVP de Mantis-IA para los técnicos del laboratorio aliado.
// Cada capítulo es una función que usa el grabador (rec). Todo lo que se ve es real: se opera la aplicación de verdad.
import fs from 'node:fs';
import path from 'node:path';

export const LAURA = { name: 'Laura Gómez', email: 'laura.gomez@labensayos.test', pass: 'Laboratorio-2026' };
export const CARLOS = { name: 'Carlos Pérez', email: 'carlos.perez@labensayos.test', pass: 'Tecnico-Carlos-2026', pass2: 'Tecnico-Carlos-2027', pass3: 'Tecnico-Carlos-2028' };

const bogota = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
const daysAgo = n => bogota.format(new Date(Date.now() - n * 86400000));

// Capítulos, con el texto sugerido para la narración (la voz la pone Gabo).
export const CHAPTERS = [
  { n: 1, part: 1, title: 'Crear tu cuenta y tu laboratorio', voz: 'Todo empieza con una cuenta. El responsable del laboratorio se registra con su nombre, su correo y una contraseña, y crea su laboratorio. A partir de aquí, cada laboratorio tiene sus propios datos, separados de los de cualquier otro.' },
  { n: 2, part: 1, title: 'Un recorrido por la pantalla', voz: 'Este es el menú. Mi trabajo, con las órdenes del día. Equipos, con el inventario. Planificación, con los mantenimientos y calibraciones que vienen. Historial, con todo lo que ya se hizo. Indicadores, para ver cómo vamos. Y Reportes, con los documentos para una auditoría. Abajo, el equipo de trabajo, los avisos y la cuenta de cada persona.' },
  { n: 3, part: 1, title: 'Registrar los equipos', voz: 'Cada equipo se registra una sola vez: su código, su nombre, dónde está, si necesita calibración y, si lo tiene, su contador de horas o ciclos. Se puede hacer uno por uno, o importar muchos a la vez desde una hoja de Excel. Cada equipo tiene su ficha con su disponibilidad, su código QR, sus lecturas y su historia.' },
  { n: 4, part: 1, title: 'Invitar al equipo de trabajo', voz: 'El responsable invita a los técnicos con un código que sirve una sola vez. El técnico crea su cuenta, pega el código y queda dentro del laboratorio, con permisos de técnico.' },
  { n: 5, part: 1, title: 'Planes de mantenimiento preventivo', voz: 'Un plan dice qué hay que hacer, cada cuánto y con qué procedimiento. Puede ser por calendario, por horas de uso o por lo que ocurra primero, e incluye una lista de verificación que el técnico irá marcando. Un plan se puede copiar a otros equipos, y cada vez que se edita se guarda una versión nueva, para saber siempre con qué instrucciones se hizo cada trabajo.' },
  { n: 6, part: 1, title: 'Criticidad de los equipos', voz: 'No todos los equipos pesan igual. El responsable califica cada equipo en tres criterios: cuánto afecta los resultados de ensayo, la seguridad y la operación. Mantis-IA le asigna la clase A, B o C con una regla escrita, y las órdenes de los equipos críticos nacen con prioridad alta.' },
  { n: 7, part: 1, title: 'Calibraciones: el plan', voz: 'Los equipos de medición necesitan calibración. Se marca el equipo y se crea un plan de tipo calibración o verificación intermedia, con su frecuencia. Mantis-IA avisa antes de que venza y muestra el estado de cada equipo: vigente, próxima a vencer, vencida o no conforme.' },
  { n: 8, part: 1, title: 'Crear y asignar órdenes de trabajo', voz: 'Cuando un plan vence, el responsable crea la orden de trabajo y se la asigna a un técnico. La orden recuerda la versión exacta del plan con la que nació.' },
  { n: 9, part: 2, title: 'El técnico entra y ve su trabajo', voz: 'Ahora el técnico. Entra con su correo y su contraseña, y lo primero que ve es lo suyo: cuántos trabajos tiene pendientes, cuántos están vencidos, cuántos esperan validación y cuántos están bloqueados.' },
  { n: 10, part: 2, title: 'Ejecutar una orden paso a paso', voz: 'Abre su orden, lee el procedimiento y empieza. Va marcando cada paso de la lista: cumple, no cumple o no aplica, y anota las mediciones. Si algo no cumple, debe explicar por qué. Para enviar el trabajo a revisión necesita adjuntar al menos una foto como evidencia.' },
  { n: 11, part: 2, title: 'Registrar una calibración', voz: 'Cuando llega el certificado del laboratorio de calibración, el técnico lo adjunta en PDF y copia sus datos: el proveedor, el número y la fecha, y cada punto medido con su error, su incertidumbre y su tolerancia. Mantis-IA decide si es conforme con una regla escrita. Si un punto queda fuera, el equipo sale de servicio solo y hay que evaluar qué ensayos pudieron verse afectados.' },
  { n: 12, part: 2, title: 'Bloquear y retomar un trabajo', voz: 'Si no se puede continuar, por ejemplo porque falta un repuesto, el técnico marca el bloqueo y escribe el motivo. El responsable lo ve de inmediato. Cuando el problema se resuelve, retoma el trabajo donde lo dejó.' },
  { n: 13, part: 2, title: 'Registrar lecturas y reportar hallazgos', voz: 'Desde la ficha del equipo, el técnico registra la lectura del contador y reporta cualquier hallazgo que note: una grieta, una fuga, un ruido. El hallazgo queda como una orden nueva para que el responsable decida qué hacer.' },
  { n: 14, part: 2, title: 'Tu cuenta y tus avisos', voz: 'Cada persona puede cambiar su contraseña cuando quiera, y activar o desactivar los avisos por correo: uno cuando le asignan una orden y un resumen diario si hay algo vencido.' },
  { n: 15, part: 2, title: 'También en el celular', voz: 'Mantis-IA funciona igual de bien en el celular, que es lo que más usarán los técnicos en el laboratorio: la misma información, adaptada a la pantalla pequeña.' },
  { n: 16, part: 3, title: 'Revisar y devolver un trabajo', voz: 'De vuelta con el responsable. En Por validar ve el trabajo que terminó el técnico: lo que hizo, los resultados de la lista, la foto y todo el historial de la orden. Si algo falta, lo devuelve con un motivo claro.' },
  { n: 17, part: 3, title: 'Corregir y reenviar', voz: 'El técnico ve el motivo de la devolución, corrige lo que falta y vuelve a enviar el trabajo a revisión. Nada se pierde: lo que ya había anotado sigue ahí.' },
  { n: 18, part: 3, title: 'Validar el trabajo y la calibración', voz: 'Cuando todo está bien, el responsable valida y el plan se reprograma solo, con la fecha del siguiente mantenimiento. Lo mismo con la calibración: al validarla, el equipo queda con la calibración vigente hasta la próxima.' },
  { n: 19, part: 3, title: 'Atender un hallazgo y registrar la falla', voz: 'Al cerrar un hallazgo se registra la falla: qué pasó, por qué, cuánto tiempo estuvo parado el equipo y si afectó ensayos. Con eso Mantis-IA calcula el tiempo medio entre fallas y el tiempo medio de reparación. Y como quien ejecuta un trabajo no puede validarlo, solo el Propietario puede hacerlo como excepción, dejando el motivo por escrito.' },
  { n: 20, part: 3, title: 'Historial y exportación', voz: 'Todo lo que ya se hizo queda en el historial, y se puede exportar a Excel con un solo clic.' },
  { n: 21, part: 3, title: 'Indicadores', voz: 'Los indicadores muestran cómo va el laboratorio: cuánto trabajo hay pendiente, cuánto está vencido, qué porcentaje se termina a tiempo, cuántos equipos tienen la calibración al día y qué tan confiables son: cuántas fallas hubo, cada cuánto fallan y cuánto tardan en repararse. Cada número explica cómo se calcula, para que nadie tenga que adivinar.' },
  { n: 22, part: 3, title: 'Hoja de vida del equipo', voz: 'Para una auditoría o una revisión, cada equipo tiene su hoja de vida: sus datos, su criticidad, sus planes, sus certificados de calibración, sus fallas y cada intervención con quién la hizo, quién la validó, con qué versión del plan, la lista respondida y las evidencias. Se imprime o se guarda como PDF.' },
  { n: 23, part: 3, title: 'Reportes para auditoría', voz: 'La sección Reportes prepara los documentos que suele pedir un auditor: el inventario de equipos, el programa de mantenimiento y calibración, el cumplimiento del período, las calibraciones, y las fallas y la confiabilidad. Se eligen los filtros, se abre el reporte y se guarda como PDF en carta u oficio, con el número de página en cada hoja. Cada reporte generado queda registrado.' },
  { n: 24, part: 3, title: 'Accesos, avisos y recuperar la contraseña', voz: 'Si alguien olvida su contraseña, puede pedirla por correo o el responsable le entrega un código de un solo uso. Desde aquí también se preparan los avisos por correo.' },
  { n: 25, part: 3, title: 'Cierre', voz: 'Eso es Mantis-IA: organiza, registra y comprueba. Menos búsqueda, más control.' },
];
const PART_NAMES = { 1: 'Parte 1 · El responsable prepara el laboratorio', 2: 'Parte 2 · El técnico trabaja', 3: 'Parte 3 · Revisión y control' };
const TOTAL = CHAPTERS.length;

export async function story(rec, ctx) {
  let n = 0;
  const step = (text, o = {}) => rec.say(text, { step: ++n, ...o });
  const note = (text, o = {}) => rec.say(text, { step: '', ...o });
  const chapter = async num => {
    const c = CHAPTERS[num - 1]; n = 0;
    await rec.card({ kicker: `Capítulo ${num} de ${TOTAL}`, title: c.title, subtitle: PART_NAMES[c.part], dots: CHAPTERS.map(x => (x.n === num ? 1 : 0)) }, 2300);
    await rec.chip(PART_NAMES[c.part]);
  };
  const nav = (text) => rec.click({ css: 'nav button', text });
  const closeModal = () => rec.click({ aria: 'Cerrar' }, { after: 300 });
  const hover = async (spec, text) => { const loc = await rec.locate(spec); await rec.eval(`window.__demo.ring(${JSON.stringify(loc)})`); await rec.moveTo(loc, 650); if (text) await note(text); else await rec.hold(900); await rec.eval('window.__demo.ring(null)'); };
  const login = async (who, pass, extra = '') => {
    await rec.goto('/login');
    await step(`Escribe tu correo${extra}`); await rec.type({ field: 'Correo electrónico' }, who.email);
    await step('Escribe tu contraseña'); await rec.type({ field: 'Contraseña' }, pass);
    await step('Pulsa «Ingresar a Mantis-IA»'); await rec.click({ text: 'Ingresar a Mantis-IA' });
    await rec.waitText('Mi trabajo');
  };
  const logout = async () => { await rec.click({ text: 'Cerrar sesión', css: 'button' }); await rec.waitText('Ingresa a tu laboratorio'); };
  // Si hay una ficha de equipo abierta, la lista queda filtrada a ese equipo: se quita el filtro antes de buscar otro.
  const search = async (q) => {
    if ((await rec.text()).includes('Quitar filtro de equipo')) await rec.click({ tag: 'button', text: 'Quitar filtro de equipo' });
    await rec.type({ aria: 'Buscar' }, q); await rec.settle(700);
  };
  const openRow = async (code, label) => rec.click({ within: { css: 'tbody tr', text: code }, text: label, tag: 'button' });
  // La balanza tiene dos órdenes (limpieza y calibración): primero se busca la tarea y luego se abre la fila del equipo.
  const openTask = async (task, code) => { await search(task); await openRow(code, 'Abrir'); };
  // Abre la ficha del equipo y confirma que se abrió; si el clic cayó mientras la lista se actualizaba, lo repite.
  const verEquipo = async () => {
    for (let i = 0; i < 3; i++) {
      await rec.click({ text: 'Ver equipo' });
      try { await rec.waitText('Ubicación y acceso', 6000); return; } catch { await rec.settle(600); }
    }
    throw new Error('No se abrió la ficha del equipo');
  };
  const popupHere = () => rec.eval('window.open = u => { location.href = u; }');

  // =================== PORTADA ===================
  await rec.goto('/login');
  await rec.card({ tyx: true, kicker: 'Gestión de mantenimiento', title: 'Mantis-<em>IA</em>', subtitle: 'Menos búsqueda. Más control.' }, 4200);
  await rec.card({ kicker: 'Presentación del MVP', title: 'Lo que vamos a ver', subtitle: 'El responsable prepara el laboratorio · El técnico ejecuta su trabajo · El responsable revisa y controla', dots: [1, 1, 1] }, 4800);

  // =================== PARTE 1 ===================
  await chapter(1);
  await step('Abre Mantis-IA y elige «Regístrate»'); await rec.click({ text: 'Regístrate' }); await rec.waitText('Comienza con Mantis-IA');
  await step('Escribe tu nombre completo'); await rec.type({ field: 'Nombre completo' }, LAURA.name);
  await step('Tu correo electrónico'); await rec.type({ field: 'Correo electrónico' }, LAURA.email);
  await step('Una contraseña de 12 caracteres o más, con mayúscula, minúscula y número'); await rec.type({ field: 'Contraseña' }, LAURA.pass);
  await step('Pulsa «Crear mi cuenta»'); await rec.click({ text: 'Crear mi cuenta' });
  await rec.waitText('Comienza por tu laboratorio');
  await note('Ahora crea tu laboratorio');
  await step('Nombre de tu organización'); await rec.type({ field: 'Organización' }, 'Universidad Aliada');
  await step('Nombre del laboratorio'); await rec.type({ field: 'Nombre del laboratorio' }, 'Laboratorio de Ensayos');
  await step('Un código corto para identificarlo'); await rec.type({ field: 'Código del laboratorio' }, 'LAB-01');
  await step('Y dónde está'); await rec.type({ field: 'Ubicación' }, 'Edificio de Ciencias');
  await step('Pulsa «Crear laboratorio»'); await rec.click({ text: 'Crear laboratorio' });
  await rec.waitText('Mi trabajo'); await rec.settle(800);
  await note('Listo: tu laboratorio está creado y vacío, esperando equipos', { read: 3200 });

  await chapter(2);
  await hover({ css: 'nav button', text: 'Mi trabajo' }, 'Mi trabajo: las órdenes que hay que atender');
  await hover({ css: 'nav button', text: 'Equipos' }, 'Equipos: el inventario del laboratorio');
  await hover({ css: 'nav button', text: 'Planificación' }, 'Planificación: los mantenimientos que vienen');
  await hover({ css: 'nav button', text: 'Historial' }, 'Historial: todo lo que ya se hizo');
  await hover({ css: 'nav button', text: 'Indicadores' }, 'Indicadores: cómo va el laboratorio');
  await hover({ css: 'nav button', text: 'Reportes' }, 'Reportes: documentos para una auditoría, en PDF');
  await hover({ css: 'button', text: 'Equipo y accesos' }, 'Equipo y accesos: invitar personas y gestionar avisos');
  await hover({ tag: 'label', text: 'Avisos por correo' }, 'Avisos por correo: actívalos o desactívalos');
  await hover({ css: 'button', text: 'Cambiar contraseña' }, 'Cambiar contraseña: cuando quieras');
  await hover({ css: 'button', text: 'Cerrar sesión' }, 'Cerrar sesión: al terminar tu turno');
  await hover({ css: 'button', text: 'Pendientes' }, 'Estas tarjetas resumen tu trabajo y se pueden pulsar');

  await chapter(3);
  await nav('Equipos'); await rec.waitText('Añade tu primer equipo');
  await step('Pulsa «Equipo» para registrar el primero'); await rec.click({ tag: 'button', text: 'Equipo', exact: true });
  await rec.waitText('Registrar equipo');
  await step('Código y nombre'); await rec.type({ field: 'Código' }, 'BAL-01'); await rec.type({ field: 'Nombre' }, 'Balanza analítica');
  await step('Tipo de equipo y ubicación'); await rec.type({ field: 'Tipo de equipo' }, 'Medición'); await rec.type({ field: 'Ubicación' }, 'Sala 1');
  await step('Fabricante, modelo y número de serie'); await rec.type({ field: 'Fabricante' }, 'Mettler Toledo'); await rec.type({ field: 'Modelo' }, 'ME204'); await rec.type({ field: 'Número de serie' }, 'SN-BAL-2041');
  await note('Esta balanza no tiene contador de horas: se deja en «No utiliza contador»');
  await step('Es un equipo de medición: marca «Requiere calibración»'); await rec.click({ tag: 'label', text: 'Requiere calibración' });
  await step('Pulsa «Guardar equipo»'); await rec.click({ text: 'Guardar equipo' });
  await rec.waitText('BAL-01');
  await note('Segundo equipo: la incubadora, esta sí tiene contador de horas');
  await rec.click({ tag: 'button', text: 'Equipo', exact: true }); await rec.waitText('Registrar equipo');
  await rec.type({ field: 'Código' }, 'INC-01'); await rec.type({ field: 'Nombre' }, 'Incubadora'); await rec.type({ field: 'Tipo de equipo' }, 'Térmico'); await rec.type({ field: 'Ubicación' }, 'Sala 3');
  await rec.type({ field: 'Fabricante' }, 'Memmert'); await rec.type({ field: 'Modelo' }, 'IN55'); await rec.type({ field: 'Número de serie' }, 'SN-INC-9921');
  await step('En «Contador» elige Horas'); await rec.choose({ field: 'Contador' }, 'Horas');
  await step('Escribe la lectura real que marca hoy'); await rec.type({ field: 'Lectura inicial real' }, '800');
  await rec.click({ text: 'Guardar equipo' }); await rec.waitText('INC-01');
  await note('Para muchos equipos a la vez: «Importar CSV» (un archivo de Excel guardado como CSV)');
  await rec.click({ text: 'Importar CSV' }); await rec.waitText('Importar inventario');
  await note('Columnas: código, nombre, tipo, ubicación, fabricante, modelo, serie');
  await step('Selecciona el archivo'); await rec.upload({ css: 'input[type=file]' }, ctx.csv);
  await rec.waitText('equipos listos para importar'); await rec.hold(1800);
  await step('Revisa la vista previa y confirma'); await rec.click({ text: 'Confirmar importación' });
  await rec.waitText('CEN-01'); await rec.settle(600);
  await note('Los 5 equipos ya están en el inventario', { read: 2600 });
  await step('Se pueden buscar por código, nombre, ubicación o serie'); await search('cent'); await rec.hold(1400); await search('');

  await note('Ficha de un equipo: filtramos por BAL-01 y pulsamos «Ver equipo»'); await search('BAL-01');
  await step('Pulsa «Ver equipo»'); await verEquipo();
  await rec.waitText('Disponibilidad'); await rec.hold(1500);
  await note('La ficha muestra la disponibilidad, la ubicación, el contador, la criticidad y los planes del equipo', { read: 3600 });
  await step('«Actualizar estado»: el responsable decide si el equipo está disponible'); await rec.click({ text: 'Actualizar estado' });
  await rec.waitText('Decisión del responsable');
  await rec.choose({ field: 'Decisión del responsable' }, 'Disponible');
  await rec.type({ field: 'Motivo y verificación realizada' }, 'Verificado con masa patrón de 100 g, funciona correctamente');
  await rec.click({ text: 'Registrar decisión' }); await rec.waitText('Disponible');
  await step('Cada equipo tiene su código QR para identificarlo'); await rec.click({ text: 'QR del equipo' });
  await rec.waitText('Descargar etiqueta'); await rec.hold(2600); await closeModal();
  await step('«Editar equipo» corrige sus datos'); await rec.click({ text: 'Editar equipo' });
  await rec.waitText('Guardar cambios'); await rec.type({ field: 'Ubicación' }, 'Sala 1, mesa 2'); await rec.click({ text: 'Guardar cambios' });
  await rec.waitText('Sala 1, mesa 2');

  await note('La lectura del contador: buscamos la incubadora'); await search('INC-01');
  await verEquipo(); await rec.waitText('Registrar lectura');
  await step('«Registrar lectura»: anota el total que marca el contador'); await rec.click({ text: 'Registrar lectura' });
  await rec.type({ field: 'Lectura actual' }, '812'); await rec.click({ text: 'Guardar lectura' }); await rec.waitText('812');

  await note('Desactivar un equipo que ya no se usa (se conserva su historia). Creamos uno de ejemplo');
  await rec.click({ tag: 'button', text: 'Equipo', exact: true }); await rec.waitText('Registrar equipo');
  await rec.type({ field: 'Código' }, 'TMP-01'); await rec.type({ field: 'Nombre' }, 'Equipo de ejemplo'); await rec.type({ field: 'Tipo de equipo' }, 'Otro');
  await rec.click({ text: 'Guardar equipo' }); await rec.waitText('Cambios guardados'); await search('TMP-01');
  await verEquipo(); await rec.waitText('Editar equipo');
  await step('«Editar equipo» → «Desactivar equipo»'); await rec.click({ text: 'Editar equipo' }); await rec.waitText('Guardar cambios');
  await rec.click({ css: 'summary', text: 'Desactivar equipo' });
  await rec.type({ aria: 'Motivo para desactivar' }, 'Ya no se usa en el laboratorio');
  await rec.click({ tag: 'button', text: 'Desactivar equipo' }); await rec.hold(2800);
  await step('Para verlo: activa «Ver desactivados»'); await search('');
  await rec.click({ tag: 'label', text: 'Ver desactivados' }); await rec.waitText('TMP-01');
  await verEquipo(); await rec.waitText('Reactivar equipo');
  await step('«Reactivar equipo» lo devuelve al inventario'); await rec.click({ text: 'Reactivar equipo' }); await rec.hold(1400);
  await rec.click({ tag: 'label', text: 'Ver desactivados' });

  await chapter(4);
  await step('Pulsa «Equipo y accesos»'); await rec.click({ css: 'button', text: 'Equipo y accesos' }); await rec.waitText('Generar invitación');
  await note('Roles: Propietario, Responsable, Técnico y Observador (solo lectura)', { read: 3600 });
  await step('Elige el rol «Técnico»'); await rec.hold(1200);
  await step('Pulsa «Generar invitación»'); await rec.click({ text: 'Generar invitación' }); await rec.waitText('Código de invitación');
  ctx.invite = await rec.eval("document.querySelector('dialog[open] textarea[readonly]').value");
  await note('Este código sirve una sola vez y vence en 7 días: se lo entregas solo a esa persona', { read: 4200 });
  await closeModal(); await logout();
  await note('Ahora Carlos, el técnico, crea su cuenta', { read: 2400 });
  await rec.click({ text: 'Regístrate' }); await rec.waitText('Comienza con Mantis-IA');
  await step('Nombre, correo y contraseña'); await rec.type({ field: 'Nombre completo' }, CARLOS.name); await rec.type({ field: 'Correo electrónico' }, CARLOS.email); await rec.type({ field: 'Contraseña' }, CARLOS.pass);
  await rec.click({ text: 'Crear mi cuenta' }); await rec.waitText('Comienza por tu laboratorio');
  await step('Como lo invitaron, pega el código en «¿Te invitó tu responsable?»'); await rec.type({ aria: 'Código de invitación' }, ctx.invite, { speed: 16 });
  await step('Pulsa «Unirme»'); await rec.click({ text: 'Unirme' }); await rec.waitText('Mi trabajo');
  await note('Carlos ya está dentro del laboratorio, con rol de técnico', { read: 3200 });
  await logout();
  await note('Volvemos con la responsable: Laura inicia sesión'); await login(LAURA, LAURA.pass);

  await chapter(5);
  await nav('Equipos'); await search('BAL-01'); await verEquipo(); await rec.waitText('Plan o calibración');
  await step('Desde la ficha del equipo: «Plan o calibración»'); await rec.click({ tag: 'button', text: 'Plan o calibración' }); await rec.waitText('Definir plan preventivo');
  await note('«Tipo de plan»: mantenimiento, calibración o verificación. Este es de mantenimiento', { read: 3200 });
  await step('Qué se hace'); await rec.type({ field: 'Tarea' }, 'Limpieza e inspección general');
  await step('Cada cuánto: por calendario, por uso, o lo que ocurra primero'); await rec.hold(1400);
  await rec.type({ field: 'Intervalo en días' }, '30');
  await step('Cuándo se hizo por última vez'); await rec.fill({ field: 'Fecha del último servicio' }, daysAgo(45));
  await step('El procedimiento aprobado'); await rec.type({ field: 'Procedimiento aprobado' }, '1. Apaga y desconecta el equipo. 2. Limpia la superficie con un paño sin pelusa. 3. Revisa que no haya ruidos ni vibraciones anormales. 4. Anota la temperatura de la sala.', { speed: 14 });
  await step('Y de dónde viene el procedimiento'); await rec.type({ field: 'Fuente y versión del procedimiento' }, 'Procedimiento interno PI-001, revisión A');
  await note('La lista de verificación: los pasos que el técnico marcará al ejecutar');
  await step('«Añadir paso»'); await rec.click({ tag: 'button', text: 'Añadir paso' }); await rec.type({ aria: 'Texto del paso 1' }, 'Equipo limpio y seco');
  await rec.click({ tag: 'button', text: 'Añadir paso' }); await rec.type({ aria: 'Texto del paso 2' }, 'Sin ruidos ni vibraciones anormales');
  await step('Un paso puede ser una medición, con su unidad'); await rec.click({ tag: 'button', text: 'Añadir paso' }); await rec.type({ aria: 'Texto del paso 3' }, 'Temperatura de la sala');
  await rec.choose({ aria: 'Tipo del paso 3' }, 'Medición'); await rec.type({ aria: 'Unidad del paso 3' }, '°C');
  await step('Pulsa «Guardar plan aprobado»'); await rec.click({ text: 'Guardar plan aprobado' }); await rec.hold(1800);
  await nav('Planificación'); await rec.waitText('Limpieza e inspección general');
  await note('En Planificación: el plan ya está vencido, porque su último servicio fue hace 45 días', { read: 3800 });
  await step('«Crear orden» genera el trabajo para el técnico'); await rec.click({ tag: 'button', text: 'Crear orden' }); await rec.hold(1800);
  await step('«Copiar a otros equipos» ahorra tiempo'); await rec.click({ tag: 'button', text: 'Copiar a otros equipos' }); await rec.waitText('Copiar plan a otros equipos');
  await rec.click({ tag: 'label', text: 'CEN-01' }); await rec.click({ tag: 'label', text: 'PHM-01' }); await rec.click({ tag: 'label', text: 'MIC-01' });
  await note('Se eligen los equipos y, si se conoce, la fecha del último servicio');
  await rec.fill({ field: 'Fecha del último servicio' }, daysAgo(20));
  await rec.click({ tag: 'button', text: 'Copiar a 3' }); await rec.waitText('Se crearon 3 planes'); await rec.hold(2200); await rec.click({ tag: 'button', text: 'Listo' });
  await step('«Editar» un plan crea una versión nueva, sin borrar la anterior'); await rec.click({ within: { css: 'tbody tr', text: 'BAL-01' }, tag: 'button', text: 'Editar' }); await rec.waitText('Editar plan preventivo');
  await rec.type({ field: 'Intervalo en días' }, '45');
  await rec.type({ field: 'Nota del cambio' }, 'El fabricante recomienda limpiar cada 45 días (manual, sección 7).');
  await rec.click({ tag: 'button', text: 'Guardar como versión 2' }); await rec.hold(1500);
  await step('«Versiones» muestra qué instrucciones regían en cada momento'); await rec.click({ within: { css: 'tbody tr', text: 'BAL-01' }, tag: 'button', text: 'Versiones' }); await rec.waitText('Cada versión es inmutable');
  await rec.hold(3600); await closeModal();
  await note('Un plan que ya no aplica se desactiva (su historial se conserva): lo hacemos con el del microscopio');
  await search('MIC-01'); await rec.click({ tag: 'button', text: 'Editar' }); await rec.waitText('Editar plan preventivo');
  await rec.click({ css: 'summary', text: 'Desactivar este plan' }); await rec.type({ aria: 'Motivo para desactivar' }, 'El microscopio se usa solo en docencia');
  await rec.click({ tag: 'button', text: 'Desactivar plan' }); await rec.hold(2200); await search('');
  await step('Con «Ver desactivados» aparece y se puede reactivar'); await rec.click({ tag: 'label', text: 'Ver desactivados' }); await rec.waitText('Reactivar');
  await rec.click({ tag: 'button', text: 'Reactivar' }); await rec.hold(1400); await rec.click({ tag: 'label', text: 'Ver desactivados' });

  await chapter(6);
  await nav('Equipos'); await search('BAL-01'); await verEquipo(); await rec.waitText('Calificar criticidad');
  await note('La tarjeta «Criticidad y fallas» dice «Sin calificar»', { read: 2600 });
  await step('Pulsa «Calificar criticidad»'); await rec.click({ tag: 'button', text: 'Calificar criticidad' }); await rec.waitText('Criticidad del equipo');
  await note('Tres criterios, de 1 a 3, con la descripción de cada nivel', { read: 3000 });
  await step('Resultados de ensayo: puede invalidar resultados'); await rec.click({ tag: 'label', text: 'Alto: puede invalidar' });
  await step('Seguridad: sin riesgo apreciable'); await rec.click({ tag: 'label', text: 'Sin riesgo apreciable' });
  await step('Operación: no hay otra balanza y la reparación tarda semanas'); await rec.click({ tag: 'label', text: 'reparación de semanas' });
  await rec.scrollBy(420); await note('Mantis-IA calcula la clase con la regla escrita: A, crítico', { read: 3400 });
  await step('Escribe la justificación (queda en el historial)'); await rec.type({ field: 'Justificación' }, 'Se usa en ensayos acreditados de humedad; no hay otra balanza analítica.', { speed: 20 });
  await step('Pulsa «Guardar criticidad»'); await rec.click({ tag: 'button', text: 'Guardar criticidad' }); await rec.waitText('Criticidad guardada'); await rec.hold(1600);
  await note('La letra A aparece junto al equipo; sus órdenes nacerán con prioridad alta', { read: 3600 });

  await chapter(7);
  await note('La balanza está marcada como «Requiere calibración» y aún no tiene plan', { read: 3200 });
  await step('Pulsa «Plan o calibración»'); await rec.click({ tag: 'button', text: 'Plan o calibración' }); await rec.waitText('Definir plan preventivo');
  await step('En «Tipo de plan» elige «Calibración»'); await rec.choose({ field: 'Tipo de plan' }, 'Calibración'); await rec.hold(1400);
  await step('Qué se calibra'); await rec.type({ field: 'Tarea' }, 'Calibración anual de la balanza');
  await step('Cada 365 días; la última fue hace casi un año'); await rec.type({ field: 'Intervalo en días' }, '365'); await rec.fill({ field: 'Fecha del último servicio' }, daysAgo(350));
  await note('Un plan de calibración avisa con 30 días de anticipación', { read: 2800 });
  await step('El procedimiento y su fuente'); await rec.type({ field: 'Procedimiento aprobado' }, 'Calibración externa en 3 puntos (10 g, 100 g y 200 g) por un laboratorio acreditado.', { speed: 16 });
  await rec.type({ field: 'Fuente y versión del procedimiento' }, 'Procedimiento PR-MET-01, versión 2');
  await step('Pulsa «Guardar plan aprobado»'); await rec.click({ text: 'Guardar plan aprobado' }); await rec.hold(1800);
  await note('En la ficha: «Calibración próxima a vencer», con su fecha', { read: 3400 });
  await search(''); await rec.hold(1200);
  await note('En la lista de equipos se ve el estado de calibración de cada uno', { read: 3400 });

  await chapter(8);
  await nav('Planificación'); await rec.waitText('Calibración anual de la balanza');
  await note('Otro plan vencido: la centrífuga. Creamos también su orden'); await search('CEN-01'); await rec.click({ tag: 'button', text: 'Crear orden' }); await rec.hold(1500);
  await step('Y la de la calibración: la balanza se calibrará antes de que venza'); await search('Calibración anual'); await rec.click({ tag: 'button', text: 'Crear orden' }); await rec.hold(1500); await search('');
  await nav('Mi trabajo'); await rec.waitText('Limpieza e inspección general');
  await note('En Mi trabajo aparecen las tres órdenes, sin asignar. Las de la balanza, crítica, van primero', { read: 3600 });
  await step('Abre la limpieza de la balanza con «Abrir»'); await openTask('Limpieza', 'BAL-01'); await rec.waitText('Procedimiento');
  await note('La orden muestra el procedimiento tal como era al crearla (versión 1 del plan)', { read: 3600 });
  await step('Elige el responsable y pulsa «Asignar»'); await rec.choose({ aria: 'Asignar responsable' }, 'Carlos Pérez'); await rec.click({ tag: 'button', text: 'Asignar' });
  await rec.waitText('Asignada'); await rec.hold(1600); await closeModal();
  await note('Lo mismo con la orden de la centrífuga'); await openRow('CEN-01', 'Abrir'); await rec.waitText('Procedimiento');
  await rec.choose({ aria: 'Asignar responsable' }, 'Carlos Pérez'); await rec.click({ tag: 'button', text: 'Asignar' }); await rec.waitText('Asignada'); await closeModal();
  await note('Y la de la calibración'); await openTask('Calibración', 'BAL-01'); await rec.waitText('Procedimiento');
  await rec.choose({ aria: 'Asignar responsable' }, 'Carlos Pérez'); await rec.click({ tag: 'button', text: 'Asignar' }); await rec.waitText('Asignada'); await closeModal(); await search('');
  await note('Si el correo está activo, Carlos recibe un aviso al instante', { read: 3200 });
  await logout();

  // =================== PARTE 2 ===================
  await chapter(9);
  await login(CARLOS, CARLOS.pass, ' (Carlos)'); await rec.waitText('Mis pendientes'); await rec.hold(1200);
  await note('El técnico ve solo lo suyo: Mis pendientes, Mis vencidas, Mis por validar, Mis bloqueadas', { read: 4200 });
  await step('Pulsa una tarjeta para filtrar'); await rec.click({ css: 'button', text: 'Mis vencidas' }); await rec.hold(1800);
  await step('Quita el filtro con «Solo vencidas»'); await rec.click({ tag: 'button', text: 'Solo vencidas' });
  await step('También se filtra por estado y se busca por equipo o tarea'); await rec.hold(2000);

  await chapter(10);
  await step('Busca su orden y pulsa «Abrir»'); await openTask('Limpieza', 'BAL-01'); await rec.waitText('Procedimiento'); await rec.hold(1800);
  await note('Lo primero: leer el procedimiento', { read: 2600 });
  await step('Pulsa «Iniciar / retomar trabajo»'); await rec.click({ text: 'Iniciar / retomar trabajo' }); await rec.waitText('En ejecución');
  await note('Más abajo está «Documentar ejecución». El botón de enviar se activa cuando hay una foto', { read: 3800 });
  await step('Adjunta una foto de cómo quedó el trabajo'); await rec.upload({ css: 'input[type=file]' }, ctx.photo);
  await rec.click({ tag: 'button', text: 'Adjuntar' }); await rec.waitText('Evidencia guardada'); await rec.hold(1600);
  await step('Anota los repuestos o insumos'); await rec.type({ field: 'Repuestos o insumos' }, 'Paño sin pelusa');
  await step('Resume el trabajo realizado'); await rec.type({ field: 'Trabajo realizado' }, 'Limpieza completa de la balanza y verificación visual del nivel.');
  await step('Y si quedó algo pendiente'); await rec.type({ field: 'Hallazgos pendientes' }, 'Vigilar un ruido leve al arrancar');
  await step('La lista de verificación: «Cumple»'); await rec.click({ tag: 'label', text: 'Cumple', exact: true, nth: 0 });
  await step('Un paso que no cumple'); await rec.click({ tag: 'label', text: 'No cumple', exact: true, nth: 1 });
  await step('Una medición: escribe el valor'); await rec.type({ aria: 'Temperatura de la sala' }, '22,5');
  await step('Pulsa «Enviar a revisión»'); await rec.click({ tag: 'button', text: 'Enviar a revisión' }); await rec.waitText('explica en la nota');
  await note('Mantis-IA avisa: si algo no cumple, hay que explicar por qué', { read: 3400 });
  await step('Escribe la nota del paso que no cumplió'); await rec.type({ aria: 'Nota del paso 2' }, 'Se escucha un ruido leve al arrancar el motor');
  await rec.click({ tag: 'button', text: 'Enviar a revisión' }); await rec.waitText('Por validar');
  await note('El trabajo quedó «Por validar»: ahora le toca al responsable', { read: 3400 });
  await closeModal();

  await chapter(11);
  await note('Llegó el certificado del laboratorio de calibración'); await openTask('Calibración', 'BAL-01'); await rec.waitText('Procedimiento');
  await step('Pulsa «Iniciar / retomar trabajo»'); await rec.click({ text: 'Iniciar / retomar trabajo' }); await rec.waitText('Certificado de calibración');
  await step('Adjunta el certificado en PDF'); await rec.upload({ css: 'input[type=file]' }, ctx.pdf);
  await rec.click({ tag: 'button', text: 'Adjuntar' }); await rec.waitText('Evidencia guardada'); await rec.hold(1200);
  await rec.type({ field: 'Ejecutor' }, 'Metrología Andina SAS');
  await rec.type({ field: 'Trabajo realizado' }, 'Calibración externa en 3 puntos. Certificado adjunto.');
  await rec.scrollBy(520); await note('El bloque «Certificado de calibración»', { read: 2400 });
  await step('Laboratorio que calibró y su acreditación'); await rec.type({ field: 'Laboratorio de calibración' }, 'Metrología Andina SAS'); await rec.type({ field: 'Acreditación del proveedor' }, 'ONAC 14-LAC-001');
  await step('Número y fecha del certificado'); await rec.type({ field: 'Número del certificado' }, 'CC-2026-118'); await rec.fill({ field: 'Fecha del certificado' }, daysAgo(1));
  await rec.scrollBy(300);
  await step('Primer punto: 10 g. Error, incertidumbre U y tolerancia, como dice el certificado');
  await rec.type({ aria: 'Nombre del punto 1' }, '10 g'); await rec.type({ aria: 'Valor nominal del punto 1' }, '10'); await rec.type({ aria: 'Error del punto 1' }, '0,0001'); await rec.type({ aria: 'Incertidumbre del punto 1' }, '0,0001'); await rec.type({ aria: 'Tolerancia del punto 1' }, '0,0005'); await rec.type({ aria: 'Unidad del punto 1' }, 'g');
  await note('Mantis-IA marca el punto como conforme en el acto', { read: 2800 });
  await step('«Añadir punto» para el siguiente'); await rec.click({ tag: 'button', text: 'Añadir punto' });
  await rec.type({ aria: 'Nombre del punto 2' }, '200 g'); await rec.type({ aria: 'Valor nominal del punto 2' }, '200'); await rec.type({ aria: 'Error del punto 2' }, '0,0004'); await rec.type({ aria: 'Incertidumbre del punto 2' }, '0,0002'); await rec.type({ aria: 'Tolerancia del punto 2' }, '0,0005'); await rec.type({ aria: 'Unidad del punto 2' }, 'g');
  await note('0,0004 + 0,0002 supera 0,0005: no conforme. El equipo saldría de servicio y habría que evaluar el impacto', { read: 4800 });
  await step('Revisando el certificado, el error de ese punto era 0,0002: se corrige'); await rec.type({ aria: 'Error del punto 2' }, '0,0002');
  await note('Ahora todo el resultado es conforme', { read: 2800 });
  await step('«¿Cómo decide Mantis si es conforme?» muestra la regla'); await rec.click({ css: 'summary', text: 'Cómo decide Mantis' }); await rec.hold(3400);
  await step('Pulsa «Enviar a revisión»'); await rec.click({ tag: 'button', text: 'Enviar a revisión' }); await rec.waitText('Resultado de la calibración'); await rec.hold(1800);
  await note('La calibración también espera la validación del responsable', { read: 3000 });
  await closeModal(); await search('');

  await chapter(12);
  await note('La segunda orden: la centrífuga. Falta una pieza'); await openRow('CEN-01', 'Abrir'); await rec.waitText('Procedimiento');
  await step('Escribe el motivo del bloqueo'); await rec.type({ aria: 'Motivo de bloqueo' }, 'Falta la tapa del rotor');
  await step('Pulsa «Marcar bloqueo»'); await rec.click({ tag: 'button', text: 'Marcar bloqueo' }); await rec.waitText('Bloqueada'); await rec.hold(1800);
  await note('El responsable lo verá en su tarjeta «Bloqueadas» con el motivo', { read: 3400 });
  await step('Cuando llega la pieza: «Iniciar / retomar trabajo»'); await rec.click({ text: 'Iniciar / retomar trabajo' }); await rec.waitText('En ejecución'); await rec.hold(1400);
  await closeModal();

  await chapter(13);
  await nav('Equipos'); await search('INC-01'); await verEquipo(); await rec.waitText('Registrar lectura');
  await step('El técnico también registra lecturas del contador'); await rec.click({ text: 'Registrar lectura' }); await rec.type({ field: 'Lectura actual' }, '815');
  await rec.click({ text: 'Guardar lectura' }); await rec.waitText('815');
  await note('Ahora reporta algo que notó en la centrífuga'); await search('CEN-01'); await verEquipo(); await rec.waitText('Reportar hallazgo');
  await step('«Reportar hallazgo»'); await rec.click({ text: 'Reportar hallazgo' }); await rec.waitText('Qué observaste');
  await rec.type({ field: 'Qué observaste' }, 'La tapa del rotor tiene una grieta pequeña en el borde', { speed: 20 });
  await step('Elige la prioridad'); await rec.choose({ field: 'Prioridad' }, 'Alta');
  await rec.click({ text: 'Registrar hallazgo' }); await rec.hold(1800);
  await note('El hallazgo queda como una orden nueva para que el responsable decida', { read: 3400 });

  await chapter(14);
  await step('Pulsa «Cambiar contraseña»'); await rec.click({ css: 'button', text: 'Cambiar contraseña' }); await rec.waitText('Contraseña actual');
  await rec.type({ field: 'Contraseña actual' }, CARLOS.pass); await rec.type({ field: 'Contraseña nueva' }, CARLOS.pass2); await rec.type({ field: 'Repite la contraseña nueva' }, CARLOS.pass2);
  await note('Al cambiarla se cierran las sesiones abiertas en otros equipos', { read: 3200 });
  await rec.click({ tag: 'button', text: 'Guardar contraseña' }); await rec.waitText('Contraseña actualizada'); await rec.hold(1500);
  await step('«Avisos por correo»: apágalos'); await rec.click({ tag: 'label', text: 'Avisos por correo' }); await rec.hold(1500);
  await step('Y vuelve a encenderlos'); await rec.click({ tag: 'label', text: 'Avisos por correo' }); await rec.hold(1200);

  await chapter(15);
  await rec.goto('/_telefono.html'); await rec.hold(1500);
  const ph = s => ({ ...s, frame: 'iframe' });
  await rec.waitFor("document.querySelector('iframe') && document.querySelector('iframe').contentDocument.body.innerText.includes('Mi trabajo')", 'celular'); await rec.hold(1400);
  await note('La misma aplicación, adaptada al celular: menú abajo y tarjetas grandes', { read: 3600 });
  await rec.click(ph({ css: 'nav button', text: 'Equipos' })); await rec.hold(1800);
  await rec.click(ph({ css: 'nav button', text: 'Mi trabajo' })); await rec.hold(1200);
  await step('Cada orden se abre con «Abrir»'); await rec.click(ph({ tag: 'button', text: 'Abrir', nth: 0 })); await rec.hold(2200);
  await rec.click(ph({ aria: 'Cerrar' })); await rec.hold(800);

  // =================== PARTE 3 ===================
  await chapter(16);
  await rec.goto('/product'); await rec.waitText('Mi trabajo'); await logout();
  await login(LAURA, LAURA.pass);
  await note('Laura tiene un trabajo por validar'); await rec.hold(800);
  await step('Pulsa la tarjeta «Por validar»'); await rec.click({ css: 'button', text: 'Por validar' }); await rec.hold(1400);
  await step('Abre la limpieza de la balanza'); await openTask('Limpieza', 'BAL-01'); await rec.waitText('Ejecución registrada');
  await note('Ve lo que hizo el técnico: resumen, resultados de la lista y evidencias', { read: 3800 });
  await rec.scrollBy(380); await rec.hold(2200); await rec.scrollBy(380); await rec.hold(2400);
  await step('El historial de la orden muestra quién hizo cada cosa'); await rec.click({ css: 'summary', text: 'Actividad y correcciones' }); await rec.hold(3200);
  await step('Algo falta: lo devuelve con un motivo claro'); await rec.type({ aria: 'Motivo de devolución' }, 'Falta indicar cuándo aparece el ruido: al arrancar o en marcha.');
  await rec.click({ tag: 'button', text: 'Devolver para corregir' }); await rec.waitText('En ejecución'); await rec.hold(1500); await closeModal(); await logout();

  await chapter(17);
  await login(CARLOS, CARLOS.pass2); await rec.waitText('Mis pendientes');
  await step('Su orden vuelve a «En ejecución»'); await openTask('Limpieza', 'BAL-01'); await rec.waitText('Procedimiento');
  await note('Arriba aparece el motivo de la devolución', { read: 3200 });
  await step('Corrige lo que faltaba'); await rec.type({ field: 'Trabajo realizado' }, 'Limpieza completa. El ruido leve aparece solo al arrancar el motor y desaparece en marcha.', { speed: 22 });
  await note('Lo que ya había anotado (lista, foto) se conserva', { read: 2800 });
  await rec.click({ tag: 'button', text: 'Enviar a revisión' }); await rec.waitText('Por validar'); await rec.hold(1600); await closeModal(); await logout();

  await chapter(18);
  await login(LAURA, LAURA.pass); await rec.click({ css: 'button', text: 'Por validar' });
  await openTask('Limpieza', 'BAL-01'); await rec.waitText('Ejecución registrada');
  await step('Todo en orden: «Validar ejecución y actualizar plan»'); await rec.click({ tag: 'button', text: 'Validar ejecución' }); await rec.waitText('Validada'); await rec.hold(2400);
  await note('Al validar, el plan se reprograma solo desde la fecha de ejecución', { read: 3400 }); await closeModal();
  await step('Ahora la calibración'); await openTask('Calibración', 'BAL-01'); await rec.waitText('Resultado de la calibración');
  await note('Certificado, proveedor, puntos medidos y la regla con la que se decidió', { read: 3800 });
  await rec.click({ tag: 'button', text: 'Validar ejecución' }); await rec.waitText('Validada'); await rec.hold(1800); await closeModal();
  await nav('Planificación'); await search('BAL-01'); await rec.hold(2400); await search('');
  await nav('Equipos'); await rec.hold(1400);
  await note('La balanza queda con «Calibración vigente» hasta la próxima', { read: 3400 });

  await chapter(19);
  await note('Ahora el responsable atiende el hallazgo de la tapa: lo ejecuta ella misma', { read: 3200 });
  await nav('Mi trabajo'); await rec.waitText('La tapa del rotor');
  await openRow('La tapa del rotor', 'Abrir');
  await rec.waitText('Procedimiento');
  await rec.choose({ aria: 'Asignar responsable' }, 'Laura Gómez'); await rec.click({ tag: 'button', text: 'Asignar' }); await rec.waitText('Asignada');
  await rec.click({ text: 'Iniciar / retomar trabajo' }); await rec.waitText('En ejecución');
  await rec.upload({ css: 'input[type=file]' }, ctx.photo); await rec.click({ tag: 'button', text: 'Adjuntar' }); await rec.waitText('Evidencia guardada');
  await rec.type({ field: 'Trabajo realizado' }, 'Se reemplazó la tapa del rotor por una nueva.');
  await rec.scrollBy(420); await note('Al cerrar un hallazgo, Mantis-IA pide registrar la falla', { read: 3200 });
  await step('El modo de falla'); await rec.choose({ field: 'Modo de falla' }, 'Desgaste o rotura de pieza');
  await step('La causa'); await rec.choose({ field: 'Causa' }, 'Falla de un componente');
  await step('Cuándo se detuvo y cuándo volvió a servicio'); await rec.fill({ field: 'El equipo se detuvo' }, `${daysAgo(2)}T09:00`); await rec.fill({ field: 'Volvió a servicio' }, `${daysAgo(1)}T16:30`);
  await note('Las horas paradas se calculan solas; con ellas salen el tiempo entre fallas y el de reparación', { read: 4000 });
  await rec.click({ tag: 'button', text: 'Enviar a revisión' }); await rec.waitText('Por validar');
  await note('Como Laura ejecutó esta orden, Mantis-IA no le deja validarla sin más', { read: 3800 });
  await step('Solo el Propietario puede hacerlo, dejando el motivo por escrito'); await rec.type({ aria: 'Motivo de la excepción' }, 'Laboratorio pequeño: no hay otra persona que valide');
  await rec.click({ tag: 'button', text: 'Validar como excepción' }); await rec.waitText('Validada'); await rec.hold(2600);
  await note('La excepción queda registrada en el historial de la orden', { read: 3200 }); await closeModal();

  await chapter(20);
  await nav('Historial'); await rec.waitText('Limpieza e inspección general'); await rec.hold(1800);
  await note('Aquí quedan los trabajos validados o cancelados', { read: 2800 });
  await step('«Exportar» descarga todo en un archivo CSV que se abre en Excel'); await rec.click({ text: 'Exportar' }); await rec.hold(2600);

  await chapter(21);
  await nav('Indicadores'); await rec.waitText('Terminados a tiempo'); await rec.hold(1800);
  await note('Las tarjetas se calculan solas con los datos reales', { read: 2800 });
  await step('Elige el período: 30 días, 90 días o 12 meses'); await rec.choose({ aria: 'Período de los indicadores' }, '90 días'); await rec.hold(1800);
  await hover({ css: 'article', text: 'Pendientes' }, 'Pendientes: trabajo por ejecutar o en ejecución');
  await hover({ css: 'article', text: 'Vencidos' }, 'Vencidos: pasaron su fecha límite o su meta de uso');
  await step('«¿Cómo se calcula?» explica la fórmula de cada número'); await rec.click({ within: { css: 'article', text: 'Terminados a tiempo' }, css: 'summary' }); await rec.hold(4200);
  await hover({ css: 'article', text: 'Trabajo acumulado' }, 'Trabajo acumulado: qué tan viejo es lo pendiente y si el trabajo crece');
  await hover({ css: 'article', text: 'Calibración al día' }, 'Calibración al día: equipos con la calibración vigente');
  await rec.scrollBy(620, 1400); await rec.hold(1200);
  await note('Confiabilidad: fallas, tiempo medio entre fallas, tiempo de reparación y disponibilidad', { read: 4200 });
  await note('Y los modos de falla y los equipos que más fallan', { read: 3200 }); await rec.scrollTop();
  await step('«Ver lista» abre exactamente esas órdenes'); await rec.click({ within: { css: 'article', text: 'Pendientes' }, tag: 'button', text: 'Ver lista' }); await rec.hold(2200);

  await chapter(22);
  await nav('Equipos'); await search('BAL-01'); await verEquipo(); await rec.waitText('Hoja de vida');
  await rec.eval('window.open = u => { location.href = u; }');
  await step('En la ficha: «Hoja de vida»'); await rec.click({ tag: 'button', text: 'Hoja de vida' }); await rec.waitText('Hoja de vida del equipo'); await rec.hold(1800);
  await note('Los datos del equipo, su criticidad y su estado de calibración', { read: 3000 }); await rec.scrollBy(460, 1400); await rec.hold(1800);
  await note('Sus planes de mantenimiento y calibración, con la versión vigente y el próximo vencimiento', { read: 3200 }); await rec.scrollBy(380, 1400); await rec.hold(1800);
  await note('Cada certificado de calibración con sus puntos medidos', { read: 3200 }); await rec.scrollBy(420, 1400); await rec.hold(1800);
  await note('Cada intervención: quién la ejecutó, quién la validó, con qué versión del plan', { read: 3800 }); await rec.scrollBy(460, 1400); await rec.hold(2400);
  await note('La lista de verificación respondida y las evidencias adjuntas', { read: 3400 }); await rec.scrollBy(500, 1600); await rec.hold(2400);
  await note('Se imprime o se guarda como PDF con el botón de arriba, en carta, oficio o A4', { read: 3400 }); await rec.scrollTop();

  await chapter(23);
  await rec.goto('/product'); await rec.waitText('Mi trabajo');
  await step('Pulsa «Reportes» en el menú'); await nav('Reportes'); await rec.waitText('Generar reporte');
  await note('Cinco reportes para una auditoría', { read: 2600 });
  await hover({ tag: 'label', text: 'Inventario de equipos' }, 'Inventario: el listado maestro de equipos');
  await hover({ tag: 'label', text: 'Programa de mantenimiento' }, 'Programa: lo que vence, mes a mes');
  await hover({ tag: 'label', text: 'Cumplimiento del período' }, 'Cumplimiento: trabajos a tiempo y tarde, con las fórmulas');
  await hover({ tag: 'label', text: 'Calibraciones y verificaciones' }, 'Calibraciones: certificados y estado de cada equipo');
  await hover({ tag: 'label', text: 'Fallas y confiabilidad' }, 'Fallas y confiabilidad: por modo, causa y equipo');
  await step('Elige el inventario y pulsa «Generar reporte»'); await rec.click({ tag: 'label', text: 'Inventario de equipos' }); await popupHere();
  await rec.click({ tag: 'button', text: 'Generar reporte' }); await rec.waitText('Listado de equipos'); await rec.hold(2200);
  await note('Cada equipo con su criticidad, disponibilidad, calibración y próximos vencimientos', { read: 4000 });
  await step('Elige el papel: carta, oficio o A4'); await rec.choose({ field: 'Papel' }, 'Oficio');
  await note('Al guardar como PDF, cada hoja lleva el laboratorio, la fecha y «Página X de Y»', { read: 3800 });
  await rec.goto('/product'); await rec.waitText('Mi trabajo'); await nav('Reportes'); await rec.waitText('Generar reporte');
  await step('Ahora el programa de los próximos 12 meses'); await rec.click({ tag: 'label', text: 'Programa de mantenimiento' }); await rec.choose({ field: 'Próximos' }, '12 meses'); await popupHere();
  await rec.click({ tag: 'button', text: 'Generar reporte' }); await rec.waitText('Trabajos programados'); await rec.hold(2000);
  await note('Lo vencido primero y luego cada mes, con las fechas proyectadas', { read: 3600 }); await rec.scrollBy(520, 1500); await rec.hold(2200);
  await rec.goto('/product'); await rec.waitText('Mi trabajo'); await nav('Reportes'); await rec.waitText('Generados recientemente');
  await rec.scrollBy(600, 1200); await note('Cada reporte generado queda registrado: quién, cuándo y con qué filtros', { read: 3600 });

  await chapter(24);
  await rec.goto('/product'); await rec.waitText('Mi trabajo');
  await step('«Equipo y accesos»: si alguien olvida su contraseña'); await rec.click({ css: 'button', text: 'Equipo y accesos' }); await rec.waitText('Generar invitación');
  await step('«Restablecer acceso» genera un código de un solo uso'); await rec.click({ tag: 'button', text: 'Restablecer acceso' }); await rec.waitText('Código para'); await rec.hold(2600);
  ctx.resetLink = await rec.eval("[...document.querySelectorAll('dialog[open] textarea[readonly]')].pop().value");
  await note('Se lo entregas a esa persona; vence en 1 hora y cierra sus sesiones abiertas', { read: 3600 });
  await note('Más abajo, los avisos por correo', { read: 1800 }); await rec.scrollBy(520, 1200); await rec.hold(2200);
  await step('«Preparar resumen de vencidos de hoy»'); await rec.click({ tag: 'button', text: 'Preparar resumen de vencidos' }); await rec.hold(2400);
  await step('«Enviar avisos en espera»'); await rec.click({ tag: 'button', text: 'Enviar avisos en espera' }); await rec.hold(3200);
  await note('Cuando el servicio de correo se active, los avisos salen solos', { read: 3400 }); await closeModal(); await logout();
  await note('La otra vía: «¿Olvidaste tu contraseña?» pide instrucciones por correo', { read: 3200 });
  await rec.click({ text: '¿Olvidaste tu contraseña?' }); await rec.waitText('¿Olvidaste tu contraseña?');
  await rec.type({ field: 'Correo electrónico' }, CARLOS.email); await rec.click({ tag: 'button', text: 'Enviar instrucciones' }); await rec.hold(3400);
  await note('Carlos abre el enlace que le entregó su responsable', { read: 3000 });
  await rec.goto(ctx.resetLink.replace(/^https?:\/\/[^/]+/, '')); await rec.waitText('Crea una contraseña nueva'); await rec.hold(1800);
  await step('El código ya viene escrito: elige una contraseña nueva'); await rec.type({ field: 'Contraseña nueva' }, CARLOS.pass3); await rec.type({ field: 'Repite la contraseña nueva' }, CARLOS.pass3);
  await rec.click({ tag: 'button', text: 'Guardar contraseña nueva' }); await rec.waitText('quedó actualizada'); await rec.hold(2400);
  await rec.click({ text: 'Ir a ingresar' }); await rec.hold(1500);

  await chapter(25);
  await rec.mute();
  await rec.card({ tyx: true, kicker: 'Organiza · Registra · Comprueba', title: 'Menos búsqueda.<br><em>Más control.</em>', subtitle: 'Mantis-IA · Gestión de mantenimiento' }, 6500);
}

export function writeDemoFiles(dir) {
  const csv = ['codigo,nombre,tipo,ubicacion,fabricante,modelo,serie', 'CEN-01,Centrífuga de mesa,Separación,Sala 2,Eppendorf,5702,SN-CEN-5702', 'PHM-01,pH-metro portátil,Medición,Sala 1,Hach,HQ11d,SN-PHM-1100', 'MIC-01,Microscopio óptico,Óptica,Sala 4,Olympus,CX23,SN-MIC-2300'].join('\r\n') + '\r\n';
  fs.mkdirSync(dir, { recursive: true });
  const csvPath = path.join(dir, 'equipos_demo.csv'); fs.writeFileSync(csvPath, '﻿' + csv);
  return { csv: csvPath };
}
