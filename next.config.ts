import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    // Por defecto el servidor rechaza cualquier envío de más de 1 MB (error 413), también en la ruta de evidencias.
    // Las fotos de celular pesan varios MB; la propia aplicación limita las evidencias a 10 MB (ver lib/server/operations.ts).
    serverActions: { bodySizeLimit: '12mb' },
  },
};

export default nextConfig;
