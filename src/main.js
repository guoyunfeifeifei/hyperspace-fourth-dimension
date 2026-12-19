import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './styles.css';

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { CHAPTERS, CHAPTER_IDS, CHAPTER_MAP } from './data.js';
import { createShadowScene, createDoubleSpinScene } from './scenes/RotatingScenes.js';
import { SliceScene } from './scenes/SliceScene.js';
import { HypersphereScene } from './scenes/HypersphereScene.js';
import { DwellerScene } from './scenes/DwellerScene.js';
import { AmbientAudio } from './audio.js';
import {
  createChrome,
  createRotationPanel,
  createSlicePanel,
  createSpherePanel,
  createDwellerPanel,
  createDwellerLabels,
  createLabelOverlay,
} from './ui.js';

/* -------------------------------------------------------------------------- */
/* Environment & URL parameters                                               */
/* -------------------------------------------------------------------------- */

const FOV = 36;
const BLOOM_BASE = 0.5;
const BLOOM_RADIUS = 0.72;
const BLOOM_THRESHOLD = 0.78;
const MAX_DPR = 2;

const params = new URLSearchParams(window.location.search);
const uiHidden = params.get('ui') === '0';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const initialChapter = CHAPTER_MAP[params.get('chapter')] ? params.get('chapter') : CHAPTER_IDS[0];
const initialLabels = params.get('labels') === '1' || params.get('labels') === 'true';
let frozen = params.get('paused') === '1';

const appEl = document.getElementById('app');
const canvas = document.getElementById('stage');
const stageOverlaysEl = document.getElementById('stageOverlays');
const storyEl = document.getElementById('story');
const instrumentEl = document.getElementById('instrument');
const vertexLabelsEl = document.getElementById('vertexLabels');
const dwellerLabelsEl = document.getElementById('dwellerLabels');
if (uiHidden) appEl.classList.add('ui-hidden');

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/* -------------------------------------------------------------------------- */
/* Renderer, scene, camera, post-processing                                   */
/* -------------------------------------------------------------------------- */

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  stencil: false,
});
let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
renderer.setPixelRatio(dpr);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x05060b, 1);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05060b');

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 260);

const composerTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
  depthBuffer: true,
});
const composer = new EffectComposer(renderer, composerTarget);
composer.setPixelRatio(dpr);
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  BLOOM_BASE,
  BLOOM_RADIUS,
  BLOOM_THRESHOLD,
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.72;
controls.enablePan = false;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI - 0.12;
controls.target.set(0, 0, 0);

/* -------------------------------------------------------------------------- */
/* Deep field: a quiet procedural starfield behind every chapter              */
/* -------------------------------------------------------------------------- */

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
      uDpr: { value: dpr },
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
const stage = new THREE.Group();
stage.name = 'stage-root';
scene.add(stage);

/* -------------------------------------------------------------------------- */
/* Scenes & panels                                                            */
/* -------------------------------------------------------------------------- */

const dwellerScene = new DwellerScene();
const shadowScene = createShadowScene();
const sliceScene = new SliceScene();
const doubleScene = createDoubleSpinScene();
const sphereScene = new HypersphereScene({ tori: 9 });
const scenes = { dweller: dwellerScene, shadow: shadowScene, slice: sliceScene, double: doubleScene, sphere: sphereScene };
dwellerScene.setDpr(dpr);
dwellerScene.setHeightNorm(window.innerHeight);

/* Optional URL overrides make individual exhibits directly linkable. */
const hParam = parseFloat(params.get('h'));
if (Number.isFinite(hParam)) {
  sliceScene.setH(clamp(hParam, -2, 2));
  sliceScene.setPlaying(false);
}
const presetParam = params.get('preset');
if (presetParam) {
  shadowScene.applyPreset(presetParam);
  doubleScene.applyPreset(presetParam);
  dwellerScene.applyPreset(presetParam);
}
const lensParam = parseFloat(params.get('lens'));
if (Number.isFinite(lensParam)) {
  const lens = clamp(lensParam, 2.2, 5.2);
  shadowScene.setLens(lens);
  doubleScene.setLens(lens);
  dwellerScene.setLens(lens);
}
const modeParam = params.get('mode');
if (modeParam === 'passage' || modeParam === 'shadow') {
  dwellerScene.setMode(modeParam);
}
const depthParam = parseFloat(params.get('depth'));
if (Number.isFinite(depthParam)) {
  dwellerScene.setDepth(clamp(depthParam, -2, 2));
}
const densityParam = parseInt(params.get('density'), 10);
if (Number.isFinite(densityParam)) sphereScene.setDensity(clamp(densityParam, 5, 12));
const flowParam = parseFloat(params.get('flow'));
if (Number.isFinite(flowParam)) sphereScene.setFlowSpeed(clamp(flowParam, 0, 1.5));
sphereScene.setDpr(dpr);

const audio = new AmbientAudio();
audio.setChapter(initialChapter);

let labelsVisible = initialLabels;

const labelOverlay = createLabelOverlay(vertexLabelsEl);
const dwellerLabels = createDwellerLabels(dwellerLabelsEl);

let dwellerPanel;
let shadowPanel;
let doublePanel;
let slicePanel;
let spherePanel;
let chrome;

function handleNavigate(id) {
  goTo(id);
}

function handlePrev() {
  goRelative(-1);
}

function handleNext() {
  goRelative(1);
}

async function handleSoundToggle() {
  await audio.toggle();
  chrome.setSound(audio.enabled);
}

chrome = createChrome({
  chapters: CHAPTERS,
  onNavigate: handleNavigate,
  onPrev: handlePrev,
  onNext: handleNext,
  onBrand: () => goTo(CHAPTER_IDS[0]),
  onSoundToggle: handleSoundToggle,
});

dwellerPanel = createDwellerPanel({ scene: dwellerScene });
shadowPanel = createRotationPanel({
  kind: 'shadow',
  scene: shadowScene,
  initialLabels: labelsVisible,
  onLabelsChange: (on) => {
    labelsVisible = on;
  },
});
doublePanel = createRotationPanel({ kind: 'double', scene: doubleScene });
slicePanel = createSlicePanel({ scene: sliceScene });
spherePanel = createSpherePanel({ scene: sphereScene });

/* -------------------------------------------------------------------------- */
/* Layout: camera view offset & zoom to fit the free stage area               */
/* -------------------------------------------------------------------------- */

const layout = {
  width: window.innerWidth,
  height: window.innerHeight,
  compact: false,
  zoom: 1,
  centerX: window.innerWidth / 2,
  centerY: window.innerHeight / 2,
  availableSpan: 600,
};

/**
 * The canvas always fills the window. The interesting part of the page sits
 * between the story column and the instrument (desktop), or in the fixed top
 * stage (compact). A view offset moves the projection centre there, and a
 * zoom factor scales every chapter's base camera distance so its subject fits.
 */
function measureLayout() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  layout.width = W;
  layout.height = H;

  if (uiHidden) {
    layout.compact = false;
    layout.centerX = W / 2;
    layout.centerY = H / 2;
    const span = Math.max(120, Math.min(W, H) * 0.8);
    layout.availableSpan = span;
    layout.zoom = clamp((0.6556 * H) / span, 0.5, 2.6);
    return;
  }

  const compact = window.matchMedia('(max-width: 1180px)').matches;
  layout.compact = compact;

  if (compact) {
    const rect = stageOverlaysEl.getBoundingClientRect();
    const stageH = Math.max(140, rect.height || 360);
    layout.centerX = W / 2;
    layout.centerY = rect.top + (stageH - 40) / 2;
    const span = Math.max(90, Math.min(W - 40, stageH - 128));
    layout.availableSpan = span;
    layout.zoom = clamp((0.6556 * H) / span, 0.95, 3.8);
    return;
  }

  const storyRect = storyEl.getBoundingClientRect();
  const instRect = instrumentEl.getBoundingClientRect();
  const freeLeft = storyRect.right;
  const freeRight = instRect.left;
  const top = 76 + 84;
  const bottom = H - 70 - 76;
  layout.centerX = (freeLeft + freeRight) / 2;
  layout.centerY = (top + bottom) / 2;
  const freeW = Math.max(240, freeRight - freeLeft);
  const freeH = Math.max(220, bottom - top);
  const span = Math.max(160, Math.min(freeW - 36, freeH - 12));
  layout.availableSpan = span;
  layout.zoom = clamp((0.6556 * H) / span, 0.72, 1.9);
}

function applyProjection() {
  const W = layout.width;
  const H = layout.height;
  camera.aspect = W / H;
  // Positive offsets shift the rendered image up / left; these move the subject
  // toward the free stage centre (centerX, centerY).
  camera.setViewOffset(W, H, W / 2 - layout.centerX, H / 2 - layout.centerY, W, H);
  camera.updateProjectionMatrix();
}

function applyControlLimits() {
  controls.minDistance = 2.7 * layout.zoom;
  controls.maxDistance = 15.5 * layout.zoom;
}

function chapterCamera(id) {
  const cam = CHAPTER_MAP[id].camera;
  const target = new THREE.Vector3(cam.target[0], cam.target[1], cam.target[2]);
  const basePos = new THREE.Vector3(cam.pos[0], cam.pos[1], cam.pos[2]);
  const pos = target.clone().add(basePos.sub(target).multiplyScalar(layout.zoom));
  return { pos, target };
}

/* -------------------------------------------------------------------------- */
/* Chapter state machine                                                      */
/* -------------------------------------------------------------------------- */

let currentId = null;
let currentScene = null;
let transition = null;
let entry = null;
let bloomPulse = 0;

function writeUrl(id) {
  try {
    const url = new URL(window.location.href);
    if (id === CHAPTER_IDS[0]) url.searchParams.delete('chapter');
    else url.searchParams.set('chapter', id);
    window.history.replaceState(null, '', url);
  } catch (error) {
    /* history may be unavailable in sandboxed frames; URL sync is optional. */
  }
}

function setChapter(id, options = {}) {
  const chapter = CHAPTER_MAP[id];
  if (!chapter) return;
  const fromInit = options.fromInit === true;
  const instant = options.instant === true;
  const updateUrl = options.updateUrl !== false;
  const index = CHAPTER_IDS.indexOf(id);
  const sceneObj = scenes[id];
  if (!sceneObj) return;

  const previous = currentScene;
  currentId = id;
  currentScene = sceneObj;

  if (previous && previous !== sceneObj) {
    previous.group.scale.setScalar(1);
    stage.remove(previous.group);
  }
  if (!sceneObj.group.parent) stage.add(sceneObj.group);

  const cam = chapterCamera(id);
  const animate = !fromInit && !instant && !reducedMotion;

  if (animate) {
    entry = { time: 0, dur: 0.95, scene: sceneObj };
    sceneObj.group.scale.setScalar(0.8);
    bloomPulse = 1;
    transition = {
      time: 0,
      dur: 1.15,
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos: cam.pos,
      toTarget: cam.target,
    };
    controls.enabled = false;
  } else {
    entry = null;
    bloomPulse = 0;
    transition = null;
    sceneObj.group.scale.setScalar(1);
    camera.position.copy(cam.pos);
    controls.target.copy(cam.target);
    camera.lookAt(controls.target);
    controls.enabled = true;
    controls.update();
    bloomPass.strength = BLOOM_BASE;
  }

  chrome.setChapter(chapter, index);
  audio.setChapter(id);
  if (updateUrl) writeUrl(id);

  slicePanel.sync();
  if (id !== 'shadow') labelOverlay.hide();
  if (id !== 'dweller') dwellerLabels.hide();
  if (id === 'sphere') spherePanel.sync();
  if (id === 'dweller') dwellerPanel.syncAll();
}

function goTo(id, options = {}) {
  if (!CHAPTER_MAP[id]) return;
  setChapter(id, { instant: options.instant === true, updateUrl: options.updateUrl !== false });
}

function goRelative(delta) {
  const index = CHAPTER_IDS.indexOf(currentId);
  const next = index + delta;
  if (next >= 0 && next < CHAPTER_IDS.length) goTo(CHAPTER_IDS[next]);
}

/* -------------------------------------------------------------------------- */
/* Initial placement & resize                                                 */
/* -------------------------------------------------------------------------- */

measureLayout();
applyProjection();
applyControlLimits();
setChapter(initialChapter, { fromInit: true, updateUrl: false });
chrome.setSound(false);

function onResize() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  composer.setPixelRatio(dpr);
  composer.setSize(W, H);
  sphereScene.setDpr(dpr);
  dwellerScene.setDpr(dpr);
  dwellerScene.setHeightNorm(H);
  stars.material.uniforms.uDpr.value = dpr;

  const oldZoom = layout.zoom;
  measureLayout();
  applyProjection();
  applyControlLimits();

  const ratio = layout.zoom / oldZoom;
  if (Math.abs(ratio - 1) > 1e-4) {
    const offset = camera.position.clone().sub(controls.target).multiplyScalar(ratio);
    camera.position.copy(controls.target).add(offset);
    if (transition) {
      const cam = chapterCamera(currentId);
      transition.toPos.copy(cam.pos);
      transition.toTarget.copy(cam.target);
    } else {
      camera.lookAt(controls.target);
      controls.update();
    }
  }
}

let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(onResize);
});
window.addEventListener('orientationchange', () => {
  window.setTimeout(onResize, 160);
});

/* -------------------------------------------------------------------------- */
/* Keyboard                                                                   */
/* -------------------------------------------------------------------------- */

window.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  const tag = target && target.tagName ? target.tagName : '';
  const isField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable);

  if (event.key === 'Escape' && chrome.isNotesOpen()) {
    chrome.closeNotes();
    return;
  }
  if (isField) return;

  if (event.key >= '1' && event.key <= '9' && parseInt(event.key, 10) <= CHAPTER_IDS.length) {
    const id = CHAPTER_IDS[parseInt(event.key, 10) - 1];
    if (id) goTo(id);
    return;
  }
  switch (event.key) {
    case 'ArrowRight':
      if (!chrome.isNotesOpen()) goRelative(1);
      break;
    case 'ArrowLeft':
      if (!chrome.isNotesOpen()) goRelative(-1);
      break;
    case 'f':
    case 'F':
      if (chrome.isNotesOpen()) chrome.closeNotes();
      else chrome.openNotes();
      break;
    case 'm':
    case 'M':
      handleSoundToggle();
      break;
    default:
      break;
  }
});

/* -------------------------------------------------------------------------- */
/* Frame loop                                                                 */
/* -------------------------------------------------------------------------- */

let lastFrameTime = performance.now();
let elapsed = 0;
let loaderHidden = false;
let fontsReady = false;
let frameCount = 0;
let bootTime = performance.now();

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    fontsReady = true;
  }).catch(() => {
    fontsReady = true;
  });
} else {
  fontsReady = true;
}
window.setTimeout(() => {
  fontsReady = true;
}, 2600);

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function syncUiPerFrame() {
  if (currentId === 'slice') slicePanel.sync();
  if (currentId === 'dweller') {
    dwellerPanel.sync();
    const showLabels = dwellerScene.mode === 'shadow' && dwellerScene.anatomyVisible;
    dwellerLabels.update(dwellerScene.getLabels(camera, layout.width, layout.height), showLabels);
  }
  if (currentId === 'shadow' && shadowPanel) {
    const on = shadowPanel.isLabelsVisible();
    labelOverlay.update(shadowScene.getLabels(camera, layout.width, layout.height), on);
  }
}

function update(rawDt) {
  const dt = frozen ? 0 : rawDt;
  elapsed += dt;

  stars.rotation.y = elapsed * 0.0045;
  stars.rotation.x = Math.sin(elapsed * 0.03) * 0.035;
  stars.material.uniforms.uTime.value = elapsed;

  /* Camera chapter transition */
  if (transition) {
    transition.time += rawDt;
    const t = Math.min(1, transition.time / transition.dur);
    const e = easeInOutCubic(t);
    camera.position.lerpVectors(transition.fromPos, transition.toPos, e);
    controls.target.lerpVectors(transition.fromTarget, transition.toTarget, e);
    camera.lookAt(controls.target);
    if (t >= 1) {
      camera.position.copy(transition.toPos);
      controls.target.copy(transition.toTarget);
      camera.lookAt(controls.target);
      transition = null;
      controls.enabled = true;
      controls.update();
    }
  } else {
    controls.update();
  }

  /* Scene entry & bloom pulse */
  if (entry) {
    entry.time += rawDt;
    const t = Math.min(1, entry.time / entry.dur);
    const e = easeOutCubic(t);
    entry.scene.group.scale.setScalar(0.8 + 0.2 * e);
    if (t >= 1) {
      entry.scene.group.scale.setScalar(1);
      entry = null;
    }
  }
  if (bloomPulse > 0) {
    bloomPulse = Math.max(0, bloomPulse - rawDt * 1.6);
    bloomPass.strength = BLOOM_BASE + easeOutCubic(bloomPulse) * 0.42;
  } else {
    bloomPass.strength = BLOOM_BASE;
  }

  if (currentScene && typeof currentScene.update === 'function') {
    currentScene.update(dt, elapsed);
  }
  syncUiPerFrame();
}

function frame() {
  requestAnimationFrame(frame);
  const now = performance.now();
  const rawDt = Math.min(Math.max((now - lastFrameTime) / 1000, 0), 0.05);
  lastFrameTime = now;
  update(rawDt);
  composer.render();
  frameCount += 1;

  if (!loaderHidden) {
    const readyByTime = performance.now() - bootTime > 550;
    const readyByFrames = frameCount >= 3;
    if (uiHidden) {
      chrome.hideLoader();
      loaderHidden = true;
    } else if (readyByFrames && (fontsReady || performance.now() - bootTime > 2600) && readyByTime) {
      chrome.hideLoader();
      loaderHidden = true;
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Public API for inspections and deterministic captures                      */
/* -------------------------------------------------------------------------- */

window.__HYPERSPACE__ = {
  chapters: [...CHAPTER_IDS],
  get chapter() {
    return currentId;
  },
  get frozen() {
    return frozen;
  },
  get paused() {
    return frozen;
  },
  goTo(id, options = {}) {
    goTo(id, { instant: options.instant === true, updateUrl: options.updateUrl !== false });
    return currentId;
  },
  next() {
    goRelative(1);
  },
  prev() {
    goRelative(-1);
  },
  freeze(value = true) {
    frozen = Boolean(value);
    return frozen;
  },
  render() {
    update(0);
    composer.render();
  },
  renderNow() {
    update(0);
    composer.render();
  },
  setSlice(h, options = {}) {
    sliceScene.setH(Number(h));
    if (options.pause !== false) sliceScene.setPlaying(false);
    slicePanel.sync();
    return sliceScene.h;
  },
  setDwellerMode(mode) {
    const next = dwellerScene.setMode(mode);
    if (dwellerPanel) dwellerPanel.syncAll();
    return next;
  },
  setDwellerDepth(h, options = {}) {
    const value = dwellerScene.setDepth(h, options);
    if (dwellerPanel) dwellerPanel.sync();
    return value;
  },
  getScene(id) {
    return scenes[id] || null;
  },
  getState() {
    const states = {};
    for (const key of CHAPTER_IDS) {
      const sceneObj = scenes[key];
      const base = sceneObj.getState();
      if (key === 'shadow' || key === 'double') {
        base.speeds = { ...sceneObj.speeds };
      }
      states[key] = base;
    }
    return {
      chapter: currentId,
      frozen,
      compact: layout.compact,
      zoom: Number(layout.zoom.toFixed(3)),
      center: [Number(layout.centerX.toFixed(1)), Number(layout.centerY.toFixed(1))],
      camera: camera.position.toArray().map((n) => Number(n.toFixed(3))),
      target: controls.target.toArray().map((n) => Number(n.toFixed(3))),
      transitioning: Boolean(transition),
      labelsVisible,
      sound: audio.enabled,
      states,
    };
  },
};

bootTime = performance.now();
lastFrameTime = performance.now();
requestAnimationFrame(frame);
