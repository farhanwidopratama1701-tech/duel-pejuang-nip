import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 4 — Simulasi Tryout CAT & Autosave Checkpoint', () => {
  test('runs Mini Tryout with BKN layout, flags question, preserves checkpoint on reload', async ({
    page,
  }, testInfo) => {
    await seedTestProfile(page, 'TryoutUji');
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=tryout');
    await expect(page.getByRole('heading', { name: 'Tryout CAT BKN' })).toBeVisible();

    // Verifikasi pemilih fokus rumpun materi saat Drill TIU dipilih
    await page.getByRole('button', { name: /TIU \(35\)/i }).click();
    await expect(page.getByText('Fokus Rumpun Materi Soal')).toBeVisible();
    await expect(page.getByRole('button', { name: /Figural Visual SVG/i })).toBeVisible();

    await page.getByRole('button', { name: /Mini \(37\)/i }).click();
    await expect(page.getByText(/Sebaran Kisi-Kisi BKN/i)).toBeVisible();
    await page.getByRole('button', { name: /MULAI MINI TRYOUT/i }).click();

    // Exam started (37 soal untuk mode Mini)
    await expect(page.getByText('0/37 dijawab')).toBeVisible();
    await expect(page.getByText('No. 1', { exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    if (testInfo.project.name === 'desktop') {
      const panelHeading = page.getByText('Panel Nomor Soal');
      await expect(panelHeading).toBeVisible();
      const box = await panelHeading.boundingBox();
      expect(box?.x ?? 0).toBeGreaterThan(700);
    }

    // Answer Q1 + mark ragu-ragu
    await page.getByRole('button', { name: /^B\./ }).first().click();
    await expect(page.getByText('1/37 dijawab')).toBeVisible();
    const flagBtn = page.getByRole('button', { name: /Ragu-ragu/i });
    await expect(flagBtn).toBeVisible();
    await flagBtn.click();

    // Navigate to Q2 cleanly
    await page.getByRole('button', { name: /Selanjutnya/i }).click();
    await expect(page.getByText('No. 2', { exact: true })).toBeVisible();

    // Reload browser and confirm checkpoint resume card exists!
    await page.reload();
    await page.goto('/?view=tryout');
    await expect(page.getByText('Sesi Tryout Tersimpan')).toBeVisible();
    await expect(page.getByText(/1\/37 terjawab/i)).toBeVisible();

    await page.getByRole('button', { name: /Lanjutkan Tryout Terakhir/i }).click();
    await expect(page.getByText('1/37 dijawab')).toBeVisible();
    await expect(page.getByText(/No\.\s*\d+/)).toBeVisible();

    monitor.assertClean();
  });
});
