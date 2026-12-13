import { test, expect } from '@playwright/test';
import { attachStrictMonitors, expectNoHorizontalOverflow, seedTestProfile } from './helpers';

test.describe('Arena Emote Taunt Flow', () => {
  test('player can trigger animated taunt emote and bot counter-taunts without layout overflow', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await seedTestProfile(page, 'PejuangEmote');
    const monitor = attachStrictMonitors(page);

    await page.goto('/?view=lobby');
    await expect(page.getByRole('heading', { name: 'Arena Mabar' })).toBeVisible();

    await page.getByRole('button', { name: 'Latihan Bot' }).click();
    const startBotBtn = page.getByRole('button', { name: /MULAI 1V1 VS BOT/i });
    await expect(startBotBtn).toBeVisible();
    await startBotBtn.click();

    // Wait for intro splash & 3D arena cold-start to finish and emote bar buttons to enable
    const ezButton = page.getByTestId('emote-btn-ez');
    await expect(ezButton).toBeVisible({ timeout: 30_000 });
    await expect(ezButton).toBeEnabled({ timeout: 10_000 });

    await ezButton.click();

    // Cooldown badge engages immediately after sending to prevent spam
    await expect(ezButton).toBeDisabled({ timeout: 2_000 });
    await expect(page.getByText(/Cooldown \d+\.\dd/i)).toBeVisible({ timeout: 2_000 });

    // Player floating comic speech bubble should appear with taunt text
    const myBubble = page.getByTestId('emote-bubble-left');
    await expect(myBubble).toBeVisible({ timeout: 3_000 });
    await expect(myBubble).toContainText('Terlalu EZ!');

    // Bot responds with a counter taunt on the right side
    const oppBubble = page.getByTestId('emote-bubble-right');
    await expect(oppBubble).toBeVisible({ timeout: 5_000 });

    await expectNoHorizontalOverflow(page);
    monitor.assertClean();
  });
});
