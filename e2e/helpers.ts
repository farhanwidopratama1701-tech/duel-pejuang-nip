import { expect, type Page } from '@playwright/test';

export function attachStrictMonitors(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('response', (res) => {
    const url = res.url();
    if (url.startsWith('http://127.0.0.1:3100') && res.status() >= 400) {
      serverErrors.push(`${res.status()} ${url}`);
    }
  });

  return {
    assertClean: () => {
      expect(pageErrors, `Uncaught page errors: ${pageErrors.join('; ')}`).toEqual([]);
      expect(serverErrors, `Same-origin HTTP >= 400: ${serverErrors.join('; ')}`).toEqual([]);
    },
  };
}

export async function expectNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

export async function seedTestProfile(page: Page, nickname = 'PejuangUji') {
  await page.addInitScript((name) => {
    window.localStorage.setItem(
      'dpn_player_profile',
      JSON.stringify({
        nickname: name,
        rankPoints: 150,
        winStreak: 2,
        selectedFormasi: 'umum',
      })
    );
  }, nickname);
}
