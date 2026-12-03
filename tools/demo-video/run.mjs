// Graba el video de presentación del MVP de Mantis-IA.
//
//   npm run dev -- --port 5185            (servidor local en marcha, con las migraciones aplicadas)
//   node tools/demo-video/run.mjs --fast  ensayo rápido: recorre todo el guion sin grabar, para detectar fallas
//   node tools/demo-video/run.mjs         grabación final (≈ 30 minutos) → outputs/video-demo/
//
// Genera: el video (.mp4, sin voz), los subtítulos de pantalla (.srt), la lista de capítulos con su minutaje y el guion
// de narración sugerido. Borra y vuelve a crear las cuentas de demostración (@labensayos.test) de la base LOCAL.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Recorder } from './recorder.mjs';
import { CHAPTERS, story, writeDemoFiles, CARLOS, LAURA } from './story.mjs';
import { tempDir, writeConfig } from '../../scripts/drill/common.mjs';

const root = path.resolve(import.meta.dirname, '..', '..');
const fast = process.argv.includes('--fast');
const base = 'http://localhost:5185';
const out = path.join(root, 'outputs', 'video-demo', fast ? 'ensayo' : 'final');
fs.mkdirSync(out, { recursive: true });
const phoneFile = path.join(root, 'public', '_telefono.html');

const fmt = ms => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60); return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const srtTime = ms => { const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, x = Math.floor(ms % 1000); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(x).padStart(3, '0')}`; };

function resetDemoData() {
  const dir = tempDir('mantis-demo-'); const config = writeConfig(dir);
  const bin = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
  const sql = "DELETE FROM invitations WHERE organization_id IN (SELECT id FROM organizations WHERE name='Universidad Aliada'); DELETE FROM organizations WHERE name='Universidad Aliada'; DELETE FROM users WHERE email LIKE '%@labensayos.test'; DELETE FROM auth_accounts WHERE email LIKE '%@labensayos.test'";
  execFileSync(process.execPath, [bin, 'd1', 'execute', 'DB', '--local', '--config', config, '--persist-to', path.join(root, '.wrangler', 'state'), '--command', sql], { cwd: root, stdio: 'ignore' });
  fs.rmSync(dir, { recursive: true, force: true });
}

function writePhonePage() {
  fs.writeFileSync(phoneFile, `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Mantis-IA en el celular</title><style>
:root{--font-body:'Segoe UI',sans-serif;--font-display:'Segoe UI',sans-serif;--font-tech:Consolas,monospace}
html,body{margin:0;height:100%;overflow:hidden;color:#eaf1ff;font-family:'Segoe UI',sans-serif;background:radial-gradient(circle at 82% 88%,rgba(112,81,255,.36),transparent 42%),radial-gradient(circle at 8% 6%,rgba(53,222,199,.16),transparent 36%),#07172e}
.stage{display:grid;grid-template-columns:1fr 430px 1fr;align-items:center;height:100vh;padding:0 70px;gap:50px}
.copy h1{font-size:62px;line-height:1.05;margin:0 0 14px;letter-spacing:-.02em}.copy h1 em{font-style:normal;color:#c7ff4a}
.copy p{font-size:26px;line-height:1.4;color:#b7c5d9;max-width:520px;margin:0}
.phone{position:relative;width:430px;height:820px;box-sizing:border-box;padding:16px;border-radius:58px;background:#0b1d38;border:3px solid #284b78;box-shadow:0 40px 100px rgba(0,0,0,.55)}
.phone:before{content:'';position:absolute;top:16px;left:50%;width:130px;height:28px;margin-left:-65px;border-radius:0 0 20px 20px;background:#0b1d38;z-index:2}
iframe{width:100%;height:100%;border:0;border-radius:44px;background:#f4f7fb}
</style></head><body><div class="stage"><div class="copy"><h1>Mantis-IA<br><em>en tu celular</em></h1><p>La misma información, adaptada a la pantalla pequeña.</p></div><div class="phone"><iframe src="/product"></iframe></div><div></div></div></body></html>`);
}

const rec = new Recorder({ base, out, fast });
let ok = false;
try {
  const up = await fetch(`${base}/login`).then(r => r.status).catch(() => 0);
  if (up !== 200) throw new Error('El servidor local no responde en http://localhost:5185. Arráncalo con: npm run dev -- --port 5185');
  console.log('Preparando datos de demostración…');
  resetDemoData(); writePhonePage();
  // Calentamiento: el servidor de desarrollo compila cada ruta la primera vez que se visita; así no se nota en el video.
  console.log('Calentando el servidor…');
  const hit = (p, init = {}) => fetch(`${base}${p}`, { redirect: 'manual', ...init, headers: { origin: base, 'content-type': 'application/json', ...init.headers } }).then(r => r.text()).catch(() => '');
  for (const p of ['/login', '/registro', '/recuperar', '/restablecer?token=x', '/product', '/product/hoja?asset=x', '/_telefono.html', '/esta-pagina-no-existe', '/api/product/workspace', '/api/product/workspace?view=plans', '/api/product/workspace?indicators=1', '/api/product/workspace?lifesheet=x', '/api/product/workspace?notifications=1', '/api/product/evidence?order=x', '/product/reportes?report=inventory', '/api/product/workspace?reportOptions=1', '/api/product/workspace?report=inventory', '/api/product/workspace?report=schedule']) await hit(p);
  for (const p of ['/api/product/workspace', '/api/product/evidence', '/api/product/notifications', '/api/auth/login', '/api/auth/register', '/api/auth/logout', '/api/auth/forgot', '/api/auth/reset', '/api/auth/password']) await hit(p, { method: 'POST', body: '{}' });
  const files = writeDemoFiles(out);
  // Certificado de calibración de ejemplo (PDF mínimo) para el capítulo de calibración.
  const pdf = path.join(out, 'certificado-calibracion-CC-2026-118.pdf');
  fs.writeFileSync(pdf, ['%PDF-1.4', '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj', '2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj', 'trailer<</Root 1 0 R>>', '%%EOF', ''].join('\n'));
  const ctx = { ...files, pdf, photo: path.join(root, 'public', 'mantis-industrial-hero.png') };

  await rec.start();
  await rec.goto('/login');
  if (!fast) await rec.record();
  const t0 = Date.now();
  await story(rec, ctx);
  await rec.hold(1200);
  console.log(`Guion recorrido en ${((Date.now() - t0) / 1000 / 60).toFixed(1)} min (esperas largas: ${rec.slowSettles ?? 0})`);
  if (!fast) {
    await rec.finish();
    console.log(`Cuadros grabados: ${rec.frames.length}. Codificando video…`);
    const secs = rec.encode(path.join(out, 'Mantis-IA_demo_MVP_sin_voz.mp4'));

    // Subtítulos de pantalla (los textos que aparecen en el video)
    const caps = rec.captions.filter(c => c.text);
    const srt = caps.map((c, i) => { const idx = rec.captions.indexOf(c); const end = rec.captions[idx + 1]?.t ?? c.t + 3000; return `${i + 1}\n${srtTime(c.t)} --> ${srtTime(Math.min(end, c.t + 9000))}\n${c.step ? `${c.step}. ` : ''}${c.text}\n`; }).join('\n');
    fs.writeFileSync(path.join(out, 'subtitulos_en_pantalla.srt'), srt);

    // Capítulos y guion de narración
    const chapters = rec.chapters.filter(c => c.kicker.startsWith('Capítulo'));
    const lines = ['# Guion de narración — Mantis-IA, presentación del MVP', '', `Duración del video: **${fmt(secs * 1000)}**. El video no tiene voz: este guion sigue el minutaje real, capítulo por capítulo.`, 'Los textos «en pantalla» ya aparecen escritos en el video; la narración puede complementarlos con tus palabras.', ''];
    const chaptersTxt = [];
    chapters.forEach((c, i) => {
      const meta = CHAPTERS[i]; const end = chapters[i + 1]?.t ?? secs * 1000;
      chaptersTxt.push(`${fmt(c.t)}  Capítulo ${meta.n}. ${meta.title}`);
      lines.push(`## ${fmt(c.t)} – ${fmt(end)} · Capítulo ${meta.n}: ${meta.title}`, '', `**Narración sugerida:** ${meta.voz}`, '', '**Qué aparece en pantalla:**');
      caps.filter(x => x.t >= c.t && x.t < end).forEach(x => lines.push(`- ${fmt(x.t)} ${x.step ? `(paso ${x.step}) ` : ''}${x.text}`));
      lines.push('');
    });
    fs.writeFileSync(path.join(out, 'guion_narracion.md'), lines.join('\n'));
    fs.writeFileSync(path.join(out, 'capitulos.txt'), chaptersTxt.join('\n') + '\n');
    console.log(`Video: ${fmt(secs * 1000)} → ${path.join(out, 'Mantis-IA_demo_MVP_sin_voz.mp4')}`);
    if (!process.argv.includes('--keep-frames')) fs.rmSync(rec.frameDir, { recursive: true, force: true });
  }
  ok = true;
} catch (e) {
  console.error('FALLÓ:', e.message); await rec.snap('error-final').catch(() => {}); process.exitCode = 1;
} finally {
  await rec.stop(); fs.rmSync(phoneFile, { force: true });
}
console.log(ok ? 'Listo.' : 'Terminó con errores: revisa outputs/video-demo/*/debug.');
// Referencias para que no se marquen como no usadas
void CARLOS; void LAURA;
