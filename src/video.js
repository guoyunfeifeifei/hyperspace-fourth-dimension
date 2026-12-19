import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './video.css';

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { HypersphereScene } from './scenes/HypersphereScene.js';

/* -------------------------------------------------------------------------- */
/* Film constants                                                             */
/* -------------------------------------------------------------------------- */

const W = 1920;
const H = 1080;
const FPS = 24;
const DURATION = 15.0;
const TOTAL_FRAMES = FPS * DURATION; // 360

const SHOTS = [
  { n: 1, id: 'hero', label: 'HERO', start: 0.0, end: 2.6 },
  { n: 2, id: 'linked', label: 'LOW ORBIT', start: 2.6, end: 4.9 },
  { n: 3, id: 'core', label: 'CORE MACRO', start: 4.9, end: 7.1 },
  { n: 4, id: 'plan', label: 'OVERHEAD PLAN', start: 7.1, end: 9.2 },
  { n: 5, id: 'stream', label: 'EDGE-ON · LIVE INSTRUMENT', start: 9.2, end: 11.3 },
  { n: 6, id: 'points', label: 'REVERSE LOW ORBIT', start: 11.3, end: 13.1 },
  { n: 7, id: 'finale', label: 'PULL-BACK & END CARD', start: 13.1, end: 15.0 },
];

const SHOT_BY_ID = Object.fromEntries(SHOTS.map((s) => [s.id, s]));

/* Species of the Hopf map — mirrors src/scenes/HypersphereScene.js */
const THETA_START = 0.42;
const THETA_END = 2.72;
const PROJECTION_SCALE = 0.86;
const FIBERS_PER_TORUS = 12;
const PARTICLES_PER_FIBER = 4;
const TWO_PI = Math.PI * 2;
const BASE_PHASE = 0.13;
const PHASE_RATE = 0.075;
const SPIN_RATE = 0.022;
const DEFAULT_DENSITY = 9;

const FOV = 36;
const BLOOM_BASE = 0.5;
const BLOOM_RADIUS = 0.72;
const BLOOM_THRESHOLD = 0.78;
const POINT_DPR = 1.35;
const STAR_DPR = 1.15;
const BLOOM_BY_SHOT = {
  hero: 0.5,
  linked: 0.5,
  core: 0.44,
  plan: 0.5,
  stream: 0.5,
  points: 0.52,
  finale: 0.46,
};

const DEG = Math.PI / 180;

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, p) => a + (b - a) * p;
const easeOutCubic = (p) => 1 - Math.pow(1 - clamp(p, 0, 1), 3);
const easeInOutSine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1));
const appear = (t, start, dur) => easeOutCubic((t - start) / dur);

/* -------------------------------------------------------------------------- */
/* Flow instrument schedules: flow speed, torus density, phase integral       */
/* -------------------------------------------------------------------------- */

function flowAt(t) {
  const s5 = SHOT_BY_ID.stream;
  const s6 = SHOT_BY_ID.points;
  const s7 = SHOT_BY_ID.finale;
  if (t < s5.start) return 0.38;
  if (t < s6.start) {
    const p = clamp((t - s5.start - 0.25) / 1.6, 0, 1);
    return lerp(0.38, 1.0, p * p * (3 - 2 * p));
  }
  if (t < s7.start) return 1.15;
  return 0.38;
}

function densityAt(t) {
  const s5 = SHOT_BY_ID.stream;
  const s6 = SHOT_BY_ID.points;
  if (t >= s5.start && t < s6.start) {
    const lt = t - s5.start;
    const p = clamp((lt - 0.82) / 1.15, 0, 1);
    return 5 + Math.round(p * 7);
  }
  return DEFAULT_DENSITY;
}

const PHASE_HZ = 240;
const phaseTable = new Float64Array(Math.ceil(DURATION * PHASE_HZ) + 2);
for (let i = 1; i < phaseTable.length; i += 1) {
  const tPrev = (i - 1) / PHASE_HZ;
  phaseTable[i] = phaseTable[i - 1] + (flowAt(tPrev) * PHASE_RATE) / PHASE_HZ;
}

function phaseAt(t) {
  const x = clamp(t, 0, DURATION) * PHASE_HZ;
  const i = Math.min(Math.floor(x), phaseTable.length - 2);
  const f = x - i;
  return phaseTable[i] + (phaseTable[i + 1] - phaseTable[i]) * f;
}

/* -------------------------------------------------------------------------- */
/* Stage: renderer, composer, scene, camera, stars, hypersphere               */
/* -------------------------------------------------------------------------- */

const params = new URLSearchParams(window.location.search);
const captureMode = params.get('capture') === '1';
const fixedTime = params.has('t') ? parseFloat(params.get('t')) : NaN;

const filmEl = document.getElementById('film');
const canvas = document.getElementById('stage');
const hudEl = document.getElementById('hud');
const hudShotEl = document.getElementById('hudShot');
const progressFill = document.getElementById('hudProgressFill');
const progressThumb = document.getElementById('hudProgressThumb');
const progressEl = document.getElementById('hudProgress');
const shotEls = new Map();
for (const el of document.querySelectorAll('.shot')) shotEls.set(Number(el.dataset.shot), el);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.setClearColor(0x05060b, 1);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060b');

const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 260);
camera.position.set(0, 2, 17);

const composerTarget = new THREE.WebGLRenderTarget(W, H, {
  type: THREE.HalfFloatType,
  samples: 4,
  depthBuffer: true,
});
const composer = new EffectComposer(renderer, composerTarget);
composer.setPixelRatio(1);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), BLOOM_BASE, BLOOM_RADIUS, BLOOM_THRESHOLD);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* Starfield — same construction as src/main.js */
function createStarfield() {
  const count = 1500;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const palette = [
    new THREE.Color('#cfe0ff'),
    new THREE.Color('#8fd6ff'),
    new THREE.Color('#ffe0bc'),
    new THREE.Color('#ffffff'),
    new THREE.Color('#8f9cc4'),
    new THREE.Color('#ffd09a'),
  ];
  let seed = 20261219;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const u = rand() * 2 - 1;
    const theta = rand() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    const radius = 24 + Math.pow(rand(), 0.72) * 58;
    positions[i * 3] = s * Math.cos(theta) * radius;
    positions[i * 3 + 1] = u * radius;
    positions[i * 3 + 2] = s * Math.sin(theta) * radius;

    color.copy(palette[Math.floor(rand() * palette.length)]);
    const brightness = 0.16 + Math.pow(rand(), 2.4) * 0.62;
    colors[i * 3] = color.r * brightness;
    colors[i * 3 + 1] = color.g * brightness;
    colors[i * 3 + 2] = color.b * brightness;

    sizes[i] = 0.85 + Math.pow(rand(), 2.2) * 2.4;
    phases[i] = rand();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDpr: { value: STAR_DPR },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uDpr;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.68 + 0.32 * sin(uTime * (0.35 + aPhase * 0.5) + aPhase * 41.0);
        vTw = tw;
        vColor = aColor;
        gl_PointSize = aSize * uDpr * tw * (46.0 / max(-mv.z, 22.0));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTw;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float core = smoothstep(0.5, 0.04, d);
        gl_FragColor = vec4(vColor * (0.55 + 0.45 * vTw), core);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = -10;
  return points;
}

const stars = createStarfield();
scene.add(stars);

const sphere = new HypersphereScene({ tori: DEFAULT_DENSITY });
sphere.setDpr(POINT_DPR);
scene.add(sphere.group);

/* -------------------------------------------------------------------------- */
/* Hopf anchor math (mirrors HypersphereScene)                                */
/* -------------------------------------------------------------------------- */

function hash2(a, b) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hopfLocal(j, k, psi, n) {
  const torusT = n === 1 ? 0.5 : j / (n - 1);
  const theta = THETA_START + (THETA_END - THETA_START) * torusT;
  const c = Math.cos(theta / 2);
  const s = Math.sin(theta / 2);
  const phi = TWO_PI * (k / FIBERS_PER_TORUS + j * 0.3819660113);
  const x1 = c * Math.cos(psi);
  const x2 = c * Math.sin(psi);
  const x3 = s * Math.cos(psi + phi);
  const x4 = s * Math.sin(psi + phi);
  const denom = Math.max(1 - x4, 0.075);
  return new THREE.Vector3((x1 / denom) * PROJECTION_SCALE, (x2 / denom) * PROJECTION_SCALE, (x3 / denom) * PROJECTION_SCALE);
}

function ringLocal(j, k, psi, n = DEFAULT_DENSITY) {
  return hopfLocal(j, k, psi, n);
}

function particleLocal(j, k, p, phase, n = DEFAULT_DENSITY) {
  const offset = p / PARTICLES_PER_FIBER + (hash2(j * 7 + 3, k * 5 + p + 1) - 0.5) * 0.045;
  const psi = TWO_PI * (phase + offset);
  return hopfLocal(j, k, psi, n);
}

const _world = new THREE.Vector3();
const _ndc = new THREE.Vector3();

function projectLocal(local) {
  _world.copy(local);
  sphere.group.localToWorld(_world);
  _ndc.copy(_world).project(camera);
  return {
    x: (_ndc.x * 0.5 + 0.5) * W,
    y: (-_ndc.y * 0.5 + 0.5) * H,
    z: _ndc.z,
    visible: _ndc.z > -1 && _ndc.z < 1,
  };
}

/* -------------------------------------------------------------------------- */
/* Camera                                                                     */
/* -------------------------------------------------------------------------- */

function setCamera(c) {
  const az = c.az * DEG;
  const el = c.el * DEG;
  const ce = Math.cos(el);
  const tx = c.tx || 0;
  const ty = c.ty || 0;
  const tz = c.tz || 0;
  camera.position.set(tx + c.r * ce * Math.sin(az), ty + c.r * Math.sin(el), tz + c.r * ce * Math.cos(az));
  camera.up.set(0, 1, 0);
  camera.lookAt(tx, ty, tz);
  if (c.roll) camera.rotateZ(c.roll * DEG);
  camera.fov = FOV;
  // Same view-offset convention as src/main.js: move the subject to (cx, cy).
  camera.setViewOffset(W, H, W / 2 - c.cx, H / 2 - c.cy, W, H);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

function cameraFor(shot, lt) {
  const p = easeInOutSine(lt / (shot.end - shot.start));
  switch (shot.id) {
    case 'hero':
      return { az: lerp(-9, 5, p), el: lerp(9, 13, p), r: lerp(17.0, 15.4, p), cx: lerp(1024, 1010, p), cy: lerp(528, 522, p) };
    case 'linked':
      return { az: lerp(46, -28, p), el: lerp(34, 8, p), r: lerp(12.8, 10.8, p), cx: 960, cy: 548 };
    case 'core':
      return { az: lerp(118, 165, p), el: lerp(-16, 6, p), r: lerp(7.4, 5.9, p), cx: 960, cy: 540, roll: lerp(-5, 3, p) };
    case 'plan':
      return { az: lerp(0, 14, p), el: lerp(80, 52, p), r: lerp(16.6, 13.8, p), cx: 900, cy: 530 };
    case 'stream':
      return { az: lerp(18, 52, p), el: lerp(4, 9, p), r: lerp(15.2, 13.0, p), cx: lerp(915, 895, p), cy: 530 };
    case 'points':
      return { az: lerp(205, 255, p), el: lerp(-22, -5, p), r: lerp(12.4, 9.6, p), cx: 960, cy: 520 };
    case 'finale':
      return { az: lerp(10, -2, p), el: lerp(14, 18, p), r: lerp(12.8, 17.6, p), cx: 960, cy: 530 };
    default:
      return { az: 0, el: 10, r: 17, cx: 960, cy: 540 };
  }
}

/* -------------------------------------------------------------------------- */
/* DOM animation helpers                                                      */
/* -------------------------------------------------------------------------- */

const calloutOuter = document.getElementById('coOuter');
const calloutInner = document.getElementById('coInner');
const calloutPoint3 = document.getElementById('coPoint3');
const calloutPoint6 = document.getElementById('coPoint6');

const s5Circles = document.getElementById('s5Circles');
const s5FlowOut = document.getElementById('s5FlowOut');
const s5FlowFill = document.getElementById('s5FlowFill');
const s5FlowThumb = document.getElementById('s5FlowThumb');
const s5ToriOut = document.getElementById('s5ToriOut');
const s5ToriFill = document.getElementById('s5ToriFill');
const s5ToriThumb = document.getElementById('s5ToriThumb');

function applyReveal(el, lt) {
  const tin = parseFloat(el.dataset.in || '0');
  const dur = parseFloat(el.dataset.dur || '0.4');
  const dx = parseFloat(el.dataset.dx || '0');
  const dy = parseFloat(el.dataset.dy ?? '18');
  const e = easeOutCubic(clamp((lt - tin) / dur, 0, 1));
  let op = e;
  let ox = (1 - e) * dx;
  let oy = (1 - e) * dy;
  if (el.dataset.out !== undefined) {
    const po = clamp((lt - parseFloat(el.dataset.out)) / 0.26, 0, 1);
    op *= 1 - po;
    oy -= po * 12;
  }
  el.style.opacity = op.toFixed(3);
  el.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;
}

function placeCallout(el, local, lt, inT, outT, side = 'auto') {
  if (!local || lt < inT - 0.001 || lt > outT + 0.3) {
    el.style.opacity = '0';
    return;
  }
  const s = projectLocal(local);
  const op = appear(lt, inT, 0.28) * (1 - clamp((lt - outT) / 0.24, 0, 1));
  if (!s.visible || op <= 0.001 || s.x < 20 || s.x > W - 20 || s.y < 20 || s.y > H - 20) {
    el.style.opacity = '0';
    return;
  }
  el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0)`;
  el.style.opacity = op.toFixed(3);
  /* The tag always opens toward the middle of the frame unless that would overflow. */
  const cardWidth = el.firstElementChild ? el.querySelector('.co-card').offsetWidth : 300;
  const fitsRight = s.x + 68 + cardWidth <= W - 24;
  const fitsLeft = s.x - 68 - cardWidth >= 24;
  const isLeft = side === 'left' ? fitsLeft : side === 'right' ? !fitsRight && fitsLeft : !fitsRight && fitsLeft;
  el.classList.toggle('is-left', isLeft);
}

/* Progress ticks at every shot boundary */
for (const shot of SHOTS.slice(1)) {
  const tick = document.createElement('i');
  tick.className = 'hud-tick';
  tick.style.left = `${(shot.start / DURATION) * 100}%`;
  progressEl.appendChild(tick);
}

/* -------------------------------------------------------------------------- */
/* Per-shot camera, live instrument readouts and tracked callouts             */
/* -------------------------------------------------------------------------- */

/* Callout anchors, tuned against the final camera paths */
const ANCHORS = {
  outerRing: { j: 6, k: 11, psi: 0.25 },
  innerRing: { j: 0, k: 0, psi: 0.4 },
  point3: { j: 8, k: 4, p: 3 },
  point6: { j: 8, k: 0, p: 2 },
};

let lastT = 0;
let lastShot = SHOTS[0];

function applyShot(shot, lt, t) {
  const cam = cameraFor(shot, lt);
  setCamera(cam);
  bloomPass.strength = BLOOM_BY_SHOT[shot.id] ?? BLOOM_BASE;

  if (shot.id === 'linked') {
    const n = sphere.tori;
    const a = ANCHORS.outerRing;
    const b = ANCHORS.innerRing;
    placeCallout(calloutOuter, ringLocal(a.j, a.k, a.psi, n), lt, 0.46, 2.0);
    placeCallout(calloutInner, ringLocal(b.j, b.k, b.psi, n), lt, 0.86, 2.0);
  } else if (shot.id === 'core') {
    const a = ANCHORS.point3;
    placeCallout(calloutPoint3, particleLocal(a.j, a.k, a.p, sphere.phase, sphere.tori), lt, 0.55, 2.02);
  } else if (shot.id === 'points') {
    const a = ANCHORS.point6;
    placeCallout(calloutPoint6, particleLocal(a.j, a.k, a.p, sphere.phase, sphere.tori), lt, 0.45, 1.72);
  } else if (shot.id === 'stream') {
    const n = sphere.tori;
    const flow = sphere.flowSpeed;
    s5Circles.textContent = String(n * FIBERS_PER_TORUS);
    s5ToriOut.textContent = String(n);
    const tp = ((n - 5) / 7) * 100;
    s5ToriFill.style.width = `${tp.toFixed(2)}%`;
    s5ToriThumb.style.left = `${tp.toFixed(2)}%`;
    s5FlowOut.textContent = `${flow.toFixed(2)}×`;
    const fp = (flow / 1.5) * 100;
    s5FlowFill.style.width = `${fp.toFixed(2)}%`;
    s5FlowThumb.style.left = `${fp.toFixed(2)}%`;
  }
}

/* -------------------------------------------------------------------------- */
/* Master timeline: every frame is a pure function of t                        */
/* -------------------------------------------------------------------------- */

function shotAt(t) {
  for (const s of SHOTS) {
    if (t < s.end) return s;
  }
  return SHOTS[SHOTS.length - 1];
}

function setTime(time) {
  const t = clamp(Number(time) || 0, 0, DURATION);
  lastT = t;
  const shot = shotAt(t);
  lastShot = shot;
  const lt = t - shot.start;

  /* Hypersphere state */
  const density = densityAt(t);
  if (sphere.tori !== density) sphere.setDensity(density);
  sphere.flowSpeed = flowAt(t);
  sphere.playing = true;
  sphere.phase = (BASE_PHASE + phaseAt(t)) % 1;
  sphere.spin = SPIN_RATE * t;
  sphere.update(0, t);
  sphere.group.updateMatrixWorld(true);

  /* Starfield */
  stars.rotation.y = t * 0.0045;
  stars.rotation.x = Math.sin(t * 0.03) * 0.035;
  stars.material.uniforms.uTime.value = t;
  stars.material.uniforms.uDpr.value = STAR_DPR;

  /* Camera, live readouts, callouts */
  applyShot(shot, lt, t);

  /* Shot visibility + reveals */
  for (const [n, el] of shotEls) el.classList.toggle('is-active', n === shot.n);
  const active = shotEls.get(shot.n);
  if (active) {
    for (const el of active.querySelectorAll('[data-in]')) applyReveal(el, lt);
  }

  /* Persistent HUD */
  hudEl.style.opacity = shot.n === 7 ? '0' : '1';
  hudShotEl.textContent = `SHOT 0${shot.n} / 07 — ${shot.label}`;
  const progress = `${(t / DURATION) * 100}%`;
  progressFill.style.width = progress;
  progressThumb.style.left = progress;

  composer.render();
}

/* -------------------------------------------------------------------------- */
/* Public capture API, live preview, boot                                     */
/* -------------------------------------------------------------------------- */

window.__VIDEO_APP = {
  duration: DURATION,
  fps: FPS,
  frames: TOTAL_FRAMES,
  shots: SHOTS.map((s) => ({ n: s.n, id: s.id, label: s.label, start: s.start, end: s.end })),
  setTime,
  state() {
    return {
      t: lastT,
      shot: lastShot.n,
      shotId: lastShot.id,
      density: sphere.tori,
      rings: sphere.ringCount,
      points: sphere.pointCount,
      phase: sphere.phase,
      flowSpeed: sphere.flowSpeed,
      camera: camera.position.toArray().map((v) => Number(v.toFixed(3))),
      bloom: bloomPass.strength,
    };
  },
  projectLocal(local) {
    return projectLocal(new THREE.Vector3(local[0], local[1], local[2]));
  },
  projectRing(j, k, psi, n = sphere.tori) {
    return projectLocal(ringLocal(j, k, psi, n));
  },
  projectParticle(j, k, p, n = sphere.tori) {
    return projectLocal(particleLocal(j, k, p, sphere.phase, n));
  },
  ringCount(n) {
    return { rings: n * FIBERS_PER_TORUS, points: n * FIBERS_PER_TORUS * PARTICLES_PER_FIBER };
  },
};

function fitPreview() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  const ox = (window.innerWidth - W * s) / 2;
  const oy = (window.innerHeight - H * s) / 2;
  filmEl.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px) scale(${s.toFixed(4)})`;
}

async function boot() {
  try {
    await Promise.all([
      document.fonts.load('400 108px "Instrument Serif"'),
      document.fonts.load('italic 400 70px "Instrument Serif"'),
      document.fonts.load('400 22px "Instrument Sans Variable"'),
      document.fonts.load('500 13px "Instrument Sans Variable"'),
      document.fonts.load('500 12px "JetBrains Mono Variable"'),
      document.fonts.load('600 15px "JetBrains Mono Variable"'),
    ]);
    await document.fonts.ready;
  } catch (error) {
    /* keep going: the system fallbacks still render the film */
  }

  if (!captureMode) fitPreview();
  window.addEventListener('resize', () => {
    if (!captureMode) fitPreview();
  });

  if (captureMode) {
    setTime(Number.isFinite(fixedTime) ? fixedTime : 0);
    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
    setTime(Number.isFinite(fixedTime) ? fixedTime : 0);
    window.__VIDEO_READY__ = true;
    return;
  }

  let start = performance.now();
  if (Number.isFinite(fixedTime)) {
    setTime(fixedTime);
    window.__VIDEO_READY__ = true;
    return;
  }
  const loop = (now) => {
    const t = ((now - start) / 1000) % DURATION;
    setTime(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.__VIDEO_READY__ = true;
}

boot();