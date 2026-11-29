import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Duel Pejuang NIP — SKD CPNS & Tryout CAT',
    short_name: 'Pejuang NIP',
    description: 'Game duel 1v1 soal SKD CPNS & simulasi Tryout CAT BKN 110 soal lengkap dengan pembahasan.',
    start_url: '/',
    display: 'standalone',
    background_color: '#020617',
    theme_color: '#4f46e5',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
