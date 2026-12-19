import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 1 — Home Shell, SideNav 85.000 & SEO SSR Routes', () => {
  test('renders home cleanly without overflow, fits SideNav on desktop 1280x800, and validates SSR SEO pages', async ({
    page,
    request,
  }, testInfo) => {
    await seedTestProfile(page);
    const monitor = attachStrictMonitors(page);

    await page.goto('/');
    await expect(page.getByRole('main').getByRole('button', { name: /Duel Arena/i })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    if (testInfo.project.name === 'desktop') {
      const sideProfile = page.getByRole('complementary').getByRole('button', { name: 'Atur profil PejuangUji' });
      await expect(sideProfile).toBeVisible();
      const box = await sideProfile.boundingBox();
      expect(box).not.toBeNull();
      expect((box?.y ?? 9999) + (box?.height ?? 0)).toBeLessThanOrEqual(800);
    }

    // Verify public SEO pages render semantic SSR HTML + table + H1 without client shell breakage
    const seoUrls = [
      '/latihan-soal',
      '/latihan-soal/tiu',
      '/latihan-soal/stan-tpa',
      '/materi',
      '/materi/tiu-silogisme',
      '/tryout-cat-cpns',
    ];

    for (const url of seoUrls) {
      const res = await request.get(url);
      expect(res.status(), `${url} status`).toBe(200);
      const html = await res.text();
      expect(html).toContain('<h1');
      expect(html).toContain('<table');

      await page.goto(url);
      await expect(page.locator('h1')).toHaveCount(1);
      await expectNoHorizontalOverflow(page);
    }

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const xml = await sitemapRes.text();
    expect(xml).toContain('/latihan-soal/tiu');
    expect(xml).toContain('/materi/tiu-silogisme');
    expect(xml).toContain('/tryout-cat-cpns');

    monitor.assertClean();
  });
});
