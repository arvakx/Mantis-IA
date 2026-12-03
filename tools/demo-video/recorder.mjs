// Grabador automático: controla Edge sin pantalla por el protocolo de depuración (CDP), graba la página como video
// (cuadros de 1920×1080) y ofrece acciones sencillas: ir, clic, escribir, elegir, subir archivo, mostrar texto, etc.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { OVERLAY } from './overlay.mjs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
export const FFMPEG = 'C:\\Users\\gabri\\Documents\\ChatGPT\\Mantis-IA\\outputs\\feria-tools\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v7.1.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const VIEW = { width: 1536, height: 864, scale: 1.25 }; // 1536×864 a 1.25× = 1920×1080 reales

export class Recorder {
  constructor({ base, out, fast = false, port = 9333 }) {
    this.base = base; this.out = out; this.fast = fast; this.port = port;
    this.id = 0; this.pending = new Map(); this.listeners = new Map();
    this.frames = []; this.captions = []; this.chapters = []; this.writes = [];
    this.paused = true; this.clock0 = 0; this.shift = 0; this.lastT = 0; this.inflight = 0;
    // Los cuadros van FUERA del proyecto: miles de archivos nuevos dentro de la carpeta saturan al servidor de desarrollo, que la vigila.
    this.frameDir = path.join(os.tmpdir(), 'mantis-video-cuadros'); this.debugDir = path.join(out, 'debug');
  }

  // ---------- Navegador y protocolo ----------
  async start() {
    fs.rmSync(this.frameDir, { recursive: true, force: true }); fs.mkdirSync(this.frameDir, { recursive: true }); fs.mkdirSync(this.debugDir, { recursive: true });
    this.profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mantis-edge-'));
    this.downloads = path.join(this.out, 'descargas'); fs.mkdirSync(this.downloads, { recursive: true });
    this.proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${this.port}`, `--user-data-dir=${this.profile}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--force-color-profile=srgb', '--force-device-scale-factor=1.25', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--window-size=${VIEW.width},${VIEW.height}`, 'about:blank'], { stdio: 'ignore' });
    let list = null;
    for (let i = 0; i < 60 && !list; i++) { await sleep(250); try { list = await (await fetch(`http://127.0.0.1:${this.port}/json/list`)).json(); } catch {} }
    const page = list?.find(t => t.type === 'page'); if (!page) throw new Error('No se pudo abrir Edge sin pantalla.');
    this.ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) { const { res, rej } = this.pending.get(m.id); this.pending.delete(m.id); if (m.error) rej(new Error(m.error.message)); else res(m.result); }
      else if (m.method) (this.listeners.get(m.method) ?? []).forEach(fn => fn(m.params));
    };
    // Solicitudes en curso por identificador: una redirección repite el mismo id y no debe contarse dos veces.
    // Las conexiones que no terminan nunca (avisos del servidor de desarrollo) no cuentan.
    this.open = new Map();
    const refresh = () => { const now = Date.now(); for (const [id, t] of this.open) if (now - t > 8000) this.open.delete(id); this.inflight = this.open.size; };
    this.on('Network.requestWillBeSent', p => { if (p.type !== 'EventSource' && p.type !== 'WebSocket') this.open.set(p.requestId, Date.now()); refresh(); });
    this.on('Network.loadingFinished', p => { this.open.delete(p.requestId); refresh(); });
    this.on('Network.loadingFailed', p => { this.open.delete(p.requestId); refresh(); });
    this.on('Page.screencastFrame', p => this.onFrame(p));
    this.on('Page.javascriptDialogOpening', () => this.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}));
    for (const d of ['Page', 'Runtime', 'Network', 'DOM']) await this.send(`${d}.enable`);
    await this.send('Emulation.setDeviceMetricsOverride', { width: VIEW.width, height: VIEW.height, deviceScaleFactor: VIEW.scale, mobile: false });
    await this.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: this.downloads }).catch(() => {});
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: OVERLAY });
  }
  on(method, fn) { this.listeners.set(method, [...(this.listeners.get(method) ?? []), fn]); }
  send(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((res, rej) => this.pending.set(id, { res, rej })); }
  async stop() { try { this.ws?.close(); } catch {} this.proc?.kill(); await sleep(400); if (this.profile) fs.rmSync(this.profile, { recursive: true, force: true }); }
  async eval(expression) { const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'Error en la página'); return r.result.value; }

  // ---------- Grabación ----------
  async onFrame(p) {
    this.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
    if (this.paused) return;
    const now = performance.now(); if (!this.clock0) this.clock0 = now;
    let t = now - this.clock0 - this.shift; if (t < this.lastT) t = this.lastT;
    const file = path.join(this.frameDir, `f${String(this.frames.length).padStart(6, '0')}.jpg`);
    this.frames.push({ file, t }); this.lastT = t;
    this.writes.push(fs.promises.writeFile(file, Buffer.from(p.data, 'base64')));
  }
  async record() { this.paused = false; await this.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 }); }
  // Pausa: lo que ocurra mientras tanto no entra al video (por ejemplo, preparar datos en segundo plano).
  pause() { this.paused = true; this.pauseAt = performance.now(); }
  resume() { if (this.pauseAt) { this.shift += performance.now() - this.pauseAt + 0; this.pauseAt = 0; } this.paused = false; }
  get now() { return this.clock0 ? performance.now() - this.clock0 - this.shift : 0; }
  async finish() { await this.send('Page.stopScreencast').catch(() => {}); await Promise.all(this.writes); }

  // ---------- Esperas ----------
  async wait(ms) { await sleep(this.fast ? Math.min(ms, 120) : ms); }
  async hold(ms) { await sleep(this.fast ? 60 : ms); }
  async settle(min = 500) {
    const t0 = Date.now(); let quiet = 0;
    while (Date.now() - t0 < 9000) {
      const now = Date.now(); for (const [id, t] of this.open) if (now - t > 8000) this.open.delete(id); this.inflight = this.open.size;
      quiet = this.inflight === 0 ? quiet + 100 : 0; if (quiet >= min) break; await sleep(100);
    }
    if (Date.now() - t0 >= 9000) this.slowSettles = (this.slowSettles ?? 0) + 1;
    await sleep(this.fast ? 80 : 250);
  }
  async waitFor(expr, label, timeout = 25000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) { try { if (await this.eval(expr)) return; } catch {} await sleep(150); }
    await this.snap(`espera-${label}`); throw new Error(`Se agotó la espera: ${label}`);
  }
  async waitText(text, timeout) { await this.waitFor(`document.body && document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`, `texto «${text}»`, timeout); }
  async snap(name) { try { const r = await this.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(this.debugDir, `${name.replace(/[^\wáéíóúñ-]+/gi, '_')}.png`), Buffer.from(r.data, 'base64')); } catch {} }

  // ---------- Acciones ----------
  async goto(url) { await this.send('Page.navigate', { url: url.startsWith('http') ? url : this.base + url }); await sleep(400); await this.waitFor("document.readyState === 'complete'", 'carga'); await this.settle(); }
  async locate(spec, scroll = true) {
    const mode = scroll ? (this.fast ? 'instant' : 'smooth') : false;
    let loc = null; const t0 = Date.now();
    while (Date.now() - t0 < 9000) {
      loc = await this.eval(`window.__demo.locate(${JSON.stringify(spec)}, ${JSON.stringify(mode)})`);
      if (loc) break; await sleep(200);
    }
    if (!loc) { await this.snap(`no-encontrado-${JSON.stringify(spec)}`); throw new Error(`No encontré en pantalla: ${JSON.stringify(spec)}`); }
    if (scroll && !this.fast) { await sleep(650); loc = await this.eval(`window.__demo.locate(${JSON.stringify(spec)}, false)`) ?? loc; }
    return loc;
  }
  async moveTo(loc, ms = 750) { await this.eval(`window.__demo.move(${loc.x + loc.w / 2}, ${loc.y + loc.h / 2}, ${this.fast ? 0 : ms})`); }
  async click(spec, { after = 350, ring = true } = {}) {
    const loc = await this.locate(spec);
    if (ring) await this.eval(`window.__demo.ring(${JSON.stringify(loc)})`);
    await this.moveTo(loc);
    await this.hold(380);
    const x = loc.x + loc.w / 2, y = loc.y + loc.h / 2;
    await this.eval('window.__demo.ripple()');
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await this.hold(250); await this.eval('window.__demo.ring(null)').catch(() => {});
    await this.settle(after);
  }
  async type(spec, text, { speed = 38, clear = true } = {}) {
    const loc = await this.locate(spec);
    await this.eval(`window.__demo.ring(${JSON.stringify(loc)})`); await this.moveTo(loc); await this.hold(250);
    const x = loc.x + loc.w / 2, y = loc.y + loc.h / 2;
    await this.eval('window.__demo.ripple()');
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    if (clear) await this.eval(`window.__demo.setValue(${JSON.stringify(spec)}, '')`);
    if (!text) { /* solo se vació el campo */ }
    else if (this.fast) await this.send('Input.insertText', { text });
    else for (const ch of text) { await this.send('Input.insertText', { text: ch }); await sleep(ch === ' ' ? speed * 1.6 : speed); }
    await this.hold(260); await this.eval('window.__demo.ring(null)');
  }
  async key(key) { const code = key === 'Enter' ? 'Enter' : key; await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: key === 'Enter' ? 13 : 0 }); await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code }); }
  async choose(spec, value) {
    const loc = await this.locate(spec);
    await this.eval(`window.__demo.ring(${JSON.stringify(loc)})`); await this.moveTo(loc); await this.hold(350);
    await this.eval('window.__demo.ripple()');
    const ok = await this.eval(`window.__demo.setValue(${JSON.stringify(spec)}, ${JSON.stringify(value)})`);
    if (!ok) { await this.snap('choose-fallo'); throw new Error(`No pude elegir «${value}» en ${JSON.stringify(spec)}`); }
    await this.hold(900); await this.eval('window.__demo.ring(null)'); await this.settle(200);
  }
  async fill(spec, value) { // pone un valor directamente (fechas, números) y lo muestra resaltado
    const loc = await this.locate(spec);
    await this.eval(`window.__demo.ring(${JSON.stringify(loc)})`); await this.moveTo(loc); await this.hold(300);
    await this.eval('window.__demo.ripple()');
    await this.eval(`window.__demo.setValue(${JSON.stringify(spec)}, ${JSON.stringify(value)})`);
    await this.hold(700); await this.eval('window.__demo.ring(null)');
  }
  async upload(spec, files) {
    const doc = await this.send('DOM.getDocument', { depth: 1 });
    const sel = spec.css ?? `input[type=file]`;
    const r = await this.send('DOM.querySelectorAll', { nodeId: doc.root.nodeId, selector: sel });
    if (!r.nodeIds.length) throw new Error(`No encontré ${sel}`);
    // el campo de archivo visible dentro de la ventana abierta, si la hay
    let nodeId = r.nodeIds.at(-1);
    const open = await this.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: 'dialog[open] input[type=file]' }); if (open.nodeId) nodeId = open.nodeId;
    await this.send('DOM.setFileInputFiles', { nodeId, files: Array.isArray(files) ? files : [files] });
    await this.hold(500);
  }
  async scrollBy(px, ms = 900) {
    await this.eval(`(async()=>{const d=document.querySelector('dialog[open]');const el=d&&d.scrollHeight>d.clientHeight?d:document.scrollingElement;const y0=el.scrollTop,t0=performance.now();await new Promise(r=>{const f=n=>{const k=Math.min(1,(n-t0)/${this.fast ? 1 : ms});el.scrollTop=y0+${px}*(k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2);k<1?requestAnimationFrame(f):r();};requestAnimationFrame(f);});})()`);
  }
  async scrollTop() { await this.eval("document.scrollingElement.scrollTo({top:0});(document.querySelector('dialog[open]')||{}).scrollTop=0;true"); await this.hold(300); }

  // ---------- Textos y títulos ----------
  async say(text, { step = '', read = null } = {}) {
    await this.eval(`window.__demo.caption(${JSON.stringify(text)}, ${JSON.stringify(String(step))})`);
    this.captions.push({ t: this.now, text, step });
    await this.hold(read ?? Math.max(1900, Math.min(6500, 700 + text.length * 48)));
  }
  async mute() { await this.eval("window.__demo.caption('', '')"); this.captions.push({ t: this.now, text: '', step: '' }); }
  async chip(text) { await this.eval(`window.__demo.chip(${JSON.stringify(text)})`); }
  async card(opts, hold = 3200) {
    this.chapters.push({ t: this.now, title: opts.title.replace(/<[^>]+>/g, ''), kicker: opts.kicker ?? '' });
    await this.eval('window.__demo.caption("","")'); await this.eval(`window.__demo.card(${JSON.stringify(opts)}, true)`);
    await this.hold(hold); await this.eval('window.__demo.card({}, false)');
  }
  async banner(text, ms = 3000) { await this.eval(`window.__demo.banner(${JSON.stringify(text)}, 'Aviso de Mantis-IA')`); await this.hold(ms); }
  async text() { return this.eval('window.__demo.text()'); }

  // ---------- Video ----------
  encode(outFile) {
    const total = this.frames.length ? this.frames.at(-1).t + 1500 : 0;
    const lines = []; this.frames.forEach((f, i) => { const next = this.frames[i + 1]?.t ?? total; lines.push(`file '${f.file.replace(/\\/g, '/')}'`, `duration ${Math.max(0.001, Math.min(12, (next - f.t) / 1000)).toFixed(4)}`); });
    lines.push(`file '${this.frames.at(-1).file.replace(/\\/g, '/')}'`);
    const list = path.join(this.out, 'cuadros.txt'); fs.writeFileSync(list, lines.join('\n'));
    const r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-movflags', '+faststart', '-an', outFile], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`ffmpeg falló: ${r.stderr}`);
    return total / 1000;
  }
}
