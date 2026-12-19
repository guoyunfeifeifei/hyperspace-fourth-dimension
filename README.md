# HYPERSPACE — A Field Guide to the Fourth Dimension

An interactive Three.js exhibit that lets you *feel* what four-dimensional space is actually like.
Five procedural instruments translate 4D geometry into something our three-dimensional eyes can read: meet the
**Dweller**, a speculative humanoid species built along the fourth spatial axis, as a projected **4D shadow** and as a
true **3D cross-section**; then tumble a tesseract's **shadow**, pass one through our space, spin a **24-cell** in two
planes at once and explore a **hypersphere woven from circles**.

Everything is generated in code — no models, no image textures, no stock assets — and every word of UI copy,
code commentary and documentation is in English.

![The Dweller in 4D Shadow](screenshots/01-dweller-shadow-1440x900.png)

---

## Quick start

```bash
npm install        # installs three, vite and the bundled Fontsource fonts
npm run dev        # dev server  -> http://127.0.0.1:5188
npm run build      # production bundle in dist/
npm run preview    # serve the build -> http://127.0.0.1:4188
npm run check:math # self-check of the 4D geometry kernels and the Dweller specimen
```

`npm start` is an alias for `npm run dev`. Requires Node.js 20 or newer (verified on Node 26.13, npm 11, Windows 11).

Runtime dependencies are only `three@0.187.0` (with its addons: `OrbitControls`, `EffectComposer`,
`RenderPass`, `UnrealBloomPass`, `OutputPass`, `ConvexGeometry`), `vite@8.4.4` and the self-hosted
Fontsource packages (Instrument Serif, Instrument Sans, JetBrains Mono). The app makes **no network requests at runtime**;
the external links in the field-notes drawer only open when you click them.

---

## The five chapters

Use the top navigation, the pager at the bottom, or keys `1`–`5` to move between chapters.
Every chapter is an independent 3D scene with its own instrument card on the right.

### 01 · The Dweller — a four-dimensional humanoid species

![The Dweller viewed as a 4D shadow](screenshots/01-dweller-shadow-1440x900.png)

The Dweller is not a person with spare parts glued on. It is a thought experiment: what would a humanoid species look
like if its body were a genuine solid in four dimensions, needing a **W** coordinate as well as left, right, up, down,
near and far? Its body is a single 4D solid with:

* **2 legs** and **4 arms**: a hanging primary pair at W = +0.08 and a raised second pair (the "W-arms") at W = −0.24.
* **2 hearts** on opposite sides of W, at W = ±0.16 — one amber near heart and one cyan far heart.
* **2 brains** stacked along W, at W = ±0.11 — folded around each other in four dimensions.
* **4 lungs** at W = ±0.14, two on each side.
* An **ivory skeleton** and a translucent skin, rendered as an **84,000-point GPU cloud** whose colour tracks W from
  cyan (far) through ivory to amber (near).

The same specimen can be studied in two modes, switched from the species instrument card:

**4D Shadow — what reaches our eyes.** Our 3D vision only ever receives a perspective shadow of the 4D body.
The Dweller rotates in four dimensions and its layers fan through one another: the second arm pair seems to float
beside the shoulders, paired organs overlap and the body plumps and thins as parts swing nearer or farther in W.
Drag to orbit its shadow, and use the card to study it:

* **Six rotation planes.** `XW`, `YW`, `ZW` (W turns into space) and `XY`, `XZ`, `YZ` (turn the whole view), each dial
  from −0.80 to +0.80 turns per second. The default **W-turn** preset runs `XW +0.24` and `YW −0.14`.
* **Presets:** W-turn, Double spin (`XW` + `YZ` at 0.30), Inside-out (`YW` + `ZW`), Freeze.
* **Perspective lens (2.2 – 5.2, default 3.20):** controls the 4D depth distortion of the projection.
* **Anatomy** reveals the ivory skeleton, two hearts, two brains and four lungs inside the skin; switch it off to see
  the skin alone. **Walk cycle** drives a procedural stride with counter-swinging arms, breathing W-arms and body bob.
* **Four anatomy callouts** anchored to the body — *Two brains (stacked along W)*, *Second arm pair (raised at −W)*,
  *Near heart (at +W)* and *Far heart (at −W)* — track the projected points and stay clamped inside the viewport.
* Double-click a dial to return that plane to rest; the round button resets the orientation.

**Passage — through our 3D space.** Nothing is projected here. Our universe is the hyperplane `w = h`, and the Dweller
drifts through it feet-first as `h` runs from −2 to +2. What you see inside the glowing slab is an actual 3D
cross-section of its 4D body, while the dim ghost shows the rest of the body still outside our space. The crossing
passes through **13 named regions** in order:

`Before entry → Both feet → Shins & ankles → Knees → Thighs → Pelvis & hands → Waist & forearms → Ribcage & W-arms →
Chest & near heart → Shoulders & neck → Skull & brains → Crown of the skull → After exit`

* **Auto-scan** moves the body through our space at the drift speed (0.06–0.50, default 0.28); Pause scan / Auto-scan
  toggles it. **Restart crossing** returns to the feet and resumes.
* Scrub `h` with the **Cross-section depth** slider in the card or on the stage timeline (which marks FEET, HIPS,
  CHEST, SKULL and CROWN and shows the live region). Scrubbing pauses the scan.
* The card shows `w = h`, the region name and what part of the Dweller is inside our universe right now. At
  `h = +0.88`, for example, chest, four lungs and the near heart are in our space while both hearts now beat here.

![The Dweller passing through our 3D space](screenshots/02-dweller-passage-1440x900.png)

![The Dweller as a skin-only 4D shadow with anatomy off](screenshots/05-dweller-shadow-skin-1440x900.png)

### 02 · The Shadow of a hypercube — the tesseract

![The Shadow of a hypercube](screenshots/06-shadow-1440x900.png)

What you see is **not** a tesseract: it is the perspective shadow of a tesseract projected from 4D into 3D.
The tesseract (8-cell) has 16 vertices, 32 equal edges, 24 square faces and 8 cubic cells.
Each vertex carries four coordinates; its fourth coordinate `W` is encoded in colour:
cyan is farther in W, amber is nearer, ivory sits at W = 0.

* **Six rotation planes.** `XW`, `YW`, `ZW` turn the hidden fourth axis into our three axes by different amounts;
  `XY`, `XZ`, `YZ` turn the whole view inside our own space. Each dial runs from −0.80 to +0.80 turns per second.
* **Presets:** Inside-out, Double spin, Tumble, Freeze.
* **Perspective lens (2.2 – 5.2):** a smaller value strengthens the 4D depth distortion, a larger value approaches
  parallel projection.
* **Toggles:** Glass cells (the 8 translucent cubic cells) and Coordinates (all 16 vertex labels, `0000`–`1111`
  with their W value). Double-click a dial to return that plane to rest; the round button resets the orientation.

### 03 · The Passage through our space — true 3D cross-section

![The Passage](screenshots/07-passage-1440x900.png)

Here nothing is projected. A tesseract slides along the fourth axis straight through our 3D universe, and we render
the part that is literally inside our space: the hyperplane slice `w = h` of the 4D solid, built as a real 3D
polyhedron with glowing faces, crisp edges and vertex markers.

Along the body diagonal the visitor assembles as:
**point → tetrahedron → truncated tetrahedron (12 vertices, 18 edges, 4 triangles + 4 hexagons) → regular octahedron
(6 vertices, 12 edges, 8 triangles) → truncated tetrahedron → tetrahedron → point.**

* **Auto-scan** drives `h` from +2 to −2 at the drift speed (0.04–0.50, default 0.17); Pause / Auto-scan toggles it.
* Scrub `h` with the **Cross-section depth** slider or the timeline directly on the stage. Scrubbing pauses the
  auto-scan so you can study a shape; dragging to the centre (`h = 0`) gives the perfect octahedron where our space
  slices cleanly through all eight cubic cells at once.
* The instrument card shows the current shape name and its exact vertex / edge / face counts.

![Octahedron cross-section](screenshots/10-passage-octahedron-1440x900.png)

### 04 · The Double Spin of the 24-cell

![The Double Spin](screenshots/08-double-spin-1440x900.png)

In 3D a rotation needs an axis; in 4D a rotation happens in a plane, and two rotations in perpendicular planes can run
side by side. The 24-cell has 24 vertices, 96 equal edges and 24 octahedral cells — the only regular polytope with no
counterpart in any other dimension.

* **Presets:** Double spin (isoclinic: `XW` and `YZ` turn at the same rate), Counter-spin (`XW` +0.36, `YZ` −0.36),
  Single plane (`XW` only), Tumble (a slow drift through all six planes).
* The same six plane dials, perspective lens and Glass cells toggle as chapter 02 — try adding `XY` or `XZ` to
  steer the whole view while the 4D pair keeps turning.

### 05 · The Hypersphere woven from circles — stereographic S³

![The Hypersphere](screenshots/09-hypersphere-1440x900.png)

The 3-sphere `S³` is the set of points at distance 1 from the origin in 4D. Flattened by stereographic projection it
does not look like a ball at all: it fills space with a family of circles. They are the fibres of the **Hopf fibration** —
each ring is a great circle of `S³` and every pair of rings is linked exactly once.

* **108 rings** by default: 9 torus families × 12 fibres per torus. The **Torus families** slider (5–12) rebuilds the
  geometry live, and the headline count updates with it (60–144 rings).
* **Streaming points:** 4 bright points per fibre (432 at the default density) stream along the rings in the direction
  of an isoclinic double rotation of the whole hypersphere — every point moves at the same rate along its fibre.
* **Flow speed** (0 – 1.50×), **Pause flow / Resume flow**, **Fiber rings** and **Streaming points** toggles, and reset.

---

## Controls

| Input | Action |
| --- | --- |
| Drag | Orbit the camera (damped; panning is disabled) |
| Scroll wheel / pinch | Zoom in and out within chapter-specific limits |
| `1` – `5` | Jump to a chapter (Dweller, Shadow, Passage, Double Spin, Hypersphere) |
| `←` / `→` | Previous / next chapter (ignored while field notes are open) |
| `F` | Open or close the Field notes drawer |
| `M` | Toggle procedural ambient sound |
| `Esc` | Close Field notes |
| Instrument card | Sliders, presets, toggles and reset for the active chapter |
| Pager & brand | Previous / next chapter; the brand mark returns to chapter 01 (the Dweller) |

**Field notes** (`F` or the top-right button) is a drawer with a written explanation of all six ideas behind the
exhibit — beginning with *A species built along W* — a controls list and Further reading links. It returns focus to
the button that opened it when closed.

**Touch.** Drag to orbit, pinch to zoom. The layout switches to a compact stage-plus-sheet design below 1181 px.

**Ambient sound.** Off by default. Enabling it (button or `M`) creates a Web Audio graph only at that moment — a
procedural chord pad plus brown-noise air with its own voicing per chapter (the Dweller has its own chord), shaped by
a compressor. No audio files are loaded.

---

## Responsive layout

| Viewport | Layout |
| --- | --- |
| `> 1180 px` wide | Fixed full-viewport canvas, story column on the left, translucent instrument card on the right. The camera uses a view offset so each scene is centred in the free stage area between the two columns, and its zoom fits that area. |
| `≤ 1180 px` wide | Compact layout: a fixed stage under the top bar and chapter tabs, with the story and instrument card flowing as an opaque scrolling sheet below it. At `≤ 600 px` only the active chapter tab keeps its text label, and the Dweller callout notes shorten to their titles. |
| `> 1180 px` and `≤ 830 px` tall | A short-viewport type scale keeps every chapter (including the Dweller's longer species copy and the tesseract Passage copy) inside the story column, above the pager, with no scrolling. The Dweller adds finer rules at `≤ 880 px` and `≤ 750 px` tall. |

The CSS breakpoint (`max-width: 1180px`) and the JavaScript `matchMedia` check are identical, so layout logic and
styling switch at the same pixel. The camera zoom is recomputed from the measured free region on resize and on
orientation change. Dweller anatomy callouts are clamped to the viewport so they never leave the screen on phones or
in landscape.

---

## How it works

### 4D math (`src/core/math4d.js`)

* **Six planes.** 4D rotations are 4×4 matrices generated per coordinate plane (`xy`, `xz`, `yz`, `xw`, `yw`, `zw`)
  and composed per frame. `xw`, `yw`, `zw` mix the hidden axis into ours; `xy`, `xz`, `yz` spin the visible 3D frame.
* **Tesseract.** All 16 vertices `(±1, ±1, ±1, ±1)`, 32 edges and 8 cubic cells.
* **24-cell.** 8 axis-aligned vertices (permutations of `(±2, 0, 0, 0)`) and 16 half-integer vertices
  `(±1, ±1, ±1, ±1)`; 96 equal edges and 24 octahedral cells found by facet enumeration (verified for uniform edge length).
* **Perspective projection.** For a 4D point rotated to `(x, y, z, w)`, the 3D shadow is
  `(x, y, z) · d / max(d − w, 0.18)`, where `d` is the perspective lens (default 3.2). Colour comes from `w` mapped
  through cyan → ivory → amber.
* **Cross-section.** The tesseract is rotated so the slicing direction is the body diagonal `(1, 1, 1, 1) / 2`; for a
  slice at `h`, every edge crossing `w = h` yields an interpolation point, and the convex hull of those points is the
  actual 3D solid inside our space. Vertex counts along `h`: 1 at `|h| = 2`, 4 for `1 < |h| < 2`, 12 for
  `0 < |h| < 1`, 6 at `h = 0`.
* **Hopf fibration.** For each torus parameter in `(0, π/2)` (families of nested tori) and each fibre phase, a great
  circle of `S³` is stereographically projected from the north pole into `R³`, giving a ring. Points move along their
  fibre with an animated phase uniform, so the stream is a single isoclinic rotation of `S³`.

### The Dweller specimen (`src/core/dweller.js`)

* **Body plan.** A deterministic, seeded point cloud of **84,000 points** sampled from 4D-extruded primitives:
  46,000 skin points, 24,000 dim interior-volume points, 6,400 bone points, 2,200 heart points, 2,800 brain points and
  2,600 lung points. The upright body spans x ±0.78, y −1.16 … 1.30 and z −0.185 … 0.25 (scene units).
* **Species traits.** Each point stores a W-depth offset for its body part: hanging arms at W = +0.08, raised W-arms
  at W = −0.24, hearts at W = ±0.16, brains at W = ±0.11 and lungs at W = ±0.14; the rest of the body is centred near
  W = 0 with its own W half-thickness. Every point also carries a **limb rig id** (0–8: body, left/right thigh, shin,
  arm and W-arm) used by the walk cycle, plus tissue kind, size and seed.
* **Shadow mode.** A point's fourth coordinate is `w = aOff + 0.55 · y`, then it is rotated by the composed 4×4
  matrix, perspective-projected with the chapter lens and drawn as an additive point sprite coloured by `w`.
* **Passage mode.** The body is tilted so height runs along W: `w = aOff + 1.25 · y`. Our space at depth `h` keeps
  exactly those points whose W-extent crosses `h` (`|h − w| ≤ aHalfW`). Inside points glow brightly as the slab,
  outside points remain as a dim ghost, which is what makes the cross-section assemble from the feet up. The 13
  readout regions are monotonic intervals of `h` with thresholds −1.6, −1.3, −0.86, −0.58, −0.26, 0.14, 0.42, 0.7,
  1.02, 1.3, 1.72 and 1.88.
* **Callouts.** Four anchor points on the body (hearts, brain, raised W-arm) are tracked through the projection and
  the rotation matrix to position their HTML labels in Shadow mode.
* `npm run check:math` runs `tools/check-math.mjs`: besides the tesseract cell/edge counts, the 24-cell's 24 cells
  and equal edge lengths, orthogonality of the slicing basis and the slice vertex-count sequence, it now verifies the
  Dweller specimen — 84,000 points, all six tissue kinds present, a valid limb id on every point, upright proportions,
  two symmetric hearts, two symmetric brains, four lungs, the two tilt spans, all 13 passage regions reachable and
  monotonic across `h ∈ [−2, 2]`, and four valid anatomy callouts.

### Rendering (`src/main.js`, `src/scenes/`)

* `WebGLRenderer` (`antialias: false`, high-performance, pixel ratio capped at 2), `SRGBColorSpace` output and
  `NeutralToneMapping` so cyan / ivory / amber keep their hues.
* `EffectComposer` with a half-float render target (4× MSAA) → `RenderPass` → `UnrealBloomPass` (strength 0.5,
  radius 0.72, threshold 0.78; a short pulse on chapter change) → `OutputPass`.
* All five scenes share one `THREE.Scene` and one `PerspectiveCamera` (FOV 36°). Only the active chapter's group is
  attached to the stage; chapter changes tween the camera (~1.15 s) while the entering scene scales in (0.8 → 1.0);
  both are skipped when the user prefers reduced motion.
* **DwellerScene** is a single GPU `THREE.Points` cloud (eight floats per point: 3D position plus W offset, W
  half-width, tissue kind, limb id, size and seed) drawn with a custom additive point shader: the vertex shader applies the walk rig
  and the 4D rotation/projection or slab test, and the fragment shader draws soft coloured cores with a W-driven rim.
  Point sprite size is normalised by viewport height (`uHeightNorm`) so the specimen keeps the same screen-space grain
  and brightness on short landscape phones as on tall desktops.
* Glass polytope cells are additive, rim-lit shader shells; edges, vertices and rings are instanced geometry with
  per-instance colours. The starfield, grain and atmosphere vignette are procedural; bloom is the only post effect.
* The slice scene builds its convex hull with `ConvexGeometry` and overlays a crystal shader, edge tubes, vertex
  markers and a translucent world-space coordinate rig.

### Performance

Measured in headless Chromium (Playwright's Chromium 1259 build, ANGLE D3D11) on an NVIDIA GeForce RTX 2060 at
1440×900, DPR 1: **~143 fps average** (6.99 ms per frame, 95th percentile 7.1 ms) for the default Dweller Shadow chapter.
Rendering is driven by `requestAnimationFrame` and pauses when the tab is hidden.

---

## URL parameters

Useful for sharing a specific state, embedding, or deterministic screenshots:

| Parameter | Values | Effect |
| --- | --- | --- |
| `chapter` | `dweller` (default), `shadow`, `slice`, `double`, `sphere` | Opens that chapter (invalid values fall back to `dweller`). Chapter changes write this parameter back to the URL (omitted for the default chapter). |
| `paused` | `1` | Freezes simulation time from the first frame (camera orbiting still works). |
| `ui` | `0` | Clean mode: hides all chrome and centres/zooms the scene to fill ~80% of the smaller viewport dimension. |
| `labels` | `1` | Starts with the tesseract coordinate labels switched on (visible in chapter 02, Shadow). |
| `h` | `-2` … `2` | Initial cross-section position of the tesseract Passage; pauses the auto-scan. |
| `mode` | `shadow`, `passage` | Dweller view mode (default `shadow`). |
| `depth` | `-2` … `2` | Dweller Passage depth `h` at load (clamped, pauses the scan). |
| `preset` | Dweller: `w-turn`, `double`, `inside-out`, `still`; Shadow: `inside-out`, `double`, `tumble`, `still`; Double Spin: `isoclinic`, `opposed`, `single`, `tumble` | Applies a rotation preset to whichever scene recognises it. |
| `lens` | `2.2` … `5.2` | Perspective-depth lens for the Dweller, Shadow and Double Spin chapters (out-of-range values are clamped). |
| `density` | `5` … `12` | Torus families of the Hopf fibration (clamped). |
| `flow` | `0` … `1.5` | Stream flow speed of the hypersphere (clamped). |

Examples: `/?mode=passage&depth=0.88&paused=1&ui=0` opens the clean Dweller chest cross-section;
`/?chapter=slice&h=0&paused=1&ui=0` opens the clean octahedron cross-section.

### Scripting API (`window.__HYPERSPACE__`)

| Member | Description |
| --- | --- |
| `chapters` | `['dweller', 'shadow', 'slice', 'double', 'sphere']` |
| `chapter` | Current chapter id (getter). |
| `frozen` / `paused` | Whether simulation time is frozen (getter). |
| `goTo(id, { instant, updateUrl })` | Switch chapter with the normal tween, or instantly with `instant: true`. Updates the URL unless `updateUrl: false`. |
| `next()` / `prev()` | Move to the next / previous chapter. |
| `freeze(bool)` | Freeze or resume simulation time. |
| `render()` / `renderNow()` | Step the active scene with `dt = 0` and render one frame immediately. |
| `setSlice(h, { pause })` | Reposition the tesseract cross-section; pauses the auto-scan unless `pause: false`. Returns the applied `h`. |
| `setDwellerMode(mode)` | Switch the Dweller between `'shadow'` and `'passage'`; returns the applied mode. |
| `setDwellerDepth(h, { pause })` | Set the Dweller Passage depth (clamped to −2 … 2); pauses the scan unless `pause: false`. Returns the applied `h`. |
| `getScene(id)` | Returns the scene object (`setSpeed`, `setSpeeds`, `applyPreset`, `setLens`, `setPlaying`, `setH`, `setDepth`, `setMode`, `setDriftSpeed`, `setAnatomyVisible`, `setWalking`, `resetPassage`, `setDensity`, `setFlowSpeed`, `reset`, `getState`, …). |
| `getState()` | Snapshot of layout (`compact`, `zoom`, `center`), camera, target, chapter, flags and every scene's state. Dweller state: `mode`, `h`, `playing`, `driftSpeed`, `region`, `speeds`, `angles`, `lens`, `anatomyVisible`, `walking`, `pointCount`. |

---

## Project structure

```text
fourth-dimension/
├─ index.html                  Markup: canvas, HUD, story column, instrument panels, Dweller timeline & labels, notes drawer, loader
├─ vite.config.js              Base './', dev port 5188, preview port 4188
├─ package.json                Scripts and dependencies
├─ public/favicon.svg          Tesseract mark
├─ src/
│  ├─ main.js                  Bootstrap, renderer/composer, layout + view offset, chapter state machine, API
│  ├─ data.js                  Chapter copy, facts, camera poses, presets
│  ├─ ui.js                    Chrome, story sync, Dweller / rotation / slice / sphere panels, vertex & Dweller callout labels
│  ├─ audio.js                 Procedural Web Audio ambience (lazy, per-chapter voicings incl. the Dweller chord)
│  ├─ styles.css               Aggregator
│  ├─ styles/                  base, topbar, story, instrument, instrument-details, drawer, dweller, responsive
│  ├─ core/
│  │  ├─ math4d.js             4D rotations, projection, tesseract, 24-cell, slicing, colours
│  │  └─ dweller.js            The Dweller species: 84,000-point body, W-depth map, limb rig, passage regions, callouts
│  └─ scenes/
│     ├─ DwellerScene.js       GPU point shader for 4D Shadow and Passage, walk cycle, auto-scan, callouts
│     ├─ PolytopeRenderer.js   Instanced edges/vertices, additive glass cells, vertex markers
│     ├─ RotatingScenes.js     ShadowScene (tesseract) and DoubleSpinScene (24-cell)
│     ├─ SliceScene.js         Cross-section crystal, hull, rig, point marker, auto-scan
│     └─ HypersphereScene.js   Hopf fibration rings + GPU-advected streaming points
├─ tools/check-math.mjs        Node self-check for the math kernels and the Dweller specimen
├─ screenshots/                Captured views used in this README
└─ dist/                       Production build (generated by npm run build)
```

### Design language

* **Palette:** near-black `#05060b`, ivory `#f3eee3` / `#fff0d6`, cyan `#64e2ff` (far in W / low) and amber
  `#ffb350` (near in W / high).
* **Type:** Instrument Serif (display), Instrument Sans (body), JetBrains Mono (labels, data readouts), all bundled
  through Fontsource.
* **Aesthetic:** editorial "science instrument" — hairline rules, small-caps mono labels, serif italics for the data
  readouts, translucent glass panels over a quiet starfield. The Dweller chapter extends this into a "species
  instrument": mode switch, tissue toggles, anatomy callouts and a region timeline drawn in the same language.

---

## Verification

The project was exercised with the production bundle served by `npm run preview` and driven by Playwright's
`playwright-core` with Chromium 1259 (headless, ANGLE D3D11):

* **`npm run check:math`** — tesseract (16 vertices, 32 edges, 8 cells), 24-cell (24 vertices, 96 edges, 24 octahedral
  cells with uniform edge length), orthogonal body-diagonal slicing basis, slice vertex counts
  `1 → 4 → 12 → 6 → 12 → 4 → 1` across `h = 2 … −2`, and the Dweller specimen checks (84,000 points; six tissue kinds
  46,000 / 24,000 / 6,400 / 2,200 / 2,800 / 2,600; nine rig ids; upright proportions; two hearts, two brains, four
  lungs; tilt spans −1.450 … 1.629 and −0.638 … 0.779; 13 monotonic passage regions; 4 callouts). All passed.
* **Dweller suite — 51 checks, 0 failed, 0 console errors/warnings:** default chapter is Dweller with its panel and
  timeline overlay, four clamped callouts, anatomy and walk toggles, six dials + four presets + reset, lens, mode
  switch to Passage (slider, timeline thumb, auto-scan, drift speed, restart crossing, 13 regions in order), API
  `setDwellerMode` / `setDwellerDepth` clamping, chapter switching and keyboard `1`–`5`, URL params `mode`, `depth`,
  `preset`, `lens` and invalid/clamped values.
* **Interaction suite — 91 checks, 0 failed, 0 console errors/warnings, 0 failed requests:** loader completion, canvas
  sizing, orbit drag and wheel zoom, animated chapter transitions and camera targets, URL sync, tesseract slice
  scrubbing / timeline / shape names / vertex counts / play-pause / speed, keyboard (`1`–`5`, arrows, `F`, `M`, `Esc`),
  pager, brand reset to chapter 01, rotation presets and plane dials for the Dweller, Shadow and Double Spin, lens
  slider, glass cells toggle, 16 coordinate labels on stage, reset orientation, sphere density / flow / toggles /
  pause / reset, notes drawer (open, focus restore, scrim close, close button, further-reading links), sound toggle.
* **Params, API and layout suite — 38 checks, 0 failed:** every chapter id and fallback, `mode=passage`,
  `depth=0.88`, `preset=w-turn`, invalid and out-of-range clamping, `ui=0`, `paused`, `labels`, `h`, `lens`,
  `density`, `flow`, `__HYPERSPACE__` methods, URL rewriting that preserves other parameters, breakpoint boundary at
  1180 / 1181 px, and horizontal-overflow checks on phones.
* **Dweller responsive suite — 36 checks, 0 failed:** 1280×720, 1366×768, 1440×900, 1536×864 and 1920×1080 desktop
  fit for the story, instrument card and callouts; Passage timeline card fit; 1024×768 tablet compact layout; phones
  390×844, 360×740, 320×690 and 414×896 with no horizontal overflow, clamped callouts and compact nav; 844×390
  landscape phone.
* **Extra checks — 28 checks, 0 failed:** reduced-motion mode switches chapters instantly; mobile notes drawer spans
  the viewport as a single-column reading list; all five chapters fit desktop story and instrument columns at
  1280×720, 1366×768, 1440×900, 1536×864 and 1920×1080; performance sample 143 fps / 6.99 ms average.
* **Story / instrument fit matrix — 35 checks, 0 failed** across 1280×720, 1366×768, 1440×900, 1536×864, 1920×1080,
  1280×800 and 1600×900 for all five chapters.
* **Viewports inspected visually:** 1920×1080, 1440×900, 1366×768, 1280×720, 1024×768, 844×390 (landscape phone),
  414×896, 390×844, 360×740 and 320×690.

That is **279 automated browser checks** (51 + 91 + 38 + 36 + 28 + 35) plus the math self-check, all passing.

### Screenshots

Captured from the production build with `?paused=1` for stable frames.

| File | View |
| --- | --- |
| `01-dweller-shadow-1440x900.png` | Chapter 01, Dweller 4D Shadow with anatomy and callouts, desktop |
| `02-dweller-passage-1440x900.png` | Dweller Passage at `depth=0.88` (Chest & near heart), desktop |
| `03-dweller-passage-feet-1440x900.png` | Dweller Passage at `depth=-1.08` (Shins & ankles) |
| `04-dweller-passage-pelvis-1440x900.png` | Dweller Passage at `depth=0.04` (Pelvis & hands) |
| `05-dweller-shadow-skin-1440x900.png` | Dweller Shadow with Anatomy switched off (skin only) |
| `06-shadow-1440x900.png` | Chapter 02, Tesseract shadow, desktop |
| `07-passage-1440x900.png` | Chapter 03, Tesseract Passage, desktop |
| `08-double-spin-1440x900.png` | Chapter 04, Double Spin, desktop |
| `09-hypersphere-1440x900.png` | Chapter 05, Hypersphere, desktop |
| `10-passage-octahedron-1440x900.png` | Chapter 03 at `h = 0`: the regular octahedron |
| `11-shadow-labels-1440x900.png` | Chapter 02 with coordinates on |
| `12-field-notes-1440x900.png` | Field notes drawer |
| `13-field-notes-reading-1440x900.png` | Field notes scrolled to controls and further reading |
| `14-dweller-shadow-1366x768.png`, `15-dweller-passage-1366x768.png` | Dweller modes on a short 1366×768 laptop screen |
| `16-shadow-1366x768.png` … `19-hypersphere-1366x768.png` | Chapters 02–05 on 1366×768 |
| `20-dweller-shadow-1024x768.png`, `21-dweller-passage-1024x768.png` | Dweller on tablet compact layout |
| `22-shadow-1024x768.png` … `24-hypersphere-1024x768.png` | Chapters 02, 03 and 05 on tablet |
| `25-dweller-shadow-390x844.png`, `26-dweller-passage-390x844.png` | Dweller on phone compact layout (DPR 2) |
| `27-shadow-390x844.png` … `29-hypersphere-390x844.png` | Chapters 02, 04 and 05 on phone |
| `30-dweller-shadow-844x390.png`, `31-dweller-passage-844x390.png` | Dweller in landscape phone |
| `32-clean-dweller-shadow-1440x900.png`, `33-clean-dweller-passage-1440x900.png` | `ui=0` clean mode wallpapers of the Dweller |
| `34-clean-shadow-1440x900.png` … `37-clean-hypersphere-1440x900.png` | `ui=0` clean mode wallpapers of chapters 02–05 |

---

## Film — The Hypersphere, 15 seconds

A silent 15.00 s film of chapter 05, rendered from the real scene: 1920 × 1080, 24 fps, 360 frames,
H.264 High / yuv420p / BT.709, seven shots cut in camera. The MP4 is a local deliverable and stays
out of git; the capture page, tools, storyboard and poster are committed.

* `video/storyboard.jpg` — nine stills from the finished film plus a top-down camera map
* `video/storyboard.md` — shot list, camera moves, copy deck and QA notes
* `video/README.md` — specs, rebuild commands and capture notes
* `video/final/poster.jpg` — poster frame at 1.80 s
* MP4 (not committed): `video/final/hypersphere-15s-1080p.mp4`

To rebuild: start `npx vite --host 127.0.0.1 --port 5199 --strictPort`, then run
`node video/tools/render_frames.mjs 24 0 15`, `node video/tools/encode.mjs` and
`node video/tools/make_storyboard.mjs`.

---

## Further reading

The same links are available inside the Field notes drawer:

* [Four-dimensional space](https://en.wikipedia.org/wiki/Four-dimensional_space)
* [Tesseract](https://en.wikipedia.org/wiki/Tesseract)
* [24-cell](https://en.wikipedia.org/wiki/24-cell)
* [Flatland](https://en.wikipedia.org/wiki/Flatland)
* [Hopf fibration](https://en.wikipedia.org/wiki/Hopf_fibration)
* [Stereographic projection](https://en.wikipedia.org/wiki/Stereographic_projection)

Built with [Three.js](https://threejs.org/).