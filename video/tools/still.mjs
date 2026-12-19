/* Renders individual film stills from the capture page for framing and copy review.

   Usage: node video/tools/still.mjs <t1,t2,...> [outDir=video/stills] [url] */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launchOptions } from './browser.mjs';

const times = (process.argv[2] || '1.8').split(',').map(Number).filter((n) => Number.isFinite(n));
const outDir = path.resolve(process.argv[3] || path.join(ROOT, 'video', 'stills'));
const url = process.argv[4] || process.env.VIDEO_URL || 'http://127.0.0.1:5199/video.html?capture=1';
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch(launchOptions());
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const logs = [];
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') logs.push('CONSOLE: ' + m.text());
});
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__VIDEO_READY__ === true, null, { timeout: 90000 });

for (const t of times) {
  const state = await page.evaluate(async (tt) => {
    window.__VIDEO_APP.setTime(tt);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return window.__VIDEO_APP.state();
  }, t);
  const file = path.join(outDir, 't_' + t.toFixed(2) + '.jpg');
  await page.screenshot({ path: file, type: 'jpeg', quality: 90 });
  console.log('t=' + t.toFixed(2) + ' -> ' + path.relative(ROOT, file) + ' | shot ' + state.shot + ' ' + state.shotId + ' | rings ' + state.rings + ' | points ' + state.points + ' | flow ' + state.flowSpeed.toFixed(2));
}
if (logs.length) console.log([...new Set(logs)].join('\n'));
await browser.close();
