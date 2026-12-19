/* Locates a Chromium build for the film tools without hard-coding any machine path.
   Order: CHROME_PATH -> playwright-core's expected build -> installed Playwright cache
   (newest chromium-* revision first) -> a system Chrome / Edge. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..');
const require = createRequire(path.join(ROOT, 'package.json'));

function playwrightCandidates() {
  const found = [];
  try {
    const { chromium } = require('playwright-core');
    found.push(chromium.executablePath());
  } catch {
    /* playwright-core is optional in this helper */
  }
  const caches = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.platform === 'win32' ? path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright') : null,
    process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright') : null,
    path.join(os.homedir(), '.cache', 'ms-playwright'),
  ].filter(Boolean);
  const layouts = [
    ['chrome-win64', 'chrome.exe'],
    ['chrome-win', 'chrome.exe'],
    ['chrome-linux64', 'chrome'],
    ['chrome-linux', 'chrome'],
    ['chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'],
    ['chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'],
  ];
  for (const cache of caches) {
    if (!fs.existsSync(cache)) continue;
    const revisions = fs
      .readdirSync(cache)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const rev of revisions) {
      for (const parts of layouts) found.push(path.join(cache, rev, ...parts));
    }
  }
  return found;
}

function systemBrowsers() {
  if (process.platform === 'win32') {
    const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    return roots.flatMap((r) => [
      path.join(r, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(r, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    ]);
  }
  if (process.platform === 'darwin') {
    return [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ];
  }
  return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
}

export function resolveChromium() {
  const list = [process.env.CHROME_PATH, ...playwrightCandidates(), ...systemBrowsers()].filter(Boolean);
  const hit = list.find((candidate) => fs.existsSync(candidate));
  if (!hit) {
    throw new Error('No Chromium found. Run "npx playwright-core install chromium" or set CHROME_PATH to a Chrome/Chromium executable.');
  }
  return hit;
}

export function launchOptions(extra = {}) {
  const base = [
    '--force-device-scale-factor=1',
    '--hide-scrollbars',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ];
  let gpu;
  if (process.env.VIDEO_SWIFTSHADER === '1') {
    gpu = ['--use-angle=swiftshader', '--enable-webgl', '--disable-gpu-sandbox'];
  } else if (process.platform === 'win32') {
    gpu = ['--use-angle=d3d11'];
  } else if (process.platform === 'darwin') {
    gpu = ['--use-angle=metal'];
  } else {
    gpu = [];
  }
  return { executablePath: resolveChromium(), headless: true, args: [...base, ...gpu, ...(extra.args || [])] };
}
