import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, Manrope, Space_Grotesk, Urbanist } from 'next/font/google';
import './globals.css';
import './feria/feria.css';
import './brand.css';

const manrope = Manrope({
  variable: '--font-body',
  subsets: ['latin'],
});

const spaceGrotesk = Space_Grotesk({
  variable: '--font-display',
  subsets: ['latin'],
});

const urbanist = Urbanist({
  variable: '--font-numbers',
  subsets: ['latin'],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: '--font-tech',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://mantis.juancalderonx.chatgpt.site'),
  title: 'Mantis-IA | Gestión de mantenimiento',
  description:
    'Mantis-IA: gestión del mantenimiento de activos. Organiza, registra y comprueba cada intervención con información clara y trazable.',
  icons: {
    icon: [{ url: '/brand/simbolo-48.png', sizes: '48x48', type: 'image/png' }, { url: '/brand/simbolo-192.png', sizes: '192x192', type: 'image/png' }],
    shortcut: '/brand/simbolo-48.png',
    apple: '/brand/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'es_CO',
    title: 'Mantis-IA | Menos búsqueda. Más control.',
    description: 'Mantenimiento de activos con información clara y trazable. Organiza · Registra · Comprueba.',
    images: [{ url: '/brand/og-1200x630.png', width: 1200, height: 630, alt: 'Mantis-IA, gestión de mantenimiento, con Tyx la mascota' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Mantis-IA | Menos búsqueda. Más control.',
    description: 'Inventario, mantenimiento preventivo y trazabilidad en una sola interfaz.',
    images: ['/brand/og-1200x630.png'],
  },
};

export const viewport: Viewport = { themeColor: '#07172e' };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${manrope.variable} ${spaceGrotesk.variable} ${urbanist.variable} ${ibmPlexMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
