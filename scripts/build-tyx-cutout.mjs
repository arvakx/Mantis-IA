// Recorta a Tyx (imagen oficial) y lo deja SOLO, con fondo transparente, para usarlo libremente en la interfaz.
//
//   node scripts/build-tyx-cutout.mjs
//
// Entrada:  public/brand/tyx.png  (340 × 304, copia exacta de la imagen oficial; no se modifica)
// Salida:   public/brand/tyx-sin-fondo.png  (680 × 608, transparente)
//           outputs/tyx/vista-*.png         (vistas de comprobación sobre fondo blanco, claro y oscuro)
//
// No se redibuja ni se recolorea nada: solo se quitan el fondo azul noche, el halo violeta, el brillo del suelo y el
// texto de la imagen; los colores de Tyx se conservan tal cual. Los bordes se limpian para que no quede un ribete
// oscuro cuando se coloca sobre fondos claros.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const input = path.join(root, 'public', 'brand', 'tyx.png');
const output = path.join(root, 'public', 'brand', 'tyx-sin-fondo.png');
const debugDir = path.join(root, 'outputs', 'tyx');
fs.mkdirSync(debugDir, { recursive: true });

const { data: raw, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const rgb = i => [raw[i * 4], raw[i * 4 + 1], raw[i * 4 + 2]];
const idx = (x, y) => y * W + x;

// ---------- 1. Qué es Tyx ----------
const mask = new Uint8Array(W * H);
// Anillo violeta (halo): círculo centrado ≈ (166, 184), radio ≈ 160, solo su parte alta (más abajo se desvanece).
const RING = { cx: 166, cy: 184, r: 160, lowest: 175 };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const [r, g, b] = rgb(idx(x, y)); const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const V = mx / 255, S = mx ? (mx - mn) / mx : 0;
  const hue = mx === mn ? 0 : ((mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4) * 60 + 360) % 360;
  const bright = V >= 0.55 && S >= 0.18;                                    // lima, turquesa, azul, violeta, ojos
  const darkBody = b >= 70 && g >= 32 && b > g + 25 && r < 90;               // traje y patas azules oscuras
  const dist = Math.hypot(x - RING.cx, y - RING.cy);
  const onRing = y < RING.lowest && Math.abs(dist - RING.r) <= 8 && hue >= 212 && hue <= 292;
  const inText = y < 17;                                                     // «Organiza · Registra · Comprueba»
  if ((bright || darkBody) && !onRing && !inText && x < W - 4) mask[idx(x, y)] = 1;
}

// ---------- 2. Morfología sencilla ----------
const disk = rad => { const o = []; for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) if (dx * dx + dy * dy <= rad * rad + 0.5) o.push([dx, dy]); return o; };
const dilate = (m, rad) => { const k = disk(rad), out = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!m[idx(x, y)]) continue; for (const [dx, dy] of k) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) out[idx(xx, yy)] = 1; } } return out; };
const erode = (m, rad) => { const k = disk(rad), out = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let ok = 1; for (const [dx, dy] of k) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H || !m[idx(xx, yy)]) { ok = 0; break; } } out[idx(x, y)] = ok; } return out; };
const fillHoles = m => { // lo que no se alcanza desde el borde exterior es interior de Tyx
  const outside = new Uint8Array(W * H), stack = [];
  for (let x = 0; x < W; x++) { stack.push([x, 0], [x, H - 1]); } for (let y = 0; y < H; y++) { stack.push([0, y], [W - 1, y]); }
  while (stack.length) { const [x, y] = stack.pop(); if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = idx(x, y); if (outside[i] || m[i]) continue; outside[i] = 1; stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  return m.map((v, i) => (v || !outside[i] ? 1 : 0));
};
const components = m => { // componentes conectados (8 vecinos): lista de píxeles por componente
  const seen = new Uint8Array(W * H), comps = [];
  for (let s = 0; s < W * H; s++) { if (!m[s] || seen[s]) continue; const comp = [], st = [s]; seen[s] = 1; while (st.length) { const i = st.pop(); comp.push(i); const x = i % W, y = (i / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = idx(xx, yy); if (m[j] && !seen[j]) { seen[j] = 1; st.push(j); } } } comps.push(comp); }
  return comps.sort((a, b) => b.length - a.length);
};

let body = dilate(erode(dilate(mask, 3), 3), 0);              // cierra huecos finos (contornos oscuros entre piezas)
body = fillHoles(body);
const comps = components(body);
const main = comps[0];
const keep = new Uint8Array(W * H);
// Solo se conserva la figura principal y las piezas que realmente están pegadas a ella (antenas, garras).
// Lo que queda suelto (restos del halo violeta, puntos) se descarta.
const nearMain = dilate((() => { const m = new Uint8Array(W * H); main.forEach(i => { m[i] = 1; }); return m; })(), 4);
for (const comp of comps) {
  if (comp === main || (comp.length >= 24 && comp.some(i => nearMain[i]))) comp.forEach(i => { keep[i] = 1; });
}
// Quita 1 px del borde (donde el color se mezcla con el fondo oscuro) y mantiene los detalles finos
const core = erode(keep, 1);
const final = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) final[i] = core[i] || (keep[i] && !erode(keep, 1)[i] ? 0 : 0);
for (let i = 0; i < W * H; i++) final[i] = core[i];
// Recupera las puntas finas (antenas, garras) que la erosión se llevó, si eran brillantes de verdad
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = idx(x, y); if (keep[i] && !final[i]) { const [r, g, b] = rgb(i); if (Math.max(r, g, b) / 255 >= 0.75) final[i] = 1; } }

// ---------- 3. Colores sin contaminación del fondo ----------
// Los píxeles del borde y los transparentes toman el color del interior más cercano (así no se ve un ribete oscuro).
const inner = erode(final, 2);
const color = new Float32Array(W * H * 3).fill(-1), dist = new Int32Array(W * H).fill(-1), queue = [];
for (let i = 0; i < W * H; i++) if (inner[i]) { const [r, g, b] = rgb(i); color.set([r, g, b], i * 3); dist[i] = 0; queue.push(i); }
for (let q = 0; q < queue.length; q++) {
  const i = queue[q]; if (dist[i] >= 9) continue; const x = i % W, y = (i / W) | 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = idx(xx, yy); if (dist[j] >= 0) continue; dist[j] = dist[i] + 1; color.set(color.subarray(i * 3, i * 3 + 3), j * 3); queue.push(j); }
}
const rgba = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const inside = final[i] === 1;
  const c = inner[i] || dist[i] >= 0 ? [color[i * 3], color[i * 3 + 1], color[i * 3 + 2]] : rgb(i);
  rgba[i * 4] = inside && !inner[i] && dist[i] >= 0 ? c[0] : inner[i] ? rgb(i)[0] : c[0];
  rgba[i * 4 + 1] = inside && !inner[i] && dist[i] >= 0 ? c[1] : inner[i] ? rgb(i)[1] : c[1];
  rgba[i * 4 + 2] = inside && !inner[i] && dist[i] >= 0 ? c[2] : inner[i] ? rgb(i)[2] : c[2];
  rgba[i * 4 + 3] = inside ? 255 : 0;
}
// Ampliación ×4 con bordes suaves (la imagen oficial mide solo 340 × 304):
// - color: Lanczos y un enfoque suave para recuperar contraste en los detalles;
// - transparencia: se amplía, se desenfoca y se vuelve a «afilar» con una curva, así el borde queda liso (sin escalones)
//   pero nítido, como un contorno dibujado. El navegador luego la reduce al tamaño de pantalla, lo que la hace verse definida.
const S = 4;
const up = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).removeAlpha().resize(W * S, H * S, { kernel: 'lanczos3' }).sharpen({ sigma: 1.4, m1: 0.6, m2: 2.2 }).raw().toBuffer({ resolveWithObject: true });
const alphaOnly = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) alphaOnly[i] = rgba[i * 4 + 3];
const upA = await sharp(alphaOnly, { raw: { width: W, height: H, channels: 1 } }).resize(W * S, H * S, { kernel: 'cubic' }).blur(2.2).raw().toBuffer({ resolveWithObject: true });
const N = W * S * H * S, outBuf = Buffer.alloc(N * 4);
const curve = a => { const t = Math.min(1, Math.max(0, (a / 255 - 0.5) * 2.6 + 0.5)); return Math.round(255 * t * t * (3 - 2 * t)); };
for (let i = 0; i < N; i++) { outBuf[i * 4] = up.data[i * up.info.channels]; outBuf[i * 4 + 1] = up.data[i * up.info.channels + 1]; outBuf[i * 4 + 2] = up.data[i * up.info.channels + 2]; outBuf[i * 4 + 3] = curve(upA.data[i * upA.info.channels]); }
const cutout = sharp(outBuf, { raw: { width: W * S, height: H * S, channels: 4 } });
await cutout.clone().trim({ threshold: 2 }).png({ compressionLevel: 9 }).toFile(output);

// ---------- 4. Vistas de comprobación ----------
const meta = await sharp(output).metadata();
for (const [name, bg] of [['blanco', '#ffffff'], ['claro', '#f4f7fb'], ['oscuro', '#07172e']]) {
  const pad = 60, w = meta.width + pad * 2, h = meta.height + pad * 2;
  await sharp({ create: { width: w, height: h, channels: 4, background: bg } }).composite([{ input: output, left: pad, top: pad }]).png().toFile(path.join(debugDir, `vista-${name}.png`));
}
console.log(`Tyx sin fondo: ${meta.width} × ${meta.height} → ${path.relative(root, output)}`);

// Versión liviana para la web (≈100 KB en lugar de ≈900 KB), misma imagen.
await sharp(output).webp({ quality: 92, alphaQuality: 100, effort: 6, smartSubsample: true }).toFile(output.replace(/\.png$/, '.webp'));
