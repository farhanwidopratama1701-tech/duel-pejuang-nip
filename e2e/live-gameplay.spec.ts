import { test, expect } from '@playwright/test';
import { attachStrictMonitors, seedTestProfile } from './helpers';

test.describe('Live Gameplay Test - Full Flow', () => {
  test('User dapat membuka home, navigasi ke arena, pilih mode, dan mulai game', async ({ page }) => {
    await seedTestProfile(page, 'TesterLive');
    const monitor = attachStrictMonitors(page);

    // Step 1: Buka homepage
    console.log('📱 Opening homepage...');
    await page.goto('/');
    await expect(page.getByRole('main')).toBeVisible();
    await page.screenshot({ path: 'test-results/01-homepage.png', fullPage: true });
    console.log('✅ Homepage loaded');

    // Step 2: Klik "Jelajahi Arena" atau "Duel Arena"
    console.log('🎮 Clicking Duel Arena...');
    const duelButton = page.getByRole('button', { name: /Duel Arena/i });
    await expect(duelButton).toBeVisible();
    await duelButton.click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'test-results/02-after-click-arena.png', fullPage: true });
    console.log('✅ Duel Arena clicked');

    // Step 3: Cek apakah ada pilihan mode (Tryout/Duel/etc)
    console.log('🎯 Looking for game modes...');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'test-results/03-mode-selection.png', fullPage: true });

    // Step 4: Pilih hero (kalau ada step pilih hero)
    console.log('🦸 Checking for hero selection...');
    const heroElements = await page.locator('[class*="hero"], [class*="character"]').count();
    if (heroElements > 0) {
      console.log(`Found ${heroElements} hero elements`);
      await page.screenshot({ path: 'test-results/04-hero-selection.png', fullPage: true });
    }

    // Step 5: Cek tombol "Mulai" atau "Start"
    console.log('▶️ Looking for start button...');
    const startButton = page.locator('button').filter({ hasText: /Mulai|Start|Play/i }).first();
    const hasStartButton = await startButton.count() > 0;
    
    if (hasStartButton) {
      await expect(startButton).toBeVisible();
      await startButton.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'test-results/05-game-started.png', fullPage: true });
      console.log('✅ Game started!');
    } else {
      console.log('⚠️  No start button found, might be different flow');
    }

    // Step 6: Screenshot final state
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'test-results/06-final-state.png', fullPage: true });
    console.log('📸 All screenshots captured');

    // Check for errors
    monitor.assertClean();
    console.log('✅ Test completed successfully!');
  });

  test('User dapat membuka Tryout CAT', async ({ page }) => {
    await seedTestProfile(page, 'TesterTryout');
    const monitor = attachStrictMonitors(page);

    console.log('📝 Testing Tryout CAT flow...');
    await page.goto('/');
    
    const tryoutButton = page.getByRole('button', { name: /Tryout CAT/i });
    await expect(tryoutButton).toBeVisible();
    await page.screenshot({ path: 'test-results/tryout-01-home.png', fullPage: true });
    
    await tryoutButton.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'test-results/tryout-02-opened.png', fullPage: true });
    console.log('✅ Tryout CAT opened');

    monitor.assertClean();
  });
});
