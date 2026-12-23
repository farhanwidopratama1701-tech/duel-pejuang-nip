import { test, expect } from '@playwright/test';
import { seedTestProfile } from './helpers';

test('meracik soal dari beberapa materi, sumber, dan subtopik', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  // Simulate room subscription locally without creating a live room.
  await page.route('**/realtime/v1/**', (route) => route.fulfill({ status: 200, body: '{}' }));
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (socket) => {
    socket.onMessage((raw) => {
      if (typeof raw !== 'string') return;
      const [join, ref, topic] = JSON.parse(raw) as [string, string, string];
      socket.send(JSON.stringify([join, ref, topic, 'phx_reply', { status: 'ok', response: {} }]));
    });
  });
  await seedTestProfile(page, 'HostRacikan');
  await page.goto('/');
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Lainnya' }).click();
    await page.getByRole('menuitem', { name: 'Teman & Ruang' }).click();
  } else {
    await page.getByRole('button', { name: 'Teman & Ruang' }).click();
  }

  await expect(page.getByText('Racik soal dari sumber & materi')).toHaveCount(0);
  await page.getByRole('button', { name: 'Buat Room Belajar' }).click();
  await page.getByRole('button', { name: /Mulai Diskusi/ }).click();
  await expect(page.getByRole('heading', { name: 'Pilih Materi & Subtopik Diskusi' })).toBeVisible();

  for (const category of ['TIU', 'TWK', 'TKP']) {
    await page.getByRole('button', { name: category, exact: true }).click();
  }
  await page.getByRole('spinbutton', { name: 'Jumlah soal TWK' }).fill('6');
  await page.getByRole('spinbutton', { name: 'Jumlah soal TKP' }).fill('8');
  await page.getByRole('button', { name: 'Tambah ke racikan' }).click();
  await expect(page.getByText('Total: 19 soal')).toBeVisible();
  await page.getByRole('button', { name: 'Mulai diskusi campuran' }).click();
  await page.getByRole('button', { name: 'Ganti Materi' }).click();

  const sources = page.getByRole('group', { name: 'Sumber soal' });
  await sources.getByRole('button').nth(1).click();
  await sources.getByRole('button').nth(2).click();
  await expect(sources.getByRole('button', { pressed: true })).toHaveCount(2);
  const topics = page.getByRole('group', { name: 'Subtopik (opsional)' });
  await topics.getByRole('button').nth(0).click();
  await topics.getByRole('button').nth(1).click();
  await page.getByRole('button', { name: 'Tambah ke racikan' }).click();
  await expect(page.getByText('Total: 29 soal')).toBeVisible();
  await page.getByRole('button', { name: 'Mulai diskusi campuran' }).click();
  await expect(page.getByRole('button', { name: 'Ganti Materi' })).toBeVisible();
});
