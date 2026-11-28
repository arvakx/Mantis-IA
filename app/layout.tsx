import type { Metadata } from 'next';
import { IBM_Plex_Mono, Manrope, Space_Grotesk, Urbanist } from 'next/font/google';
import './globals.css';
import './feria/feria.css';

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
  title: 'Mantis | Gestión de mantenimiento',
  description:
    'Plataforma visual para planificar y documentar el mantenimiento preventivo de maquinaria.',
  icons: {
    icon: '/mantis-logo-96.png',
    shortcut: '/mantis-logo-96.png',
  },
  openGraph: {
    type: 'website',
    locale: 'es_CO',
    title: 'Mantis | Gestión visual de mantenimiento',
    description: 'Prototipo para agilizar el inventario, el registro y la trazabilidad del mantenimiento preventivo.',
    images: [{ url: '/mantis-og-1200x630.jpg', width: 1200, height: 630, alt: 'Mantis, gestión visual de mantenimiento' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Mantis | Gestión visual de mantenimiento',
    description: 'Inventario, mantenimiento preventivo y trazabilidad en una sola interfaz.',
    images: ['/mantis-og-1200x630.jpg'],
  },
};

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
