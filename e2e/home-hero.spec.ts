import { test, expect } from '@playwright/test';
import { attachStrictMonitors, seedTestProfile } from './helpers';

test.describe('Beranda hero actions', () => {
  test('prioritizes Belajar and Tryout and keeps actions clear of mobile navigation', async ({ page }) => {
    await seedTestProfile(page, 'PejuangUji');
    const monitor = attachStrictMonitors(page);
    const unusedFontPreloads: string[] = [];
    page.on('console', (message) => {
      if (
        message.type() === 'warning' &&
        message.text().includes('was preloaded using link preload but not used')
      ) {
        unusedFontPreloads.push(message.text());
      }
    });
    await page.goto('/');

    const profile = page.getByRole('main').getByRole('button', { name: 'Atur profil PejuangUji' });
    const primaryActions = page.getByLabel('Aksi utama');
    const study = primaryActions.getByRole('button', { name: /Ruang Belajar/ });
    const tryout = primaryActions.getByRole('button', { name: /Tryout CAT/ });
    const mabar = primaryActions.getByRole('button', { name: /Duel Arena/ });

    await expect(profile).toBeVisible();
    await expect(study).toBeVisible();
    await expect(tryout).toBeVisible();
    await expect(mabar).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' })).toBeVisible();
    await expect(study).toBeInViewport();
    await expect(tryout).toBeInViewport();

    const originalViewport = page.viewportSize();
    const heroLabel = page.getByText(/Umum · Vanguard/);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(heroLabel).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(heroLabel).toBeVisible();
    if (originalViewport) await page.setViewportSize(originalViewport);

    await profile.focus();
    await page.keyboard.press('Tab');
    await expect(tryout).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(study).toBeFocused();
    await page.waitForTimeout(1000);
    expect(unusedFontPreloads).toEqual([]);

    if ((page.viewportSize()?.width ?? 0) < 768) {
      const nav = await page.getByRole('navigation', { name: 'Navigasi utama' }).boundingBox();
      const profileBounds = await profile.boundingBox();
      const studyBounds = await study.boundingBox();
      const tryoutBounds = await tryout.boundingBox();
      const mabarBounds = await mabar.boundingBox();

      expect(nav).not.toBeNull();
      expect(profileBounds?.height).toBeLessThanOrEqual(120);
      for (const bounds of [studyBounds, tryoutBounds, mabarBounds]) {
        expect(bounds).not.toBeNull();
        expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(nav!.y);
      }

      await page.getByRole('button', { name: 'Lainnya' }).click();
      const moreMenu = page.getByRole('menu', { name: 'Menu lainnya' });
      await expect(moreMenu).toBeVisible();
      await expect(moreMenu.getByRole('menuitem', { name: 'Teman & Ruang' })).toBeVisible();
    }

    monitor.assertClean();
  });
});
