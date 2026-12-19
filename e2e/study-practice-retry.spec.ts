import { test, expect } from '@playwright/test';
import { seedTestProfile } from './helpers';

test('practice answer can be canceled and selected again', async ({ page }) => {
  await seedTestProfile(page, 'PejuangRetry');
  await page.goto('/');
  const studyNavigation = test.info().project.name === 'mobile' ? 'Belajar' : 'Ruang Belajar';
  await page.getByRole('button', { name: studyNavigation, exact: true }).click();
  await expect(page.getByRole('heading', { name: /Direktori Ruang Belajar CASN/i })).toBeVisible({ timeout: 90_000 });
  await page.getByRole('button', { name: /Tes Intelegensi Umum/i }).click();
  await expect(page.getByRole('heading', { name: 'Tes Intelegensi Umum' })).toBeVisible();
  await page.getByRole('button', { name: /Latihan Santai \(10 Soal Acak\)/i }).click();
  await expect(page.getByText(/Soal 1 dari 10/i)).toBeVisible();

  await page.getByRole('button', { name: /^A\./ }).first().click();
  await expect(page.getByRole('button', { name: /Batalkan Jawaban/i })).toBeVisible();
  await page.getByRole('button', { name: /Batalkan Jawaban/i }).click();
  await expect(page.getByRole('button', { name: /Batalkan Jawaban/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^A\./ }).first()).toBeEnabled();

  await page.getByRole('button', { name: /^B\./ }).first().click();
  await expect(page.getByRole('button', { name: /Batalkan Jawaban/i })).toBeVisible();
});
