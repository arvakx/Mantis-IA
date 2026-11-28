// Utilidades compartidas por los simulacros de respaldo y la prueba de carga.
// Usan la base D1 y el almacenamiento R2 locales (simulados por wrangler); nunca tocan la cuenta real.
import { getPlatformProxy } from 'wrangler';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '..', '..');
export const sha256 = data => createHash('sha256').update(data).digest('hex');
export const ms = start => Math.round(performance.now() - start);

/** Configuración mínima con los mismos nombres de enlace que usa la app (DB y BUCKET). */
export function writeConfig(dir) {
  const file = path.join(dir, 'wrangler.drill.json');
  fs.writeFileSync(file, JSON.stringify({
    name: 'mantis-drill',
    compatibility_date: '2026-09-08',
    d1_databases: [{ binding: 'DB', database_name: 'site-creator-d1', database_id: '00000000-0000-4000-8000-000000000000' }],
    r2_buckets: [{ binding: 'BUCKET', bucket_name: 'site-creator-r2' }],
  }));
  return file;
}

export async function openEnvironment(configPath, persistDir) {
  fs.mkdirSync(persistDir, { recursive: true });
  const proxy = await getPlatformProxy({ configPath, persist: { path: persistDir } });
  return { db: proxy.env.DB, bucket: proxy.env.BUCKET, close: () => proxy.dispose() };
}

export function tempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/** Aplica las migraciones de drizzle/ en orden, igual que haría un despliegue. */
export async function migrate(db) {
  const files = fs.readdirSync(path.join(root, 'drizzle')).filter(f => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(root, 'drizzle', file), 'utf8');
    for (const statement of sql.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean)) {
      await db.prepare(statement).run();
    }
  }
  return files.length;
}

/** Generador pseudoaleatorio con semilla, para que los datos de prueba sean repetibles. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const percentile = (sorted, p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : 0;
