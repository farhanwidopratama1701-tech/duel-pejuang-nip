import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import PwaRegister from '@/components/PwaRegister';
import AuthSessionRefreshManager from '@/components/AuthSessionRefreshManager';
import MotionProvider from '@/components/MotionProvider';
import RoomInvitationInbox from '@/components/RoomInvitationInbox';
import DisplayPreferences from '@/components/workspace/DisplayPreferences';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#fff8e7',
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
    <html lang="id" className={`${bricolage.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="font-body antialiased bg-background text-ink">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareSchema) }}
        />
        <PwaRegister />
        <DisplayPreferences />
        <AuthSessionRefreshManager />
        <MotionProvider>
          {children}
          <RoomInvitationInbox />
        </MotionProvider>
      </body>
    </html>
  );
}
