import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 2 — Arena Mulai Mabar vs Bot & Guardrails', () => {
  test('enters lobby, starts 1v1 vs Bot, hides SideNav inside arena, and records answer feedback', async ({
    page,
  }) => {
    test.setTimeout(75_000);
    await seedTestProfile(page, 'GarudaUji');
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=lobby');
    await expect(page.getByRole('heading', { name: 'Arena Mabar' })).toBeVisible();
    await expect(page.getByText('Fokus Materi Soal')).toBeVisible();
    await page.getByRole('button', { name: /^TIU$/i }).click();
    await expect(page.getByText(/Verbal, Numerik & Figural SVG/i)).toBeVisible();

    // Host/Player configures custom timer (45s per question) in Lobby
    await expect(page.getByText('Waktu per Soal')).toBeVisible();
    await page.getByRole('button', { name: '45d', exact: true }).click();
    await expect(page.getByText('45 detik / soal')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Latihan Bot' }).click();
    const startBotBtn = page.getByRole('button', { name: /MULAI 1V1 VS BOT/i });
    await expect(startBotBtn).toBeVisible();
    await startBotBtn.click();

    // Arena must load question options cleanly, show 45s/soal timer badge, and hide SideNav
    await expect(page.locator('aside').filter({ hasText: 'PEJUANG NIP' })).toBeHidden();
    const optionA = page.locator('button').filter({ has: page.locator('span', { hasText: /^A\.?$/ }) }).first();
    await expect(optionA).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText(/Fokus: TIU/i)).toBeVisible();
    await expect(page.getByText(/45s\/soal/i)).toBeVisible();
    await expect(page.getByText(/^(4[0-5]|3[5-9])s$/).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Observe the 1.05s-1.35s instant learning feedback concurrently so click return latency cannot miss it
    await Promise.all([
      page.waitForFunction(
        () =>
          /Benar! Kunci jawaban|Kurang tepat · Kunci benarnya|Skor kamu \d\/5|Top! Kamu dapat skor maksimal/i.test(
            document.body.innerText
          ),
        undefined,
        { timeout: 15_000 }
      ),
      optionA.click(),
    ]);

    monitor.assertClean();
  });
});
