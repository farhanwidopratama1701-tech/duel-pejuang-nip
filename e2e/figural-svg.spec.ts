import { test, expect } from '@playwright/test';
import { attachStrictMonitors, seedTestProfile } from './helpers';

test.describe('Suite 5 — Diagram SVG Soal Figural TIU', () => {
  test('renders Figural SVG diagram with non-zero bounding box inside Study Bank', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await seedTestProfile(page);
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=study&module=tiu');
    await expect(page.getByText('5.000 soal tersedia')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: /Bank \(5\.000\)/i }).click();

    const searchBox = page.getByPlaceholder(/Cari kata kunci/i);
    await searchBox.fill('Seri Visual 1');

    // Expand accordion item pertama agar diagram SVG soal figural dirender
    const figuralItemBtn = page.getByRole('button', { name: /Seri Visual 1 — Rotasi Panah/i }).first();
    await expect(figuralItemBtn).toBeVisible();
    await figuralItemBtn.click();

    const diagramTarget = page.getByLabel('Gambar yang dicari').first();
    await expect(diagramTarget).toBeVisible();
    const diagramSvg = diagramTarget.locator('..').locator('svg').first();
    await expect(diagramSvg).toBeVisible();
    const box = await diagramSvg.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(20);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(20);

    monitor.assertClean();
  });
});
