/* Deterministic frame capture for the HYPERSPACE 15 s film.
   The capture page draws every timestamp as a pure function of t, so frames can be
   rendered in any order and resumed after an interruption.

   Usage:  node video/tools/render_frames.mjs [fps=24] [startSec=0] [endSec=15] [outDir=video/frames]
   Env:    VIDEO_URL   capture page URL (default http://127.0.0.1:5199/video.html?capture=1)
           VIDEO_QUALITY  JPEG quality 1-100 (default 95)
           CHROME_PATH / VIDEO_SWIFTSHADER=1 (see browser.mjs) */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launchOptions } from './browser.mjs';

const args = process.argv.slice(2);
const fps = Number(args[0] || 24);
const startSec = Number(args[1] || 0);
const endSec = Number(args[2] || 15);
const outDir = path.resolve(args[3] || path.join(ROOT, 'video', 'frames'));
const quality = Number(process.env.VIDEO_QUALITY || 95);
const url = process.env.VIDEO_URL || 'http://127.0.0.1:5199/video.html?capture=1';
const DURATION = 15.0;
const TOTAL = Math.round(DURATION * fps);
const startFrame = Math.max(0, Math.floor(startSec * fps + 1e-6));
const endFrame = Math.min(TOTAL, Math.ceil(endSec * fps - 1e-6));
const MIN_BYTES = 20000;
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch(launchOptions());
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const logs = [];
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
page.on('console', (m) => {
  if (m.type() === 'error') logs.push('CONSOLE: ' + m.text());
});
page.on('requestfailed', (r) => logs.push('REQFAIL: ' + r.url()));

const opened = Date.now();
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__VIDEO_READY__ === true, null, { timeout: 90000 });

const meta = await page.evaluate(() => {
  const app = window.__VIDEO_APP;
  const gl = document.getElementById('stage').getContext('webgl2');
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return {
    fps: app.fps,
    frames: app.frames,
    duration: app.duration,
    gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
  };
});
if (meta.fps !== fps || meta.frames !== TOTAL) {
  throw new Error('Capture page advertises ' + meta.fps + ' fps / ' + meta.frames + ' frames, expected ' + fps + ' / ' + TOTAL);
}
console.log('ready in ' + ((Date.now() - opened) / 1000).toFixed(2) + 's | ' + meta.duration + 's @ ' + fps + ' fps | GPU: ' + meta.gpu);

const t0 = Date.now();
let rendered = 0;
let skipped = 0;
for (let f = startFrame; f < endFrame; f += 1) {
  const file = path.join(outDir, 'f_' + String(f).padStart(5, '0') + '.jpg');
  if (fs.existsSync(file) && fs.statSync(file).size > MIN_BYTES) {
    skipped += 1;
    continue;
  }
  const t = f / fps;
  await page.evaluate(async (tt) => {
    window.__VIDEO_APP.setTime(tt);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }, t);
  await page.screenshot({ path: file, type: 'jpeg', quality });
  rendered += 1;
  if (rendered % 15 === 0 || f === endFrame - 1) {
    const elapsed = (Date.now() - t0) / 1000;
    const per = elapsed / rendered;
    const eta = Math.max(0, (endFrame - f - 1)) * per;
    console.log(
      'frame ' + f + '/' + (TOTAL - 1) + ' (' + t.toFixed(3) + 's) | ' + per.toFixed(2) + ' s/frame | elapsed ' +
        elapsed.toFixed(0) + 's | eta ' + eta.toFixed(0) + 's',
    );
  }
}
if (logs.length) console.log([...new Set(logs)].join('\n'));
await browser.close();
console.log('done ' + startFrame + '..' + (endFrame - 1) + ' | rendered ' + rendered + ' | skipped ' + skipped + ' | ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
