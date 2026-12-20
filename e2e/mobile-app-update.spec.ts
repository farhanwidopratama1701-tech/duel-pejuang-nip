import { expect, test } from '@playwright/test';
import { seedTestProfile } from './helpers';

test('mobile app checks and applies an update after returning to the foreground', async ({ browser }) => {
  test.setTimeout(60_000);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  let updateAvailable = false;
  let updateResponseSent = false;
  let pageLoads = 0;
  page.on('load', () => { pageLoads += 1; });
  await page.route('**/api/app-version', async (route) => {
    if (updateAvailable && !updateResponseSent) {
      updateResponseSent = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Cache-Control': 'no-store' },
        body: JSON.stringify({ version: 'mobile-resume-update-test' }),
      });
      return;
    }
    const response = await route.fetch();
    await route.fulfill({ response });
  });

  try {
    await seedTestProfile(page, 'UpdateHPUji');
    await page.goto('/');
    await expect(page.getByRole('main').getByRole('button', { name: 'Atur profil UpdateHPUji' })).toBeVisible();
    const initialLoadCount = pageLoads;
    updateAvailable = true;
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    await expect.poll(() => pageLoads, { timeout: 15_000 }).toBeGreaterThan(initialLoadCount);
    await expect(page.getByRole('main').getByRole('button', { name: 'Atur profil UpdateHPUji' })).toBeVisible();
  } finally {
    await context.close();
  }
});
