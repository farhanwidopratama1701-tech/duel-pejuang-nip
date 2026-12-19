import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 4 — Simulasi Tryout CAT & Autosave Checkpoint', () => {
  test.setTimeout(90_000);

  test('runs Mini Tryout with BKN layout, flags question, preserves checkpoint on reload', async ({
    page,
  }, testInfo) => {
    await seedTestProfile(page, 'TryoutUji');
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=tryout');
    await expect(page.getByRole('heading', { name: 'Tryout CAT BKN' })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Membuka Duel Pejuang NIP' })).toHaveCount(0);

    // Verifikasi pemilih fokus rumpun materi saat Drill TIU dipilih
    await page.getByRole('button', { name: /TIU \(35\)/i }).click();
    await expect(page.getByText('Fokus Rumpun Materi Soal')).toBeVisible();
    await expect(page.getByRole('button', { name: /Figural Visual SVG/i })).toBeVisible();

    await page.getByRole('button', { name: /Mini \(37\)/i }).click();
    await expect(page.getByText(/Sebaran Kisi-Kisi BKN/i)).toBeVisible();
    await page.getByRole('button', { name: /MULAI MINI TRYOUT/i }).click();

    // Exam started (37 soal untuk mode Mini)
    await expect(page.getByText('0/37 dijawab')).toBeVisible({ timeout: 25000 });
    await expect(page.getByText('No. 1', { exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Floating calculator is optional, transparent, and usable without leaving a tryout.
    await page.getByRole('button', { name: 'Aktifkan kalkulator melayang' }).click();
    const calculator = page.getByRole('dialog', { name: 'Kalkulator' });
    await expect(calculator).toBeVisible();
    const expression = calculator.getByRole('textbox', { name: 'Ekspresi kalkulator' });
    await calculator.getByRole('button', { name: 'a/b' }).click();
    await expect(expression).toHaveValue('1/1');
    await calculator.locator('span[data-expression-start]').filter({ hasText: /^1$/ }).last().click();
    await calculator.getByRole('button', { name: '5', exact: true }).click();
    await expect(expression).toHaveValue('1/5');
    await expression.fill('1/5');
    await calculator.locator('span[data-expression-start]').filter({ hasText: /^5$/ }).click();
    await calculator.getByRole('button', { name: '2', exact: true }).click();
    await expect(expression).toHaveValue('1/2');
    await expression.fill('1/5');
    await calculator.locator('span[data-expression-start]').filter({ hasText: /^5$/ }).click();
    await calculator.getByRole('button', { name: '+' }).click();
    await calculator.getByRole('button', { name: '2', exact: true }).click();
    await expect(expression).toHaveValue('1/5+2');
    await calculator.locator('span[data-expression-start]').filter({ hasText: /^1$/ }).click();
    await calculator.getByRole('button', { name: 'x²' }).click();
    await expect(expression).toHaveValue('(1)^2/5+2');
    await expression.fill('(123 + 456) / 789');
    await expect(calculator.locator('[data-expression-kind="fraction"]')).toBeVisible();
    await expression.fill('2^5');
    await expect(calculator.locator('[data-expression-kind="power"]')).toBeVisible();
    await expression.fill('√(144)');
    await expect(calculator.locator('[data-expression-kind="sqrt"]')).toBeVisible();
    await expression.fill('20% × 150');
    await expression.press('Enter');
    await expect(calculator.getByText('30', { exact: true })).toBeVisible();
    await calculator.getByRole('button', { name: '% Persen' }).click();
    await calculator.getByLabel('Persen').fill('25');
    await calculator.getByLabel('Total').fill('240');
    await expect(calculator.getByText('60', { exact: true })).toBeVisible();
    await calculator.getByRole('button', { name: 'Tembus layar' }).click();
    await expect(calculator.getByRole('button', { name: 'Tembus layar' })).toHaveAttribute('aria-pressed', 'true');
    await calculator.getByRole('button', { name: 'Minimalkan kalkulator' }).click();
    await calculator.getByRole('button', { name: 'Perbesar kalkulator' }).click();
    await calculator.getByRole('combobox', { name: 'Ukuran kalkulator' }).selectOption('large');
    await calculator.getByRole('button', { name: 'Nonaktifkan kalkulator' }).click();
    await expect(page.getByRole('button', { name: 'Aktifkan kalkulator melayang' })).toBeVisible();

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
    await expect(page.getByText(/^No\.\s*\d+$/).first()).toBeVisible();

    monitor.assertClean();
  });

  test('switches to Kedinasan & PPPK tracks, runs PPPK Manajerial scale 1-4 (no E), submits & scores', async ({
    page,
  }) => {
    await seedTestProfile(page, 'TryoutPPPK');
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=tryout');
    await expect(page.getByRole('heading', { name: 'Tryout CAT BKN' })).toBeVisible();

    // Cek track Kedinasan (PKN STAN & Polstat STIS)
    await page.getByRole('button', { name: /Kedinasan/i }).click();
    await expect(page.getByRole('button', { name: /PKN STAN \(65\)/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /STIS \(60\)/i })).toBeVisible();

    // Pindah ke track PPPK lalu pilih Drill PPPK Manajerial (25 soal skala 1-4)
    await page.getByRole('button', { name: /^PPPK\b/i }).click();
    await expect(page.getByRole('button', { name: /Pendidikan \(145\)/i })).toBeVisible();
    await page.getByRole('button', { name: /Manajerial \(25\)/i }).click();
    await page.getByRole('button', { name: /MULAI DRILL PPPK MANAJERIAL/i }).click();

    await expect(page.getByText('0/25 dijawab')).toBeVisible({ timeout: 25000 });
    await expect(page.getByText('Skala 1–4')).toBeVisible();
    await expect(page.getByRole('button', { name: /^A\./ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^D\./ }).first()).toBeVisible();
    expect(await page.getByRole('button', { name: /^E\./ }).count()).toBe(0);

    // Jawab 1 soal lalu kumpulkan untuk verifikasi skoring server (maks 100)
    await page.getByRole('button', { name: /^A\./ }).first().click();
    await expect(page.getByText('1/25 dijawab')).toBeVisible();

    await page
      .locator('button:visible')
      .filter({ hasText: /^(?:✅\s*)?Selesai(?:\s*&\s*Kirim Jawaban)?$/i })
      .first()
      .click();
    await expect(page.getByText('Konfirmasi Kirim Jawaban')).toBeVisible();
    await page.getByRole('button', { name: /Ya, Kirim Sekarang/i }).click();

    await expect(page.getByText('Drill PPPK Manajerial')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('/100', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Bedah Soal & Pembahasan/i })).toBeVisible();

    monitor.assertClean();
  });
});
