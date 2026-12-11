// Live audit: console errors, network failures, WebGL, key routes (desktop + mobile)
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const BASE = 'https://duel-pejuang-nip.vercel.app';
const OUT = 'test-results/live-audit';
fs.mkdirSync(OUT, { recursive: true });

const routes = ['/', '/latihan-soal', '/materi', '/tryout-cat-cpns', '/panduan', '/share'];

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const report = [];

for (const [label, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['mobile', { width: 390, height: 844 }],
]) {
  const ctx = await browser.newContext({ viewport, isMobile: label === 'mobile', hasTouch: label === 'mobile' });
  for (const route of routes) {
    const page = await ctx.newPage();
    const errors = [];
    const failed = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 220));
    });
    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e).slice(0, 220)));
    page.on('response', (r) => {
      if (r.status() >= 400) failed.push(`${r.status()} ${r.url().replace(BASE, '')}`);
    });

    const t0 = Date.now();
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 45000 });
    } catch {
      errors.push('NAV_TIMEOUT');
    }
    const loadMs = Date.now() - t0;
    await page.waitForTimeout(1200);

    const info = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      const hasCanvas = !!canvas;
      const gl = hasCanvas ? !!(canvas.getContext('webgl2') || canvas.getContext('webgl')) : false;
      return {
        title: document.title.slice(0, 90),
        h1: (document.querySelector('h1')?.textContent || '').trim().slice(0, 90),
        hasCanvas,
        gl,
        bodyLen: document.body.innerText.length,
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        buttons: document.querySelectorAll('button').length,
        imgsBroken: Array.from(document.images).filter((i) => i.complete && i.naturalWidth === 0).length,
      };
    });

    const slug = route === '/' ? 'home' : route.replace(/\//g, '_').replace(/^_/, '');
    await page.screenshot({ path: `${OUT}/${label}${slug}.png`, fullPage: false });

    report.push({ label, route, loadMs, ...info, errors: [...new Set(errors)].slice(0, 6), failed: [...new Set(failed)].slice(0, 6) });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
for (const r of report) {
  console.log(
    `\n[${r.label}] ${r.route}  ${r.loadMs}ms  canvas=${r.hasCanvas} gl=${r.gl} text=${r.bodyLen} overflow=${r.scrollW > r.clientW ? r.scrollW - r.clientW + 'px' : 'no'}`
  );
  if (r.h1) console.log(`  h1: ${r.h1}`);
  if (r.errors.length) console.log('  ERR:', r.errors.join(' | '));
  if (r.failed.length) console.log('  FAIL:', r.failed.join(' | '));
}
