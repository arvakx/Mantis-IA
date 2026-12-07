// Prepara a Tyx en alta resolución, solo y con fondo transparente, para la interfaz.
//
//   node scripts/build-tyx-cutout.mjs
//
// Entrada:  public/brand/tyx-original-hd.webp  (1448 × 1086, original de Tyx ya sin fondo; no se modifica)
// Salida:   public/brand/tyx-sin-fondo.png y .webp  (recortados al contorno de Tyx)
//           outputs/tyx/vista-*.png                 (vistas de comprobación sobre fondo blanco, claro y oscuro)
//
// No se redibuja ni se recolorea nada. Solo se quitan las manchas casi invisibles que dejó el quitafondos alrededor de
// la figura (puntos semitransparentes sueltos) y se recorta el lienzo al contorno. Los bordes suaves se conservan.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const input = path.join(root, 'public', 'brand', 'tyx-original-hd.webp');
const output = path.join(root, 'public', 'brand', 'tyx-sin-fondo.png');
const debugDir = path.join(root, 'outputs', 'tyx');
fs.mkdirSync(debugDir, { recursive: true });

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
const idx = (x, y) => y * W + x;

// 1. La figura: píxeles con opacidad media o alta.
const solid = new Uint8Array(N);
for (let i = 0; i < N; i++) solid[i] = data[i * 4 + 3] >= 110 ? 1 : 0;

// 2. Componentes conectados (8 vecinos). Se conserva la figura principal y las piezas grandes pegadas a ella
//    (puntas de antenas, garras). Los puntos sueltos del fondo se descartan.
const label = new Int32Array(N).fill(-1); const sizes = [];
for (let s = 0; s < N; s++) {
  if (!solid[s] || label[s] >= 0) continue;
  const id = sizes.length; let size = 0; const stack = [s]; label[s] = id;
  while (stack.length) {
    const i = stack.pop(); size++;
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const j = idx(xx, yy); if (solid[j] && label[j] < 0) { label[j] = id; stack.push(j); }
    }
  }
  sizes.push(size);
}
const main = sizes.indexOf(Math.max(...sizes));
// Distancia (en píxeles, aproximada) a la figura principal: para aceptar piezas cercanas y el borde suave.
const dist = new Int32Array(N).fill(1e9); const queue = [];
for (let i = 0; i < N; i++) if (label[i] === main) { dist[i] = 0; queue.push(i); }
for (let q = 0; q < queue.length; q++) {
  const i = queue[q]; if (dist[i] >= 12) continue; const x = i % W, y = (i / W) | 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const j = idx(xx, yy); if (dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; queue.push(j); }
  }
}
const keepLabel = new Set([main]);
for (let i = 0; i < N; i++) if (label[i] >= 0 && label[i] !== main && dist[i] <= 6 && sizes[label[i]] >= 40) keepLabel.add(label[i]);
const keep = new Uint8Array(N);
for (let i = 0; i < N; i++) if (keepLabel.has(label[i])) keep[i] = 1;
// Distancia a lo conservado: el borde suave (transparencia parcial) se respeta hasta 3 px fuera de la figura.
const near = new Int32Array(N).fill(1e9); const q2 = [];
for (let i = 0; i < N; i++) if (keep[i]) { near[i] = 0; q2.push(i); }
for (let q = 0; q < q2.length; q++) {
  const i = q2[q]; if (near[i] >= 3) continue; const x = i % W, y = (i / W) | 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const j = idx(xx, yy); if (near[j] > near[i] + 1) { near[j] = near[i] + 1; q2.push(j); }
  }
}

const out = Buffer.from(data);
let removed = 0;
for (let i = 0; i < N; i++) {
  if (near[i] <= 3) { if (keep[i] && out[i * 4 + 3] >= 250) out[i * 4 + 3] = 255; continue; }
  if (out[i * 4 + 3] > 0) removed++;
  out[i * 4] = 0; out[i * 4 + 1] = 0; out[i * 4 + 2] = 0; out[i * 4 + 3] = 0;
}

await sharp(out, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).png({ compressionLevel: 9 }).toFile(output);
await sharp(output).webp({ quality: 92, alphaQuality: 100, effort: 6, smartSubsample: true }).toFile(output.replace(/\.png$/, '.webp'));

const meta = await sharp(output).metadata();
for (const [name, bg] of [['blanco', '#ffffff'], ['claro', '#f4f7fb'], ['oscuro', '#07172e']]) {
  const pad = 40;
  await sharp({ create: { width: meta.width + pad * 2, height: meta.height + pad * 2, channels: 4, background: bg } })
    .composite([{ input: output, left: pad, top: pad }]).png().toFile(path.join(debugDir, `vista-${name}.png`));
}
console.log(`Tyx sin fondo: ${meta.width} × ${meta.height} → ${path.relative(root, output)} (manchas quitadas: ${removed} píxeles)`);
