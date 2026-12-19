# HYPERSPACE — The Hypersphere, 15-second film

A silent 15.00-second film of chapter 05 of HYPERSPACE, rendered from the same Three.js scene the
site uses. The camera does the storytelling: seven shots, six hard cuts, no post transitions. The
MP4 is a local deliverable and is intentionally not committed; the capture page, tools, storyboard
and poster are.

| | |
| --- | --- |
| Film | `video/final/hypersphere-15s-1080p.mp4` — 15.00 s, 1920 × 1080, 24 fps, 360 frames, H.264 High 4.1, yuv420p, BT.709 (tv), faststart, no audio |
| Poster | `video/final/poster.jpg` — frame at t = 1.80 s |
| Storyboard | `video/storyboard.jpg` — 2400 px sheet, nine frames from the MP4 plus a camera map |
| Shot plan | `video/storyboard.md` — timecodes, camera moves, copy deck, QA notes |
| Capture page | `video.html` + `src/video.js` + `src/video.css` — dev-only route, not part of the site build |
| Tools | `video/tools/` — Chromium locator, frame renderer, encoder, stills, storyboard builder |

## Specs, verified by ffprobe

```
codec=h264  profile=High  level=41  1920x1080  yuv420p
r_frame_rate=24/1  nb_frames=360  duration=15.000000
color_range=tv  color_space=bt709  color_primaries=bt709  color_transfer=bt709
audio_streams=0  faststart=yes
```

## Storyboard

![Storyboard](storyboard.jpg)

The sheet is built from the finished MP4: nine stills at the selected timecodes plus a top-down XZ
plot of all seven camera moves. Shot details and the full copy deck live in `storyboard.md`.

## How it is made

The site scene (`src/scenes/HypersphereScene.js`) is mounted on a 1920 × 1080 stage together with
the starfield, bloom, vignette and grain from `src/main.js`. `video.js` adds a film timeline:

- `SHOTS` defines the seven shots and their cut times.
- `cameraFor(shot, lt)` returns `{ az, el, r, cx, cy, roll }`; the camera is placed on a sphere and
  the subject is offset with `camera.setViewOffset`.
- `flowAt(t)` and `densityAt(t)` schedule the flow speed and torus count.
- `phaseAt(t)` is a precomputed 240 Hz integral of the flow schedule, so phase is a pure function of
  time. `spin = 0.022 · t`.
- `setTime(t)` resets the scene to its base state, applies the schedule, renders one frame and
  updates the DOM overlays directly (no CSS animations, no randomness).
- In `?capture=1` the page stops its RAF loop, renders the requested timestamp, waits for fonts and
  sets `window.__VIDEO_READY__ = true`. `__VIDEO_APP.setTime(t)` is then deterministic and callable
  in any order.

## Rebuild

From the repository root:

```bash
npm install
npx vite --host 127.0.0.1 --port 5199 --strictPort
```

In a second terminal:

```bash
# 1. Render 360 JPEG frames (resumable; existing frames are skipped)
node video/tools/render_frames.mjs 24 0 15

# 2. Encode and verify the MP4 (fails if the spec drifts)
node video/tools/encode.mjs

# 3. Rebuild poster.jpg and storyboard.jpg from the finished MP4
node video/tools/make_storyboard.mjs
```

Useful extras:

```bash
# Review individual timestamps
node video/tools/still.mjs 1.8,3.6,6.0,8.1,10.3,12.2,14.2

# Software rendering fallback (slow, works without a GPU)
# PowerShell:
$env:VIDEO_SWIFTSHADER = "1"; node video/tools/render_frames.mjs 24 0 15
```

`video/tools/browser.mjs` locates Chromium in this order: `CHROME_PATH`, playwright-core's expected
build, installed Playwright browser revisions (newest first), then a system Chrome/Edge. If nothing
is found: `npx playwright-core install chromium`.

On this machine (RTX 2060 via ANGLE/D3D11) the 360-frame capture takes about 48 seconds at
0.13 s/frame; encoding adds about 17 seconds. SwiftShader is a fallback measured in minutes, not
seconds.

## Files and folders

```
video.html                  capture/preview page (dev only, 1920x1080 fixed stage)
src/video.js                film timeline, camera paths, overlays, capture API
src/video.css               film typography, HUD, cards, scrims, end card
video/storyboard.md         shot plan, camera map, copy deck, QA checklist
video/storyboard.jpg        storyboard sheet (tracked)
video/final/poster.jpg      poster frame (tracked)
video/final/*.mp4           final film (local, ignored by git)
video/tools/render_frames.mjs
video/tools/encode.mjs
video/tools/still.mjs
video/tools/make_storyboard.mjs
video/tools/browser.mjs
video/frames/               intermediate JPEGs (ignored)
video/stills/               review stills (ignored)
video/_verify/              QA extractions and sheet frames (ignored)
```

## Editing notes

- Change the cut times in `SHOTS` and update `storyboard.md` together; the encoder only checks
  frame count and duration, not the edit.
- The opening hero holds for 2.6 s because the title, lead, facts and instrument card all reveal
  inside that window. Keep the poster timestamp after 1.4 s, when the facts have landed.
- The density sweep in shot 05 is deliberately quantised: 5 → 12 families in seven steps. If you
  change its window, keep it inside the shot and let the card read the live values.
- Overlay copy must stay English-only and must not overlap the callouts; the callout cards flip
  left only when the right side would overflow the frame.
- The MP4 is excluded from git on purpose. Publish it as a release asset or host it separately.