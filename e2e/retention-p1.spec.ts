import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 6 — Retensi P1: Meteran Passing Grade, Topik Prioritas & Study Streak', () => {
  test('renders Passing Grade meter, priority topics, and updates daily study streak without overflow', async ({
    page,
  }) => {
    await seedTestProfile(page, 'PejuangP1');
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=study');
    await expect(page.getByText(/Streak 0 Hari/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Ulangi Salah & Ragu/i })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Masuk Workspace TIU -> buka Tab Rapor
    await page.getByRole('button', { name: /Tes Intelegensi Umum/i }).click();
    await page.getByRole('button', { name: /^Rapor$/i }).click();

    await expect(page.getByText('Meteran Kesiapan Passing Grade SKD')).toBeVisible();
    await expect(page.getByText(/TWK ≥ 65, TIU ≥ 80, TKP ≥ 166/i)).toBeVisible();
    await expect(page.getByText('3 Topik Prioritas Pekan Ini')).toBeVisible();
    await expect(page.getByText(/SRS 1→3→7h/i)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Latih Smart Drill 1 klik -> jawab 1 soal -> cek Streak naik ke 1 Hari di Direktori
    await page.getByRole('button', { name: /Mulai Smart Drill/i }).click();
    await expect(page.getByText(/Soal 1 dari/i)).toBeVisible();
    await page.getByRole('button', { name: /^A\./ }).first().click();
    await expect(page.getByRole('button', { name: /Lanjut Soal Berikutnya|Lihat Ringkasan Latihan/i })).toBeVisible();

    // Kembali ke Beranda & cek Streak muncul di kartu Misi SKD Harian
    await page.goto('/');
    await expect(page.getByText('Misi SKD Harian')).toBeVisible();
    const streakCard = page.getByRole('article').filter({ hasText: 'Streak Belajar' });
    await expect(streakCard).toContainText('1 hari');
    await expect(streakCard).toContainText('1/10');
    await expectNoHorizontalOverflow(page);

    monitor.assertClean();
  });
});
