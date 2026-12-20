import { test, expect } from '@playwright/test';
import { seedTestProfile } from './helpers';

test('a friend joining by code appears in the host lobby in realtime', async ({ browser }) => {
  test.setTimeout(90_000);
  const hostContext = await browser.newContext({
    viewport: { width: 1365, height: 768 },
  });
  const friendContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const host = await hostContext.newPage();
  const friend = await friendContext.newPage();
  await seedTestProfile(host, 'HostRoomUji');
  await seedTestProfile(friend, 'TemanRoomUji');

  try {
    await host.goto('/');
    await host.getByRole('button', { name: 'Teman & Ruang' }).click();
    await host.getByRole('button', { name: 'Buat Room Belajar' }).click();
    await expect(host.getByText(/^ROOM [A-Z0-9-]+$/)).toBeVisible();
    const code = (await host.getByText(/^ROOM [A-Z0-9-]+$/).textContent())?.replace('ROOM ', '').trim();
    expect(code).toBeTruthy();

    await friend.goto('/');
    await friend.getByRole('button', { name: 'Lainnya' }).click();
    await friend.getByRole('menu', { name: 'Menu lainnya' })
      .getByRole('menuitem', { name: 'Teman & Ruang' })
      .click();
    await friend.getByPlaceholder('KODE ROOM').fill(code!);
    await friend.getByPlaceholder('KODE ROOM').press('Enter');

    await expect(host.getByText('2/20 peserta')).toBeVisible({ timeout: 20_000 });
    await expect(host.getByText('TemanRoomUji', { exact: true })).toBeVisible();
    await expect(friend.getByText('2/20 peserta')).toBeVisible({ timeout: 20_000 });
    await expect(friend.getByText('HostRoomUji', { exact: true })).toBeVisible();

    await friend.getByPlaceholder('Tulis diskusi...').fill('Tes diskusi realtime');
    await friend.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(host.getByText(/Tes diskusi realtime/)).toBeVisible({ timeout: 10_000 });
  } finally {
    await hostContext.close();
    await friendContext.close();
  }
});
