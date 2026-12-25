'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProfileModal from '@/components/ProfileModal';
import { loadProfile, saveProfile } from '@/lib/gameLogic';
import type { PlayerProfile } from '@/lib/types';

export default function ProfileWorkspace() {
  const router = useRouter();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) setProfile(loadProfile()); });
    return () => { active = false; };
  }, []);
  return <main className="stitch-app min-h-dvh bg-background px-4 py-6 text-ink sm:px-8">
    <div className="mx-auto max-w-[960px]">
      <Link href="/" className="text-sm font-bold text-primary">← Beranda aplikasi</Link>
      <h1 className="mt-4 font-display text-3xl font-bold">Profil &amp; Akun Pejuang</h1>
      <p className="mb-5 mt-2 border-b border-line pb-4 text-sm text-ink-2">Kelola profil, akun, dan preferensi belajar.</p>
      {notice && <p role="status" className="mb-3 text-sm font-bold text-success">{notice}</p>}
      {profile && <ProfileModal embedded profile={profile} onSave={(next, message) => {
        saveProfile(next); setProfile(next); setNotice(message ?? 'Profil tersimpan.');
      }} onRestoreProfile={(next, message) => {
        saveProfile(next); setProfile(next); setNotice(message);
      }} onClose={() => router.push('/')} />}
      <Link href="/pusat-belajar?bagian=aksesibilitas" className="mt-4 inline-block font-bold text-primary underline">
        Pengaturan Aksesibilitas
      </Link>
    </div>
  </main>;
}
