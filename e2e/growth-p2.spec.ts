import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 7 — P2 Growth Loop: Shareable Scorecard OG, Tryout Akbar & Panduan SSR', () => {
  test.setTimeout(90_000);

  test('renders SSR /panduan routes, /share scorecard + /api/og/scorecard PNG, Tryout Akbar & Leaderboard', async ({
    page,
    request,
  }) => {
    const monitor = attachStrictMonitors(page);

    // 1) Panduan Hub + Detail SSR Article
    await page.goto('/panduan');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /silogisme/i }).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto('/panduan/cara-cepat-silogisme-tiu');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/silogisme TIU CPNS/i);
    await expect(page.getByRole('table')).toBeVisible();
    await expect(page.getByText(/Contoh #1/i)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // 2) Shareable Scorecard SSR page & Dynamic OG PNG endpoint
    await page.goto('/share?mode=tryout&name=PejuangP2&formasi=Umum&total=385&max=550&twk=95&tiu=115&tkp=175&pass=1');
    await expect(page.getByRole('heading', { name: 'PejuangP2' })).toBeVisible();
    await expect(page.getByText('385/550', { exact: true })).toBeVisible();
    await expect(page.getByText('Lulus Passing Grade')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const ogRes = await request.get('/api/og/scorecard?mode=tryout&name=PejuangP2&total=385&max=550&twk=95&tiu=115&tkp=175&pass=1');
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()['content-type']).toContain('image/png');

    const ogDuelRes = await request.get('/api/og/scorecard?mode=duel&name=PejuangP2&won=1&rp=180&acc=90&dmg=140');
    expect(ogDuelRes.status()).toBe(200);
    expect(ogDuelRes.headers()['content-type']).toContain('image/png');

    // 3) Tryout Akbar card inside /?view=tryout + Leaderboard Skor Tryout tab
    await seedTestProfile(page, 'PejuangP2');
    await page.goto('/?view=tryout');
    await expect(page.getByText(/Tryout Akbar Nasional/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Tryout Akbar Serentak/i })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto('/?view=leaderboard');
    await page.getByRole('button', { name: /Skor Tryout/i }).click();
    await expect(page.getByText(/Tryout Akbar Mingguan/i)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    monitor.assertClean();
  });
});
