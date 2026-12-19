import { test, expect } from '@playwright/test';

test('pre-caches hero GLBs through the service worker on desktop', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 768, 'Hero model pre-warming is disabled on mobile to protect data usage.');

  await page.goto('/');

  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const modelUrls = [
            '/models/heroes/mobile/assassin-costume-v2.glb',
            '/models/heroes/mobile/healer-costume-v2.glb',
            '/models/heroes/mobile/tank-costume-v2.glb',
          ];
          const cacheNames = await caches.keys();
          const cachesToCheck = await Promise.all(cacheNames.map((name) => caches.open(name)));
          return Promise.all(
            modelUrls.map(async (url) => {
              for (const cache of cachesToCheck) {
                if (await cache.match(new URL(url, location.origin).href)) return true;
              }
              return false;
            })
          );
        }),
      { timeout: 30_000 }
    )
    .toEqual([true, true, true]);
});
