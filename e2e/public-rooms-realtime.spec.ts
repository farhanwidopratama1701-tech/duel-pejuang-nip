import { test, expect } from '@playwright/test';
import { seedTestProfile } from './helpers';

test('room arena publik muncul dan dapat digabung dari sesi mobile', async ({ browser }) => {
  test.setTimeout(120_000);
  const hostContext = await browser.newContext({ viewport: { width: 1365, height: 768 } });
  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  await seedTestProfile(host, 'HostPublikUji');
  await seedTestProfile(guest, 'TamuPublikUji');
  try {
    await Promise.all([host.goto('/'), guest.goto('/')]);
    await Promise.all([host, guest].map(async (page) => {
      await expect(async () => {
        if (!(await page.getByRole('heading', { name: 'Arena Mabar' }).isVisible())) {
          await page.getByRole('button', { name: 'Duel Arena', exact: true }).click();
        }
        await expect(page.getByRole('heading', { name: 'Arena Mabar' })).toBeVisible({ timeout: 2000 });
      }).toPass({ timeout: 30000 });
    }));
    await expect(guest.getByText(/Room Terbuka \(/)).toBeVisible();
    await host.getByRole('button', { name: /BUAT ROOM/i }).click();
    await expect(host.getByText('Room Terbuka (Tampil di Lobi)')).toBeVisible({ timeout: 30_000 });
    const listing = guest.getByTestId('arena-open-room').filter({ hasText: 'HostPublikUji' });
    await expect(listing).toBeVisible({ timeout: 30_000 });
    await listing.getByRole('button', { name: 'Gabung', exact: true }).click();
    await expect(host.getByText('TamuPublikUji', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
  } finally {
    for (const page of [guest, host]) {
      const exit = page.getByRole('button', { name: 'Keluar Room' });
      if (await exit.isVisible().catch(() => false)) await exit.click().catch(() => {});
    }
    await Promise.all([hostContext.close(), guestContext.close()]);
  }
});
