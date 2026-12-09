import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Suite 2 — Arena Mulai Mabar vs Bot & Guardrails', () => {
  test('enters lobby, starts 1v1 vs Bot, hides SideNav inside arena, and records answer feedback', async ({
    page,
  }) => {
    await seedTestProfile(page, 'GarudaUji');
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=lobby');
    await expect(page.getByRole('heading', { name: 'Arena Mabar' })).toBeVisible();
    await expect(page.getByText('Fokus Materi Soal')).toBeVisible();
    await page.getByRole('button', { name: /^TIU$/i }).click();
    await expect(page.getByText(/Verbal, Numerik & Figural SVG/i)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Latihan Bot' }).click();
    const startBotBtn = page.getByRole('button', { name: /MULAI 1V1 VS BOT/i });
    await expect(startBotBtn).toBeVisible();
    await startBotBtn.click();

    // Arena must load question options cleanly and hide SideNav even on desktop (allow brief 3-2-1 intro)
    await expect(page.locator('aside').filter({ hasText: 'PEJUANG NIP' })).toBeHidden();
    const optionA = page.locator('button').filter({ has: page.locator('span', { hasText: /^A\.?$/ }) }).first();
    await expect(optionA).toBeVisible({ timeout: 12_000 });
    await expect(page.getByText(/Fokus: TIU/i)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Clicking option A triggers 1-line instant learning feedback
    await optionA.click();
    await expect(page.locator('body')).toContainText(
      /Benar! Kunci jawaban|Kurang tepat · Kunci benarnya|Skor kamu \d\/5|Top! Kamu dapat skor maksimal/i
    );

    monitor.assertClean();
  });
});
