import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 3 — Ruang Belajar 2.0 Directory, Source Collections, Bank & Practice', () => {
  test('finds CPNS by Yudi and filters the expanded Model Baru collection', async ({ page }) => {
    test.setTimeout(120_000);
    await seedTestProfile(page);
    await page.goto('/');
    const studyNavigation = test.info().project.name === 'mobile' ? 'Belajar' : 'Ruang Belajar';
    await page.getByRole('button', { name: studyNavigation, exact: true }).click();
    await expect(page.getByRole('heading', { name: /Direktori Ruang Belajar CASN/i })).toBeVisible({
      timeout: 90_000,
    });

    await page.getByRole('searchbox', { name: /Cari modul atau paket sumber/i }).fill('CPNS BY YUDI');
    const sourceCollectionCard = page.getByRole('button', { name: /CPNS by Yudi/i });
    await expect(sourceCollectionCard).toContainText('1.137 soal tersedia');
    await sourceCollectionCard.click();

    const newModelCard = page.getByRole('button', { name: /Model Baru/i });
    await expect(newModelCard).toContainText('973 soal tersedia');
    await newModelCard.click();
    await expect(page.getByRole('heading', { name: 'CPNS by Yudi · Model Baru' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'TIU · Silogisme' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Kecukupan Data' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Optimasi Biaya' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Analitis dan Soal Cerita' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Pola Bilangan' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Penalaran Induktif' })).toBeAttached();
    await expect(page.getByText('973 soal cocok')).toBeVisible();
  });

  test('navigates 2-level directory, roadmap modal, TIU workspace, Bank 5.000, Latihan Santai & Rapor', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await seedTestProfile(page);
    const monitor = attachStrictMonitors(page);

    await page.goto('/');
    const studyNavigation = test.info().project.name === 'mobile' ? 'Belajar' : 'Ruang Belajar';
    await page.getByRole('button', { name: studyNavigation, exact: true }).click();
    await expect(page.getByRole('heading', { name: /Direktori Ruang Belajar CASN/i })).toBeVisible({
      timeout: 90_000,
    });
    await expect(page.getByText('85.000 soal aktif di 17 modul')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const sourceCollectionCard = page.getByRole('button', { name: /CPNS by Yudi/i });
    await expect(sourceCollectionCard).toContainText('TWK · Nasionalisme');
    await expect(sourceCollectionCard).toContainText('TIU · Analogi');
    await expect(sourceCollectionCard).toContainText('TIU · Hitung Cepat');
    await expect(sourceCollectionCard).toContainText('TIU · Analitis dan Soal Cerita');
    await expect(sourceCollectionCard).toContainText('TIU · Kecukupan Data');
    await expect(sourceCollectionCard).toContainText('TIU · Silogisme');
    await expect(sourceCollectionCard).toContainText('TIU · Optimasi Biaya');
    await expect(sourceCollectionCard).toContainText('TIU · Perbandingan Kuantitatif');
    await expect(sourceCollectionCard).toContainText('TIU · Pola Bilangan');
    await expect(sourceCollectionCard).toContainText('1.137 soal tersedia');
    await sourceCollectionCard.click();
    await expect(page.getByRole('heading', { name: 'CPNS by Yudi', exact: true })).toBeVisible();
    const oldModelCard = page.getByRole('button', { name: /Model Lama/i });
    const newModelCard = page.getByRole('button', { name: /Model Baru/i });
    await expect(oldModelCard).toContainText('164 soal tersedia');
    await expect(oldModelCard).toContainText('TIU · Analogi');
    await expect(newModelCard).toContainText('973 soal tersedia');
    await expect(newModelCard).toContainText('TIU · Hitung Cepat');
    await expect(newModelCard).toContainText('TIU · Analitis dan Soal Cerita');
    await expect(newModelCard).toContainText('TIU · Kecukupan Data');
    await expect(newModelCard).toContainText('TIU · Silogisme');
    await expect(newModelCard).toContainText('TIU · Pola Bilangan');

    await oldModelCard.click();
    await expect(page.getByRole('heading', { name: 'CPNS by Yudi · Model Lama' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Filter topik soal' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'TIU · Analogi' })).toBeAttached();
    await expect(page.getByText('164 soal cocok')).toBeVisible();
    await page.getByRole('button', { name: 'Kembali ke pilihan model CPNS by Yudi' }).click();

    await newModelCard.click();
    await expect(page.getByRole('heading', { name: 'CPNS by Yudi · Model Baru' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Filter topik soal' })).toBeVisible();
    await expect(page.getByRole('option', { name: 'TWK · Nasionalisme' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Hitung Cepat' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Analitis dan Soal Cerita' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Kecukupan Data' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Silogisme' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Optimasi Biaya' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Penalaran Induktif' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Perbandingan Kuantitatif' })).toBeAttached();
    await expect(page.getByRole('option', { name: 'TIU · Pola Bilangan' })).toBeAttached();
    await expect(page.getByText('973 soal cocok')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole('button', { name: /Latih Santai 10 Soal dari Filter Ini/i }).click();
    await expect(page.getByRole('heading', { name: /CPNS by Yudi · Model Baru ·/ })).toBeVisible();
    await page.getByRole('button', { name: 'Kembali', exact: true }).click();
    await page.getByRole('button', { name: 'Kembali ke pilihan model CPNS by Yudi' }).click();
    await page.getByRole('button', { name: 'Kembali ke Direktori Ruang Belajar' }).click();

    if (test.info().project.name === 'mobile') {
      const firstModuleHeading = page.getByRole('heading', { name: 'Tes Intelegensi Umum', level: 3 });
      await firstModuleHeading.scrollIntoViewIfNeeded();
      const navigationBounds = await page.getByRole('navigation', { name: 'Navigasi utama' }).boundingBox();
      const moduleBounds = await firstModuleHeading.boundingBox();
      expect(navigationBounds).not.toBeNull();
      expect(moduleBounds).not.toBeNull();
      if (navigationBounds && moduleBounds) {
        expect(moduleBounds.y + moduleBounds.height).toBeLessThan(navigationBounds.y);
      }
    }

    const offlinePack = page.locator('details').filter({ hasText: 'Paket soal offline' });
    await expect(offlinePack).toHaveCount(1);
    await expect(offlinePack.getByRole('button')).toBeHidden();
    await offlinePack.locator('summary').click();
    await expect(offlinePack.getByRole('button')).toBeVisible();
    await offlinePack.locator('summary').click();

    // Search filter + verify formerly coming_soon PPPK Teknis Pendidikan opens active workspace cleanly
    const searchInput = page.getByPlaceholder(/Cari modul atau paket sumber/i);
    await searchInput.fill('PPPK');
    const tekPendCard = page.getByRole('button', { name: /Teknis Pendidikan/i }).first();
    await expect(tekPendCard).toBeVisible();
    await expect(tekPendCard).toContainText('5.000 soal tersedia');
    await tekPendCard.click();
    await expect(page.getByRole('heading', { name: 'Teknis Pendidikan' })).toBeVisible();
    await expect(page.getByText('5.000 soal tersedia')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Kembali ke Direktori Ruang Belajar' }).click();
    await expect(page.getByRole('heading', { name: /Direktori Ruang Belajar CASN/i })).toBeVisible();

    // Clear search & enter active TIU Workspace
    await searchInput.fill('');
    await page.getByRole('button', { name: /Tes Intelegensi Umum/i }).click();
    await expect(page.getByRole('heading', { name: 'Tes Intelegensi Umum' })).toBeVisible();
    await expect(page.getByText('5.000 soal tersedia')).toBeVisible({ timeout: 20_000 });

    // Bank tab: pre-filtered 5.000 TIU + Bookmark toggle + Latih Santai
    await page.getByRole('button', { name: /Bank \(5\.000\)/i }).click();
    await expect(page.getByText(/Jelajahi Bank Soal/i)).toBeVisible();
    await expect(page.getByText('5.000 soal cocok')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Start 10-question Latihan Santai directly from TIU workspace strip
    await page.getByRole('button', { name: /Latihan Santai \(10 Soal Acak\)/i }).click();
    await expect(page.getByText(/Soal 1 dari 10/i)).toBeVisible();

    // Answer question 1 -> Pembahasan muncul -> Lanjut Soal 2 -> Kembali ke Soal 1
    await page.getByRole('button', { name: /^A\./ }).first().click();
    await expect(page.getByRole('button', { name: /Lanjut Soal Berikutnya/i })).toBeVisible();
    await page.getByRole('button', { name: /Lanjut Soal Berikutnya/i }).click();
    await expect(page.getByText(/Soal 2 dari 10/i)).toBeVisible();

    const prevBtn = page.getByRole('button', { name: /Kembali ke Soal No\. 1/i });
    await expect(prevBtn).toBeVisible();
    await prevBtn.click();
    await expect(page.getByText(/Soal 1 dari 10/i)).toBeVisible();

    monitor.assertClean();
  });
});
