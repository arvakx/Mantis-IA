// Prueba corta del motor de grabación (10 s): abre el ingreso, muestra un título, resalta y hace clic.
import path from 'node:path';
import fs from 'node:fs';
import { Recorder } from './recorder.mjs';

const out = path.resolve(import.meta.dirname, '..', '..', 'outputs', 'video-demo', 'prueba');
fs.mkdirSync(out, { recursive: true });
const rec = new Recorder({ base: 'http://localhost:5185', out });
try {
  await rec.start();
  await rec.goto('/login');
  await rec.record();
  await rec.chip('Prueba del motor');
  await rec.card({ kicker: 'Capítulo 1', title: 'Entrar a <em>Mantis-IA</em>', subtitle: 'Así se ve un título de capítulo', dots: [1, 0, 0] }, 1800);
  await rec.say('Escribe tu correo y tu contraseña', { step: 1 });
  await rec.type({ field: 'Correo electrónico' }, 'carlos.perez@laboratorio.test');
  await rec.click({ text: '¿Olvidaste tu contraseña?' });
  await rec.say('Esta es la pantalla para recuperar tu acceso', { step: 2 });
  await rec.hold(1500);
  await rec.snap('prueba-final');
  await rec.finish();
  const secs = rec.encode(path.join(out, 'prueba.mp4'));
  console.log(`Video de prueba: ${(secs).toFixed(1)} s, ${rec.frames.length} cuadros`);
} catch (e) { console.error('FALLÓ:', e.message); await rec.snap('error').catch(() => {}); process.exitCode = 1; }
finally { await rec.stop(); }
