import type { Metadata, Viewport } from 'next';
import { Nunito, Outfit } from 'next/font/google';
import './globals.css';
import PwaRegister from '@/components/PwaRegister';
import MotionProvider from '@/components/MotionProvider';
import RoomInvitationInbox from '@/components/RoomInvitationInbox';

const nunito = Nunito({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800', '900'],
  variable: '--font-nunito',
  display: 'swap',
});

// Display face — Outfit: crisp geometric game headings at every size.
const outfit = Outfit({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-syne',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#0b1120',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://duel-pejuang-nip.vercel.app'),
  alternates: {
    canonical: '/',
  },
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

const softwareSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Duel Pejuang NIP',
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  url: 'https://duel-pejuang-nip.vercel.app/',
  description:
    'Platform simulasi duel SKD CPNS interaktif, Tryout CAT BKN 110 soal, dan Ruang Belajar dengan 85.000 soal dalam 17 modul, lengkap dengan pembahasan.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'IDR',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${nunito.variable} ${outfit.variable}`}>
      <body className="font-nunito antialiased bg-[#0b1120] text-slate-100">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
        />
        <PwaRegister />
        <MotionProvider>
          {children}
          <RoomInvitationInbox />
        </MotionProvider>
      </body>
    </html>
  );
}
