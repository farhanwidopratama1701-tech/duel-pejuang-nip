import { chromium, expect, test } from '@playwright/test';

test('public audio negotiates between desktop and mobile browsers', async () => {
  test.setTimeout(90_000);
  const browser = await chromium.launch({
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  });
  const hostContext = await browser.newContext({
    viewport: { width: 1365, height: 768 },
    permissions: ['microphone'],
  });
  const listenerContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    permissions: ['microphone'],
  });
  const host = await hostContext.newPage();
  const listener = await listenerContext.newPage();

  const seedProfile = async (page: typeof host, nickname: string) => {
    await page.addInitScript((name) => {
      window.localStorage.setItem('dpn_profile', JSON.stringify({ nickname: name, rankPoints: 150, winStreak: 0, selectedFormasi: 'umum' }));
    }, nickname);
    await page.goto('/');
  };

  try {
    await Promise.all([seedProfile(host, 'AudioHostUji'), seedProfile(listener, 'AudioHPUji')]);
    const hostOnline = host.getByRole('button', { name: /Lihat \d+ pengguna online/ });
    const listenerOnline = listener.getByRole('button', { name: /Lihat \d+ pengguna online/ });
    await expect(hostOnline).toBeVisible();
    await expect(listenerOnline).toBeVisible();
    await hostOnline.click();
    await listenerOnline.click();

    await Promise.all([
      host.getByRole('button', { name: 'Sound Public', exact: true }).first().click(),
      listener.getByRole('button', { name: 'Sound Public', exact: true }).first().click(),
    ]);
    // Reproduce the common real-device order: laptop mic starts first, then the
    // phone enables its mic after its remote audio connection is active.
    await host.getByRole('button', { name: 'Mic Public', exact: true }).first().click();
    if (process.env.PLAYWRIGHT_BASE_URL) {
      const hasLiveRemoteAudio = (page: typeof host) => page.locator('audio[data-dpn-public-audio]').evaluateAll((audios) =>
        audios.some((audio) => {
          const stream = (audio as HTMLAudioElement).srcObject as MediaStream | null;
          return stream?.getAudioTracks().some((track) => track.readyState === 'live') ?? false;
        })
      );
      await expect.poll(() => hasLiveRemoteAudio(listener), { timeout: 40_000 }).toBe(true);
    }
    await listener.getByRole('button', { name: 'Mic Public', exact: true }).first().click();
    if (process.env.PLAYWRIGHT_BASE_URL) {
      const hasLiveRemoteAudio = (page: typeof host) => page.locator('audio[data-dpn-public-audio]').evaluateAll((audios) =>
        audios.some((audio) => {
          const stream = (audio as HTMLAudioElement).srcObject as MediaStream | null;
          return stream?.getAudioTracks().some((track) => track.readyState === 'live') ?? false;
        })
      );
      await expect.poll(() => hasLiveRemoteAudio(host), { timeout: 40_000 }).toBe(true);
    }
    await expect(listener.locator('p').filter({ hasText: 'AudioHostUji' }).last()).toBeVisible({ timeout: 20_000 });
  } finally {
    await hostContext.close();
    await listenerContext.close();
    await browser.close();
  }
});
