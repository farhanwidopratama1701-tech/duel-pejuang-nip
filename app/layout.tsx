import type { Metadata } from 'next';
import { Nunito, Syne } from 'next/font/google';
import './globals.css';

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

export const metadata: Metadata = {
  title: 'Duel Pejuang NIP',
  description: 'Game duel multiplayer berbasis soal SKD CPNS. Jawab soal, kuras HP lawan, lolos NIP!',
  icons: { icon: '/favicon.ico' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${nunito.variable} ${syne.variable}`}>
      <body className="font-nunito antialiased bg-slate-100">
        <main className="max-w-sm mx-auto min-h-screen">
          {children}
        </main>
      </body>
    </html>
  );
}
