import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 8 — Multi-Track CASN Expansion: PPPK 1-4, Psikotes Kecermatan & Kedinasan', () => {
  test('activates PPPK Manajerial (1-4), Psikotes SKB Kecermatan 60s, Kedinasan workspaces & SSR pages', async ({
    page,
    request,
  }) => {
    test.setTimeout(75_000);
    await seedTestProfile(page, 'PejuangMultiTrack');
    const monitor = attachStrictMonitors(page);

    // 1) Directory shows active PPPK, Psikotes SKB, & Kedinasan live counters + tracks API responds cleanly
    const tracksRes = await request.get('/api/questions/tracks');
    expect(tracksRes.status()).toBe(200);
    const tracksJson = await tracksRes.json();
    expect(tracksJson.total).toBe(323);

    await page.goto('/?view=study');
    await expect(page.getByRole('heading', { name: /Direktori Ruang Belajar CASN/i })).toBeVisible();
    const manajerialBtn = page.getByRole('button', { name: /Manajerial/i }).first();
    await expect(manajerialBtn).toContainText('5.000 soal tersedia');
    await expectNoHorizontalOverflow(page);

    // 2) Enter PPPK Manajerial Workspace -> start 10-question practice with A-D (Skala 1-4)
    await manajerialBtn.click();
    await expect(page.getByRole('heading', { name: 'Manajerial' })).toBeVisible();
    await page.getByRole('button', { name: /Latihan Santai \(10 Soal Acak\)/i }).click();
    await expect(page.getByText('Skala 1–4')).toBeVisible();
    await expect(page.getByRole('button', { name: /^A\./ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^E\./ })).toHaveCount(0);

    await page.getByRole('button', { name: /^A\./ }).first().click();
    await expect(page.getByText(/poin/i).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // 3) Deep-link Psikotes SKB & test Mode Kecermatan (60 Detik)
    await page.goto('/?view=study&module=skb-psikotes');
    await expect(page.getByRole('heading', { name: 'Tes Psikotes' })).toBeVisible();
    await expect(page.getByText('5.000 soal tersedia')).toBeVisible();
    await page.getByRole('button', { name: /Mode Kecermatan \(60 Detik\)/i }).click();
    await expect(page.getByText(/Mode Kecermatan · Sisa/i)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // 4) Check active SSR SEO routes for new tracks
    const ssrUrls = [
      '/latihan-soal/pppk-manajerial',
      '/latihan-soal/pppk-teknis-kesehatan',
      '/latihan-soal/skb-komputer',
      '/latihan-soal/skb-psikotes',
      '/latihan-soal/stan-tbi',
      '/latihan-soal/stis-math',
      '/materi/pppk-manajerial-skoring',
      '/materi/skb-komputer-ringkasan',
    ];
    for (const url of ssrUrls) {
      const res = await request.get(url);
      expect(res.status(), `${url} status`).toBe(200);
      const html = await res.text();
      expect(html).toContain('<h1');
      expect(html).toContain('<table');
    }

    await page.goto('/latihan-soal/pppk-manajerial');
    await expect(page.getByText('Bobot 1–4').first()).toBeVisible();
    await expectNoHorizontalOverflow(page);

    monitor.assertClean();
  });
});
