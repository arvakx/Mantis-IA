import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema';

/**
 * Acceso exclusivo del servidor a la base de datos del producto.
 * La demostración actual continúa usando datos locales hasta que exista una
 * sesión autenticada y una migración explícita por organización.
 */
export function getDb() {
  if (!env.DB) {
    throw new Error('La base de datos DB no está enlazada en este entorno.');
  }

  return drizzle(env.DB, { schema });
}
