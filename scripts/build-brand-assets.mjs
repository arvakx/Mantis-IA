// Genera los archivos de marca de public/brand a partir de los originales de la identidad (sin redibujar nada).
//
//   node scripts/build-brand-assets.mjs <carpeta con Mantis_simbolo_original.png y Tyx_referencia_oficial.png>
//
// - El símbolo y Tyx se copian TAL CUAL (el dossier pide conservar degradado, proporciones y resolución).
// - Los tamaños pequeños del símbolo (favicon, íconos) son solo reducciones del original.
// - La imagen para compartir en redes (1200×630) compone el símbolo y Tyx sobre azul noche con la paleta de marca.
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const source = process.argv[2];
if (!source) throw new Error('Indica la carpeta con los originales de la identidad.');
const out = path.resolve(import.meta.dirname, '..', 'public', 'brand');
fs.mkdirSync(out, { recursive: true });
const symbolSrc = path.join(source, 'Mantis_simbolo_original.png');
const tyxSrc = path.join(source, 'Tyx_referencia_oficial.png');

fs.copyFileSync(symbolSrc, path.join(out, 'mantis-simbolo-original.png'));
fs.copyFileSync(tyxSrc, path.join(out, 'tyx.png'));

// Reducciones del símbolo (fondo transparente).
for (const size of [32, 48, 96, 192, 512]) {
  await sharp(symbolSrc).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toFile(path.join(out, `simbolo-${size}.png`));
}
// Ícono de pantalla de inicio: símbolo centrado sobre azul noche (#07172E).
await sharp({ create: { width: 180, height: 180, channels: 4, background: '#07172E' } })
  .composite([{ input: await sharp(symbolSrc).resize(128, 128).png().toBuffer(), gravity: 'center' }]).png().toFile(path.join(out, 'apple-touch-icon.png'));

// Imagen para compartir: 1200×630.
const W = 1200, H = 630;
// En la imagen para compartir Tyx va solo (recortado), sin caja de fondo: ver scripts/build-tyx-cutout.mjs
const cutoutPath = path.join(out, 'tyx-sin-fondo.png');
const tyx = await sharp(fs.existsSync(cutoutPath) ? cutoutPath : tyxSrc).resize({ height: 420 }).png().toBuffer();
const symbol = await sharp(symbolSrc).resize(120, 120).png().toBuffer();
const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <radialGradient id="a" cx="85%" cy="30%" r="60%"><stop offset="0" stop-color="#7051FF" stop-opacity=".45"/><stop offset="1" stop-color="#7051FF" stop-opacity="0"/></radialGradient>
    <radialGradient id="b" cx="8%" cy="95%" r="55%"><stop offset="0" stop-color="#35DEC7" stop-opacity=".28"/><stop offset="1" stop-color="#35DEC7" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#07172E"/><rect width="${W}" height="${H}" fill="url(#a)"/><rect width="${W}" height="${H}" fill="url(#b)"/>
  <text x="196" y="156" font-family="Segoe UI, Arial, sans-serif" font-size="58" font-weight="700" fill="#EAF1FF">Mantis-IA</text>
  <text x="198" y="196" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="#B7C5D9">Gestión de mantenimiento</text>
  <text x="80" y="340" font-family="Segoe UI, Arial, sans-serif" font-size="76" font-weight="700" fill="#EAF1FF">Menos búsqueda.</text>
  <text x="80" y="428" font-family="Segoe UI, Arial, sans-serif" font-size="76" font-weight="700" fill="#C7FF4A">Más control.</text>
  <text x="82" y="500" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="#B7C5D9">Mantenimiento de activos con información clara y trazable.</text>
  <text x="82" y="568" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="600" fill="#35DEC7">Organiza · Registra · Comprueba</text>
</svg>`);
await sharp(bg).composite([
  { input: symbol, left: 70, top: 78 },
  { input: tyx, left: 760, top: 110 },
]).png({ compressionLevel: 9 }).toFile(path.join(out, 'og-1200x630.png'));
console.log('Archivos de marca creados en', out);
