# The Hypersphere — 15-second film storyboard

**Target:** `video/final/hypersphere-15s-1080p.mp4`
A silent, single-take film of the real `HypersphereScene` — chapter 05 of HYPERSPACE — captured
from the exhibit's own renderer. Every cut is a hard cut in camera; there are no post-production
transitions. The only finishing is the same bloom, vignette and grain the site uses.

| | |
| --- | --- |
| Duration | 15.00 s (360 frames at 24 fps) |
| Picture | 1920 × 1080, H.264 High 4.1, yuv420p, BT.709 (tv), faststart |
| Sound | none — built for muted autoplay |
| Cuts | 2.6 / 4.9 / 7.1 / 9.2 / 11.3 / 13.1 s — six cuts, seven shots |
| Source | `src/scenes/HypersphereScene.js`, stars and bloom from `src/main.js` |
| Capture page | `video.html`, `src/video.js`, `src/video.css` (dev-only, not in the site build) |
| Text | English only, every frame |

## Visual system

- Palette: background `#05060b`, paper `#f3eee3`, amber `#ffb350`, cyan `#64e2ff`, mint `#84efd0`.
- Type: Instrument Serif (display + italic gradient), Instrument Sans (copy), JetBrains Mono (HUD,
  labels, camera specs). All fonts bundled through Fontsource; no network fetches at runtime.
- Persistent HUD on shots 01–06: brand at top left, `3-SPHERE · HOPF FIBRATION · STEREOGRAPHIC MAP`
  pill at top right, shot label and a seven-notch progress hairline at the bottom. The HUD is off
  for the finale so the end card owns the frame.
- Lens: 36° vertical FOV, `camera.setViewOffset` moves the subject off-centre so copy can breathe.
  Bloom strength is per shot (0.44–0.52); a fixed vignette and a 6% procedural grain sit over the
  canvas.
- Every timestamp is a pure function of `t`: camera, sphere phase, spin, flow speed, torus count,
  reveal opacities and callout positions. The capture page stops its RAF loop in `?capture=1` and
  exposes `__VIDEO_APP.setTime(t)` so frames can be re-rendered in any order.

## Shot list

| # | Time | Frames | Shot | Camera | On screen | Job |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | 0.0 – 2.6 | 63 | **Hero** | az −9°→5° · el 9°→13° · R 17.0→15.4 · centre 1024→1010 / 528→522 | Eyebrow, “The Hypersphere / woven from circles”, lead, `S³ / 1 / ∞`, full flow-instrument card | Establish the object, the chapter and the instrument in one push-in |
| 02 | 2.6 – 4.9 | 55 | **Low orbit** | az 46°→−28° · el 34°→8° · R 12.8→10.8 · centre 960 / 548 | “Every pair of rings is linked exactly once.”, body, two tracked callouts | Show linking as a fact you can point at: outer amber torus and inner cyan fibres |
| 03 | 4.9 – 7.1 | 53 | **Core macro** | az 118°→165° · el −16°→6° · R 7.4→5.9 · roll −5°→3° · centre 960 / 540 | “A flat map of the 3-sphere.”, body, `MAP S³ → R³ · POLE AT ∞`, tracked streaming point | Make the stereographic projection physical: drift inside the map |
| 04 | 7.1 – 9.2 | 50 | **Overhead plan** | az 0°→14° · el 80°→52° · R 16.6→13.8 · centre 900 / 530 | “Nine torus families, nested pole to pole.”, body, stats 9 / 12 / 108 | Read the fibration as architecture from above, then descend |
| 05 | 9.2 – 11.3 | 51 | **Edge-on · live instrument** | az 18°→52° · el 4°→9° · R 15.2→13.0 · centre 915→895 / 530 | “Dial the density up, live.”, body, echo flow-instrument card | Show the dial doing real work: 5 families / 60 circles up to 12 / 144 |
| 06 | 11.3 – 13.1 | 43 | **Reverse low orbit** | az 205°→255° · el −22°→−5° · R 12.4→9.6 · centre 960 / 520 | “One rotation, every point.”, body, `LIVE FLOW SPEED 1.15× · 432 POINTS`, tracked point | Land the isoclinic rotation: all 432 points move together |
| 07 | 13.1 – 15.0 | 45 | **Pull-back & end card** | az 10°→−2° · el 14°→18° · R 12.8→17.6 · centre 960 / 530 | Brand, “The Hypersphere / woven from circles”, field-guide URL, chapter meta | Release the object and leave a readable card |

## Camera map

The top-down XZ plot in `storyboard.jpg` draws all seven moves at true azimuth and horizontal
distance `R · cos(el)`; hollow dots are starts, solid dots are ends. The hero and the finale both
sit near the front of the orbit, which is why their paths overlap at the bottom of the map.

- Front (+Z) is the site's default view; the camera crosses behind the object for shots 03 and 06.
- Shot 04 is the only high-elevation move: 80° down to 52°, which turns the nested tori into rings.
- Shot 03 rolls from −5° to +3° so the macro drift does not feel like a turntable.

## Flow, phase and density

The scene's flow speed is scheduled, not random:

| Window | Flow | Density |
| --- | --- | --- |
| 0.0 – 9.2 s | 0.38× | 9 families / 108 circles / 432 points |
| 9.2 – 11.3 s | 0.38× → 1.00× (lt 0.25 – 1.85) | 5 → 12 families (lt 0.82 – 1.97), 60 → 144 circles |
| 11.3 – 13.1 s | 1.15× | 9 / 108 / 432 |
| 13.1 – 15.0 s | 0.38× | 9 / 108 / 432 |

The stream phase is the integral of the flow schedule: `Φ(t) = ∫ flow(τ) · 0.075 dτ`, precomputed
at 240 Hz, then `phase = 0.13 + Φ(t)`. Spin is `0.022 · t` radians, applied to the scene group.
This keeps every frame reproducible without stepping the simulation.

## Tracked callouts

Callouts are anchored to real Hopf fibres, not to screen positions. For torus `j` of `n`, fibre
`k` of 12, angle `ψ`:

- `θ = 0.42 + (2.72 − 0.42) · j / (n − 1)`
- `φ = 2π · (k / 12 + j · 0.3819660113)`
- `(x1, x2, x3, x4) = (cos θ/2 · cos ψ, cos θ/2 · sin ψ, sin θ/2 · cos(ψ + φ), sin θ/2 · sin(ψ + φ))`
- local point = `(x1, x2, x3) / max(1 − x4, 0.075) · 0.86`, then transformed by the spinning group
  and projected with the live camera.

Anchors used in the film: shot 02 outer `j6 k11 ψ0.25`, inner `j0 k0 ψ0.40`; shot 03 point
`j8 k4 p3`; shot 06 point `j8 k0 p2`. Cards open to the right and only flip left when the right
side would leave the frame.

## Copy deck

1. `05 / 05 — THE 3-SPHERE — THE HYPERSPHERE` · **The Hypersphere / woven from circles** · “A circle
   bounds a 2D disk. A sphere bounds a 3D ball. A 3-sphere bounds a 4D ball — flattened into our
   space, it fills the room with rings, every one linked to every other.” · `S³ / 1 / ∞` ·
   FLOW INSTRUMENT card: 108 linked circles, 0.38×, 9 torus families.
2. **Every pair of rings / is linked exactly once.** · “108 great circles of the 3-sphere, drawn by
   stereographic projection. No two rings touch. Every two are linked.” · OUTER TORUS / INNER FIBRES.
3. **A flat map / of the 3-sphere.** · “The way a flat map unfolds the globe, stereographic projection
   unfolds S³ into three dimensions — every point of the hypersphere lands here, except the projection
   pole.” · STREAMING POINT — one of 432 points riding the fibres.
4. **Nine torus families, / nested pole to pole.** · “The Hopf fibration stretches S³ into nested tori.
   Each family carries 12 fibres; every fibre is a great circle, and every two circles are linked.” ·
   9 torus families / 12 fibres per family / 108 linked circles.
5. **Dial the density / up, live.** · “Torus families rebuild the fibration as you raise them — from
   5 families and 60 linked circles up to 12 and 144. Every ring stays linked to every other.”
6. **One rotation, / every point.** · “All 432 bright points stream along their fibres at the same rate
   — an isoclinic double rotation of the whole 3-sphere.” · LIVE FLOW SPEED 1.15× · 432 POINTS.
7. HYPERSPACE · **The Hypersphere / woven from circles** · A FIELD GUIDE TO THE FOURTH DIMENSION ·
   `guoyunfeifei.github.io/hypersphere-fourth-dimension` · 05 / 05 — THE 3-SPHERE · 108 LINKED CIRCLES ·
   THREE.JS · PROCEDURAL.

## QA

- `encode.mjs` gates the file: 360 frames, 15.00 s, 1920×1080, H.264 High, yuv420p, BT.709
  primaries/transfer/matrix, tv range, faststart, zero audio streams.
- Cut frames were inspected at both sides of every cut (2.55/2.65, 4.85/4.95, 7.05/7.15,
  9.15/9.25, 11.25/11.35, 13.05/13.15) plus every shot mid-point.
- Counts read from the finished MP4: 108 linked circles, 432 streaming points, 9 families,
  12 fibres per family, 5→12 density sweep, 60→144 circles, flow 0.38× / 1.00× / 1.15×.
- Poster is frame 43 (t = 1.80 s); the storyboard sheet is assembled from frames extracted from the
  final MP4, not from the capture page.