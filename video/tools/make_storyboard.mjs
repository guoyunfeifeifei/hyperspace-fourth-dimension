/* Builds video/storyboard.jpg (and refreshes video/final/poster.jpg) from the finished MP4.
   Frames are extracted with ffmpeg, composed into an HTML sheet using the project's bundled
   Instrument Serif / Instrument Sans / JetBrains Mono faces, then screenshotted with Chromium.

   Usage: node video/tools/make_storyboard.mjs [mp4=video/final/hypersphere-15s-1080p.mp4] [out=video/storyboard.jpg] */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ROOT, launchOptions } from './browser.mjs';

const mp4 = path.resolve(process.argv[2] || path.join(ROOT, 'video', 'final', 'hypersphere-15s-1080p.mp4'));
const outJpg = path.resolve(process.argv[3] || path.join(ROOT, 'video', 'storyboard.jpg'));
const posterJpg = path.join(ROOT, 'video', 'final', 'poster.jpg');
const tmpDir = path.join(ROOT, 'video', '_verify');
fs.mkdirSync(tmpDir, { recursive: true });
fs.mkdirSync(path.dirname(outJpg), { recursive: true });
if (!fs.existsSync(mp4)) {
  console.error('Missing film: ' + mp4 + ' (run video/tools/encode.mjs first)');
  process.exit(1);
}

const SHEET_W = 2400;
const POSTER_T = 1.8;

const CELLS = [
  { n: '01', name: 'HERO', span: '00.0 – 02.6 s', t: 1.8, color: '#64e2ff', sub: 'One push-in over the full fibration.', cam: 'az −9°→5° · el 9°→13° · R 17.0→15.4 · 108 circles' },
  { n: '02', name: 'LOW ORBIT', span: '02.6 – 04.9 s', t: 4.35, color: '#ffb350', sub: 'Counter-orbit; two tracked fibre callouts.', cam: 'az 46°→−28° · el 34°→8° · R 12.8→10.8' },
  { n: '03', name: 'CORE MACRO', span: '04.9 – 07.1 s', t: 6.2, color: '#64e2ff', sub: 'Drift behind the pole into the bright core.', cam: 'az 118°→165° · el −16°→6° · R 7.4→5.9 · roll −5°→3°' },
  { n: '04', name: 'OVERHEAD PLAN', span: '07.1 – 09.2 s', t: 8.1, color: '#84efd0', sub: 'Top-down descent over nine nested tori.', cam: 'az 0°→14° · el 80°→52° · R 16.6→13.8' },
  { n: '05A', name: 'EDGE-ON · SPARSE', span: '09.2 – 11.3 s', t: 9.8, color: '#ffb350', sub: '5 torus families, 60 linked circles.', cam: 'az 18°→24° · el 4°→5° · R 15.2→14.8 · flow 0.46×' },
  { n: '05B', name: 'EDGE-ON · DENSE', span: '09.2 – 11.3 s', t: 11.18, color: '#ffb350', sub: 'Density sweeps up to 12 families, 144 circles.', cam: 'az 52° · el 9° · R 13.0 · flow 1.00×' },
  { n: '06', name: 'REVERSE LOW ORBIT', span: '11.3 – 13.1 s', t: 12.4, color: '#64e2ff', sub: 'Back side: one rotation carries 432 points.', cam: 'az 205°→255° · el −22°→−5° · R 12.4→9.6 · flow 1.15×' },
  { n: '07A', name: 'PULL-BACK', span: '13.1 – 15.0 s', t: 13.55, color: '#f3eee3', sub: 'Cut to the pull-back; end card builds.', cam: 'az 10°→−2° · el 14°→18° · R 12.8→17.6 · HUD off' },
  { n: '07B', name: 'END CARD', span: '13.1 – 15.0 s', t: 14.7, color: '#f3eee3', sub: 'Brand, title, URL and chapter meta, held.', cam: 'az −1° · el 18° · R 17.3 · bloom 0.46' },
];

/* Camera moves in (azimuth, elevation, radius) space - mirrors cameraFor() in src/video.js */
const MOVES = [
  { id: '01', color: '#f3eee3', az: [-9, 5], el: [9, 13], r: [17.0, 15.4], lx: -24, ly: -3 },
  { id: '02', color: '#ffb350', az: [46, -28], el: [34, 8], r: [12.8, 10.8], lx: -8, ly: 15 },
  { id: '03', color: '#64e2ff', az: [118, 165], el: [-16, 6], r: [7.4, 5.9], lx: -6, ly: -9 },
  { id: '04', color: '#84efd0', az: [0, 14], el: [80, 52], r: [16.6, 13.8], lx: -22, ly: -6 },
  { id: '05', color: '#ffb350', az: [18, 52], el: [4, 9], r: [15.2, 13.0], lx: 15, ly: 4 },
  { id: '06', color: '#64e2ff', az: [205, 255], el: [-22, -5], r: [12.4, 9.6], lx: -17, ly: 3 },
  { id: '07', color: '#f3eee3', az: [10, -2], el: [14, 18], r: [12.8, 17.6], lx: 30, ly: -2 },
];

function grab(t, out, q = 2) {
  const args = ['-loglevel', 'error', '-y', '-ss', t.toFixed(3), '-i', mp4, '-frames:v', '1', '-q:v', String(q), out];
  const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg failed to extract t=' + t);
}

grab(POSTER_T, posterJpg, 2);
console.log('poster  -> ' + path.relative(ROOT, posterJpg) + ' (t=' + POSTER_T.toFixed(2) + 's)');
for (let i = 0; i < CELLS.length; i += 1) grab(CELLS[i].t, path.join(tmpDir, 'sb_' + String(i).padStart(2, '0') + '.jpg'), 2);

function cameraMapSvg() {
  const W = 444;
  const H = 250;
  const cx = 222;
  const cy = 126;
  const scale = 100 / 16.9;
  const rad = Math.PI / 180;
  const ease = (p) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, p)));
  const parts = [];
  for (const d of [5, 10, 15]) {
    parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (d * scale).toFixed(1) + '" fill="none" stroke="rgba(243,238,227,0.09)" stroke-width="1" />');
  }
  parts.push('<line x1="' + (cx - 112) + '" y1="' + cy + '" x2="' + (cx + 112) + '" y2="' + cy + '" stroke="rgba(243,238,227,0.07)" />');
  parts.push('<line x1="' + cx + '" y1="' + (cy - 112) + '" x2="' + cx + '" y2="' + (cy + 112) + '" stroke="rgba(243,238,227,0.07)" />');
  const labels = [];
  for (const m of MOVES) {
    const pts = [];
    for (let i = 0; i <= 32; i += 1) {
      const p = ease(i / 32);
      const az = (m.az[0] + (m.az[1] - m.az[0]) * p) * rad;
      const el = (m.el[0] + (m.el[1] - m.el[0]) * p) * rad;
      const r = m.r[0] + (m.r[1] - m.r[0]) * p;
      const d = r * Math.cos(el) * scale;
      pts.push([cx + d * Math.sin(az), cy + d * Math.cos(az)]);
    }
    const poly = pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
    parts.push('<polyline points="' + poly + '" fill="none" stroke="' + m.color + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" />');
    const [sx, sy] = pts[0];
    const [ex, ey] = pts[pts.length - 1];
    parts.push('<circle cx="' + sx.toFixed(1) + '" cy="' + sy.toFixed(1) + '" r="3.2" fill="#05060b" stroke="' + m.color + '" stroke-width="1.5" />');
    parts.push('<circle cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="3.4" fill="' + m.color + '" />');
    labels.push({ id: m.id, color: m.color, x: ex + m.lx, y: ey + m.ly });
  }
  for (const l of labels) {
    parts.push('<text x="' + l.x.toFixed(1) + '" y="' + l.y.toFixed(1) + '" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700" fill="' + l.color + '" stroke="#05060b" stroke-width="3" paint-order="stroke" letter-spacing="0.06em">' + l.id + '</text>');
  }
  parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="4.2" fill="none" stroke="#ffb350" stroke-width="1.4" />');
  parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="1.4" fill="#ffb350" />');
  const tag = (x, y, text, anchor) => '<text x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="500" letter-spacing="0.16em" fill="#6f758a">' + text + '</text>';
  parts.push(tag(cx, H - 6, 'FRONT  +Z', 'middle'));
  parts.push(tag(cx, 13, 'BACK  -Z', 'middle'));
  parts.push(tag(W - 8, cy - 6, '+X', 'end'));
  parts.push(tag(8, cy - 6, '-X', 'start'));
  parts.push(tag(10, 16, 'TOP-DOWN  XZ', 'start'));
  return '<svg class="map" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-label="Top-down camera map of the seven shots">' + parts.join('') + '</svg>';
}

const BRAND_MARK = '<svg viewBox="0 0 40 40" fill="none"><path d="M20 4 34 12v16L20 36 6 28V12z"/><path d="M20 12 27 16v8l-7 4-7-4v-8z"/><path d="M20 4v8M6 12l7 4M6 28l7-4M20 36v-8M34 12l-7 4M34 28l-7-4"/></svg>';

const cellsHtml = CELLS.map((c, i) => {
  const isMap = i === 0 && false;
  void isMap;
  return (
    '<article class="cell">' +
    '<div class="thumb"><img src="/frames/sb_' + String(i).padStart(2, '0') + '.jpg" alt=""></div>' +
    '<div class="cap">' +
    '<div class="cap-top"><span class="num" style="color:' + c.color + '">' + c.n + '</span><span class="name">' + c.name + '</span><span class="span">' + c.span + ' · t ' + c.t.toFixed(2) + ' s</span></div>' +
    '<div class="sub">' + c.sub + '</div>' +
    '<div class="cam">' + c.cam + '</div>' +
    '</div></article>'
  );
}).join('\n');

const mapCell =
  '<article class="cell cell--map">' +
  '<div class="thumb thumb--map">' + cameraMapSvg() + '</div>' +
  '<div class="cap">' +
  '<div class="cap-top"><span class="num" style="color:#84efd0">MAP</span><span class="name">CAMERA MAP</span><span class="span">XZ PLAN · 7 MOVES</span></div>' +
  '<div class="sub">Seven moves around the subject.</div>' +
  '<div class="cam">hollow = start · solid = end · rings at 5 / 10 / 15 units</div>' +
  '</div></article>';

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>HYPERSPACE - The Hypersphere - Storyboard</title>
<style>
@font-face { font-family: 'Instrument Serif'; font-style: normal; font-weight: 400; src: url('/fonts/serif.woff2') format('woff2'); }
@font-face { font-family: 'Instrument Serif'; font-style: italic; font-weight: 400; src: url('/fonts/serif-italic.woff2') format('woff2'); }
@font-face { font-family: 'Instrument Sans'; font-style: normal; font-weight: 400 700; src: url('/fonts/sans.woff2') format('woff2'); }
@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 100 800; src: url('/fonts/mono.woff2') format('woff2'); }
:root { --bg:#05060b; --paper:#f3eee3; --dim:#d9d4c9; --muted:#979caf; --muted-2:#6f758a; --line:rgba(243,238,227,0.125); --line-2:rgba(243,238,227,0.24); --cyan:#64e2ff; --amber:#ffb350; --mint:#84efd0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #05060b; color: var(--paper); font-family: 'Instrument Sans', sans-serif; -webkit-font-smoothing: antialiased; }
.sheet { width: ${SHEET_W}px; padding: 44px 48px 38px; background:
  radial-gradient(1100px 360px at 8% -6%, rgba(255,179,80,0.08), transparent 70%),
  radial-gradient(1000px 360px at 92% -6%, rgba(100,226,255,0.08), transparent 70%),
  #05060b; }
.masthead { display: flex; align-items: flex-end; justify-content: space-between; gap: 32px; padding-bottom: 20px; border-bottom: 1px solid var(--line); }
.brand { display: flex; align-items: center; gap: 16px; }
.brand svg { width: 46px; height: 46px; }
.brand svg path { stroke: #f3eee3; stroke-width: 1.35; stroke-linejoin: round; stroke-linecap: round; fill: none; }
.brand-name { font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 23px; letter-spacing: 0.32em; line-height: 1; }
.brand-sub { margin-top: 8px; font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 11px; letter-spacing: 0.2em; color: var(--muted); text-transform: uppercase; }
.specs { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 12px; letter-spacing: 0.17em; text-transform: uppercase; color: var(--muted); }
.specs b { color: var(--dim); font-weight: 600; }
.specs i { display: inline-block; width: 4px; height: 4px; border-radius: 50%; background: var(--amber); margin: 0 9px 2px; }
.specs .row2 i { background: var(--cyan); }
.heading { display: flex; align-items: baseline; justify-content: space-between; gap: 24px; padding: 24px 0 26px; }
.heading h1 { margin: 0; font-family: 'Instrument Serif', serif; font-weight: 400; font-size: 66px; line-height: 0.95; letter-spacing: -0.02em; }
.heading h1 em { font-style: italic; font-size: 0.62em; letter-spacing: -0.012em; background: linear-gradient(94deg, #f7eddb 0%, #ffd49a 46%, #8fe9ff 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.heading .chapter { font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 12.5px; letter-spacing: 0.2em; color: var(--amber); text-transform: uppercase; white-space: nowrap; }
.grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 30px 20px; }
.cell { display: flex; flex-direction: column; min-width: 0; }
.thumb { position: relative; aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; border: 1px solid rgba(243,238,227,0.16); background: #04050a; box-shadow: 0 18px 44px rgba(0,0,0,0.5); }
.thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.thumb--map { background: radial-gradient(60% 80% at 50% 50%, rgba(100,226,255,0.05), transparent 70%), #060810; display: grid; place-items: stretch; }
.thumb--map svg { display: block; width: 100%; height: 100%; }
.cap { padding: 13px 2px 0; }
.cap-top { display: flex; align-items: baseline; gap: 10px; }
.num { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 14px; letter-spacing: 0.08em; }
.name { font-weight: 650; font-size: 18px; letter-spacing: 0.05em; text-transform: uppercase; color: var(--paper); white-space: nowrap; }
.span { margin-left: auto; font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 10.5px; letter-spacing: 0.08em; color: var(--muted-2); text-transform: uppercase; white-space: nowrap; }
.sub { margin-top: 9px; min-height: 26px; font-family: 'Instrument Serif', serif; font-style: italic; font-weight: 400; font-size: 23px; line-height: 1.12; color: var(--dim); }
.cam { margin-top: 8px; font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 10.5px; letter-spacing: 0.09em; color: var(--muted); text-transform: uppercase; white-space: nowrap; }
.footer { display: flex; align-items: center; justify-content: space-between; margin-top: 30px; padding-top: 16px; border-top: 1px solid var(--line); font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 10.5px; letter-spacing: 0.15em; color: var(--muted-2); text-transform: uppercase; }
.footer b { color: var(--muted); font-weight: 500; }
</style></head>
<body><div class="sheet">
  <header class="masthead">
    <div class="brand">${BRAND_MARK}<div><div class="brand-name">HYPERSPACE</div><div class="brand-sub">The Hypersphere · 15-second film · storyboard</div></div></div>
    <div class="specs">
      <span><b>1920 × 1080</b><i></i><b>24 fps</b><i></i><b>15.00 s</b><i></i><b>360 frames</b><i></i>H.264 High<i></i>yuv420p<i></i>BT.709</span>
      <span class="row2">Silent<i></i>One continuous take<i></i>Cut in camera, all cuts hard<i></i>English only</span>
    </div>
  </header>
  <div class="heading">
    <h1>Storyboard <em>— seven moves around the Hopf fibration</em></h1>
    <span class="chapter">05 / 05 — The 3-sphere</span>
  </div>
  <main class="grid">
${cellsHtml}
${mapCell}
  </main>
  <footer class="footer">
    <span><b>Frames extracted from video/final/hypersphere-15s-1080p.mp4</b> · the real HypersphereScene rendered at 1920×1080 in headless Chromium</span>
    <span>HYPERSPACE · 05 / 05 — THE HYPERSPHERE · WOVEN FROM CIRCLES</span>
  </footer>
</div></body></html>`;

const fontFiles = {
  '/fonts/serif.woff2': path.join(ROOT, 'node_modules', '@fontsource', 'instrument-serif', 'files', 'instrument-serif-latin-400-normal.woff2'),
  '/fonts/serif-italic.woff2': path.join(ROOT, 'node_modules', '@fontsource', 'instrument-serif', 'files', 'instrument-serif-latin-400-italic.woff2'),
  '/fonts/sans.woff2': path.join(ROOT, 'node_modules', '@fontsource-variable', 'instrument-sans', 'files', 'instrument-sans-latin-wght-normal.woff2'),
  '/fonts/mono.woff2': path.join(ROOT, 'node_modules', '@fontsource-variable', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-wght-normal.woff2'),
};
for (const [key, file] of Object.entries(fontFiles)) {
  if (!fs.existsSync(file)) throw new Error('Missing bundled font for the sheet: ' + key + ' -> ' + file);
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  if (pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (fontFiles[pathname]) {
    res.writeHead(200, { 'content-type': 'font/woff2' });
    res.end(fs.readFileSync(fontFiles[pathname]));
    return;
  }
  if (pathname.startsWith('/frames/')) {
    const file = path.join(tmpDir, path.basename(pathname));
    if (fs.existsSync(file)) {
      res.writeHead(200, { 'content-type': 'image/jpeg' });
      res.end(fs.readFileSync(file));
      return;
    }
  }
  res.writeHead(404);
  res.end('not found');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port + '/';

const browser = await chromium.launch(launchOptions());
try {
  const page = await browser.newPage({ viewport: { width: SHEET_W, height: 1200 }, deviceScaleFactor: 1 });
  await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.evaluate(() => Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => null))));
  const size = await page.evaluate(() => {
    const r = document.querySelector('.sheet').getBoundingClientRect();
    return { w: Math.ceil(r.width), h: Math.ceil(r.height) };
  });
  await page.setViewportSize({ width: size.w, height: size.h });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({ path: outJpg, type: 'jpeg', quality: 93, clip: { x: 0, y: 0, width: size.w, height: size.h } });
  console.log('sheet   -> ' + path.relative(ROOT, outJpg) + ' (' + size.w + ' x ' + size.h + ', ' + (fs.statSync(outJpg).size / 1024).toFixed(0) + ' KB)');
} finally {
  await browser.close();
  server.close();
}