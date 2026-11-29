import type { Metadata, Viewport } from 'next';
import { Nunito, Syne } from 'next/font/google';
import './globals.css';
import PwaRegister from '@/components/PwaRegister';

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800', '900'],
  variable: '--font-nunito',
  display: 'swap',
});

// Display face — Syne: geometric, bold, distinctive. Tidak bisa ditukar dengan Inter.
const syne = Syne({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-syne',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#4f46e5',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://duel-pejuang-nip.vercel.app'),
  title: 'Duel Pejuang NIP — Game Duel SKD CPNS & Tryout CAT BKN',
  description: 'Game duel multiplayer berbasis soal SKD CPNS & simulasi Tryout CAT BKN 110 soal. Jawab soal, kuras HP lawan, lolos NIP!',
  icons: {
    icon: '/favicon.ico',
    apple: '/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Pejuang NIP',
  },
  openGraph: {
    title: 'Duel Pejuang NIP — Duel SKD CPNS & Tryout CAT BKN',
    description: 'Tantang temanmu duel 1v1 soal SKD CPNS atau latihan Tryout CAT BKN 110 soal lengkap dengan pembahasan!',
    type: 'website',
    locale: 'id_ID',
    siteName: 'Duel Pejuang NIP',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Duel Pejuang NIP — Duel SKD CPNS & Tryout CAT BKN',
    description: 'Tantang temanmu duel 1v1 soal SKD CPNS atau latihan Tryout CAT BKN 110 soal lengkap dengan pembahasan!',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${nunito.variable} ${syne.variable}`}>
      <body className="font-nunito antialiased bg-slate-100">
        <PwaRegister />
        <main className="max-w-sm mx-auto min-h-screen">
          {children}
        </main>
      </body>
    </html>
  );
}
