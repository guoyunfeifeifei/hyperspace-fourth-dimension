import { ROTATION_PRESETS } from './data.js';
import { PLANES } from './core/math4d.js';

const SPEED_MIN = -0.8;
const SPEED_MAX = 0.8;
const LENS_MIN = 2.2;
const LENS_MAX = 5.2;

export function formatSigned(value, digits = 2) {
  const eps = 0.5 * 10 ** -digits;
  if (Math.abs(value) < eps) return (0).toFixed(digits);
  return (value > 0 ? '+' : '-') + Math.abs(value).toFixed(digits);
}

function clamp01(v) {
  return Math.min(1, Math.max(0, v));
}

/** Paint a track that fills from the left edge. */
function paintLeft(input, value, min, max) {
  const pct = clamp01((value - min) / (max - min)) * 100;
  input.style.setProperty('--track-a', '0%');
  input.style.setProperty('--track-b', pct.toFixed(2) + '%');
}

/** Paint a track that fills outward from zero in the middle. */
function paintCentered(input, value, min, max) {
  const pct = clamp01((value - min) / (max - min)) * 100;
  const zero = clamp01((0 - min) / (max - min)) * 100;
  input.style.setProperty('--track-a', Math.min(pct, zero).toFixed(2) + '%');
  input.style.setProperty('--track-b', Math.max(pct, zero).toFixed(2) + '%');
}

function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

function setPill(pill, text, idle) {
  if (!pill) return;
  setText(pill.querySelector('span'), text);
  pill.classList.toggle('is-idle', Boolean(idle));
}

/* ==========================================================================
   Chrome: top bar, story copy, stage overlays, pager, notes drawer, loader
   ========================================================================== */

export function createChrome({ chapters, onNavigate, onPrev, onNext, onBrand, onSoundToggle }) {
  const app = document.getElementById('app');
  const tabs = [...document.querySelectorAll('.chapter-tab')];
  const overlays = [...document.querySelectorAll('.overlay')];
  const panels = [...document.querySelectorAll('.panel')];
  const dots = [...document.querySelectorAll('#progressDots .pdot')];

  const refs = {
    storyBody: document.getElementById('storyBody'),
    chapterIndex: document.getElementById('chapterIndex'),
    chapterKicker: document.getElementById('chapterKicker'),
    chapterTitle: document.getElementById('chapterTitle'),
    chapterLead: document.getElementById('chapterLead'),
    chapterIdea: document.getElementById('chapterIdea'),
    chapterTry: document.getElementById('chapterTry'),
    chapterFacts: document.getElementById('chapterFacts'),
    stageLabel: document.getElementById('stageLabel'),
    stageTag: document.getElementById('stageTag'),
    prevBtn: document.getElementById('prevBtn'),
    prevLabel: document.getElementById('prevLabel'),
    nextBtn: document.getElementById('nextBtn'),
    nextLabel: document.getElementById('nextLabel'),
    notesOpen: document.getElementById('notesOpen'),
    notesClose: document.getElementById('notesClose'),
    notesDrawer: document.getElementById('notesDrawer'),
    scrim: document.getElementById('scrim'),
    soundToggle: document.getElementById('soundToggle'),
    soundLabel: document.getElementById('soundLabel'),
    loader: document.getElementById('loader'),
  };

  let notesOpen = false;
  let lastFocus = null;
  let pulseTimer = 0;

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => onNavigate(tab.dataset.go));
  });
  if (refs.prevBtn) refs.prevBtn.addEventListener('click', () => onPrev());
  if (refs.nextBtn) refs.nextBtn.addEventListener('click', () => onNext());
  const brand = document.getElementById('brandHome');
  if (brand) brand.addEventListener('click', () => onBrand && onBrand());
  if (refs.soundToggle) refs.soundToggle.addEventListener('click', () => onSoundToggle && onSoundToggle());
  if (refs.notesOpen) refs.notesOpen.addEventListener('click', openNotes);
  if (refs.notesClose) refs.notesClose.addEventListener('click', closeNotes);
  if (refs.scrim) refs.scrim.addEventListener('click', closeNotes);

  function openNotes() {
    if (notesOpen) return;
    notesOpen = true;
    lastFocus = document.activeElement;
    refs.notesDrawer.classList.add('is-open');
    refs.notesDrawer.setAttribute('aria-hidden', 'false');
    refs.scrim.classList.add('is-open');
    if (refs.notesDrawer.inert !== undefined) refs.notesDrawer.inert = false;
    window.setTimeout(() => {
      if (notesOpen && refs.notesClose) refs.notesClose.focus({ preventScroll: true });
    }, 60);
  }

  function closeNotes(restoreFocus = true) {
    if (!notesOpen) return;
    notesOpen = false;
    refs.notesDrawer.classList.remove('is-open');
    refs.notesDrawer.setAttribute('aria-hidden', 'true');
    refs.scrim.classList.remove('is-open');
    if (refs.notesDrawer.inert !== undefined) refs.notesDrawer.inert = true;
    if (restoreFocus && lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }

  /** Keep hidden UI out of the tab order. */
  refs.notesDrawer.inert = true;

  function setSound(enabled) {
    if (!refs.soundToggle) return;
    refs.soundToggle.classList.toggle('is-on', enabled);
    refs.soundToggle.setAttribute('aria-pressed', String(enabled));
    setText(refs.soundLabel, enabled ? 'Sound on' : 'Sound off');
  }

  function setChapter(chapter, index) {
    closeNotes(false);

    app.dataset.chapter = chapter.id;

    refs.chapterIndex.textContent = chapter.index;
    refs.chapterKicker.textContent = chapter.kicker;
    const titleSpan = refs.chapterTitle.querySelector('span');
    const titleEm = refs.chapterTitle.querySelector('em');
    if (titleSpan) titleSpan.textContent = chapter.title;
    if (titleEm) titleEm.textContent = chapter.titleEm;
    refs.chapterLead.textContent = chapter.lead;
    refs.chapterIdea.textContent = chapter.idea;
    refs.chapterTry.textContent = chapter.try;

    refs.chapterFacts.innerHTML = chapter.facts
      .map(([value, label]) => '<div><dt>' + value + '</dt><dd>' + label + '</dd></div>')
      .join('');

    // Restart the story entrance.
    refs.storyBody.classList.remove('is-entering');
    void refs.storyBody.offsetWidth;
    refs.storyBody.classList.add('is-entering');

    refs.stageLabel.textContent = chapter.stageLabel;
    refs.stageTag.textContent = chapter.stageTag;

    tabs.forEach((tab) => {
      const active = tab.dataset.go === chapter.id;
      tab.classList.toggle('is-active', active);
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });

    overlays.forEach((overlay) => {
      overlay.classList.toggle('is-active', overlay.dataset.overlay === chapter.overlay);
    });

    panels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panel === chapter.id);
    });

    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === index);
      dot.classList.toggle('is-done', i < index);
    });

    const prev = chapters[index - 1];
    const next = chapters[index + 1];
    setText(refs.prevLabel, prev ? prev.nav : 'Start');
    setText(refs.nextLabel, next ? next.nav : 'End');
    refs.prevBtn.disabled = !prev;
    refs.nextBtn.disabled = !next;
    refs.prevBtn.title = prev ? 'Previous chapter — ' + prev.nav : 'This is the first chapter';
    refs.nextBtn.title = next ? 'Next chapter — ' + next.nav : 'This is the last chapter';
    refs.prevBtn.setAttribute('aria-label', prev ? 'Previous chapter: ' + prev.nav : 'First chapter');
    refs.nextBtn.setAttribute('aria-label', next ? 'Next chapter: ' + next.nav : 'Last chapter');
  }

  function flashReadout() {
    const readout = document.getElementById('stageReadout');
    if (!readout) return;
    readout.classList.remove('is-pulsing');
    void readout.offsetWidth;
    readout.classList.add('is-pulsing');
    clearTimeout(pulseTimer);
    pulseTimer = window.setTimeout(() => readout.classList.remove('is-pulsing'), 900);
  }

  function hideLoader() {
    if (refs.loader) refs.loader.classList.add('is-done');
    app.classList.remove('is-loading');
  }

  return {
    setChapter,
    setSound,
    openNotes,
    closeNotes,
    isNotesOpen: () => notesOpen,
    hideLoader,
    flashReadout,
    app,
  };
}

/* ==========================================================================
   Rotation panels: shared by the Dweller, Shadow (02) and Double Spin (04)
   ========================================================================== */

export function createRotationPanel({ kind, scene, initialLabels = false, onLabelsChange, onChange }) {
  const rowsRoot = document.querySelector('[data-rotation="' + kind + '"]');
  const presetsRoot = document.querySelector('[data-presets="' + kind + '"]');
  const lensRoot = document.querySelector('[data-lens="' + kind + '"]');
  const cellsToggle = document.querySelector('[data-toggle="' + kind + '-cells"]');
  const labelsToggle = kind === 'shadow' ? document.querySelector('[data-toggle="shadow-labels"]') : null;
  const resetBtn = document.querySelector('[data-reset="' + kind + '"]');
  const pill = document.querySelector('.status-pill[data-status="' + kind + '"]');

  let labelsOn = Boolean(initialLabels);

  /* ---- rotation sliders ---- */
  rowsRoot.replaceChildren();
  const rows = new Map();
  const groups = [
    { cls: 'rotation-group--4d', title: '4D planes', hint: 'W turns into space', planes: PLANES.filter((p) => p.fourth) },
    { cls: 'rotation-group--3d', title: '3D planes', hint: 'Turn the whole view', planes: PLANES.filter((p) => !p.fourth) },
  ];

  for (const group of groups) {
    const groupEl = document.createElement('div');
    groupEl.className = 'rotation-group ' + group.cls;

    const head = document.createElement('div');
    head.className = 'rotation-group-head';
    head.innerHTML = '<span>' + group.title + '</span><span>' + group.hint + '</span>';
    groupEl.appendChild(head);

    for (const plane of group.planes) {
      const row = document.createElement('div');
      row.className = 'rot-row';
      row.dataset.plane = plane.id;

      const name = document.createElement('label');
      name.className = 'rot-name';
      name.htmlFor = 'rot-' + kind + '-' + plane.id;
      name.innerHTML = '<i></i><span>' + plane.label + '</span>';

      const input = document.createElement('input');
      input.type = 'range';
      input.className = 'rot-range';
      input.id = 'rot-' + kind + '-' + plane.id;
      input.min = String(SPEED_MIN);
      input.max = String(SPEED_MAX);
      input.step = '0.01';
      input.value = '0';
      input.setAttribute('aria-label', plane.label + ' rotation speed');

      const output = document.createElement('output');
      output.htmlFor = input.id;
      output.textContent = '0.00';

      row.append(name, input, output);
      groupEl.appendChild(row);

      const entry = { el: row, input, output, plane };
      rows.set(plane.id, entry);

      input.addEventListener('input', () => {
        const value = parseFloat(input.value);
        scene.setSpeed(plane.id, value);
        syncRows();
        syncPresets();
        syncStatus();
        if (onChange) onChange('speed', plane.id, value);
      });
      // Double-click a slider to return that plane to rest.
      input.addEventListener('dblclick', () => {
        scene.setSpeed(plane.id, 0);
        syncAll();
        if (onChange) onChange('speed', plane.id, 0);
      });
    }

    rowsRoot.appendChild(groupEl);
  }

  /* ---- presets ---- */
  presetsRoot.replaceChildren();
  const chips = new Map();
  for (const preset of ROTATION_PRESETS[kind]) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = preset.label;
    chip.addEventListener('click', () => {
      scene.applyPreset(preset.id);
      syncAll();
      if (onChange) onChange('preset', preset.id);
    });
    presetsRoot.appendChild(chip);
    chips.set(preset.id, chip);
  }

  /* ---- lens ---- */
  lensRoot.replaceChildren();
  const lensField = document.createElement('label');
  lensField.className = 'range-field';
  lensField.htmlFor = 'lens-' + kind;
  const lensId = 'lens-' + kind;
  lensField.innerHTML =
    '<span class="range-head"><span>Perspective lens</span><output id="' + lensId + '-out">3.20</output></span>' +
    '<input class="range" id="' + lensId + '" type="range" min="' + LENS_MIN + '" max="' + LENS_MAX + '" step="0.05" value="3.2" />' +
    '<span class="range-ends"><span>Strong 4D depth</span><span>Subtle</span></span>';
  lensRoot.appendChild(lensField);
  const lensInput = lensField.querySelector('input');
  const lensOutput = lensField.querySelector('output');

  lensInput.addEventListener('input', () => {
    const value = parseFloat(lensInput.value);
    scene.setLens(value);
    syncLens();
    if (onChange) onChange('lens', value);
  });

  /* ---- toggles ---- */
  if (cellsToggle) {
    cellsToggle.addEventListener('click', () => {
      const next = !scene.renderer.cellGroup.visible;
      scene.setCellsVisible(next);
      syncCells();
      if (onChange) onChange('cells', next);
    });
  }

  if (labelsToggle) {
    labelsToggle.addEventListener('click', () => {
      labelsOn = !labelsOn;
      syncLabels();
      if (onLabelsChange) onLabelsChange(labelsOn);
      if (onChange) onChange('labels', labelsOn);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      scene.resetOrientation();
      if (onChange) onChange('orientation');
    });
  }

  /* ---- sync helpers ---- */
  function syncRows() {
    for (const [id, row] of rows) {
      const value = Number(scene.speeds[id] || 0);
      const shown = Math.max(SPEED_MIN, Math.min(SPEED_MAX, value));
      row.input.value = String(shown);
      setText(row.output, formatSigned(value, 2));
      row.el.classList.toggle('is-active', Math.abs(value) > 1e-4);
      paintCentered(row.input, shown, SPEED_MIN, SPEED_MAX);
    }
  }

  function syncPresets() {
    const active = scene.activePreset();
    for (const [id, chip] of chips) {
      const on = id === active;
      chip.classList.toggle('is-active', on);
      chip.setAttribute('aria-pressed', String(on));
    }
  }

  function syncStatus() {
    const still = scene.isStill();
    setPill(pill, still ? 'Still' : 'Spinning', still);
  }

  function syncLens() {
    const value = Number(scene.lens ?? scene.defaultLens ?? 3.2);
    lensInput.value = String(value);
    setText(lensOutput, value.toFixed(2));
    paintLeft(lensInput, value, LENS_MIN, LENS_MAX);
  }

  function syncCells() {
    if (!cellsToggle) return;
    const on = scene.renderer.cellGroup.visible;
    cellsToggle.classList.toggle('is-on', on);
    cellsToggle.setAttribute('aria-pressed', String(on));
  }

  function syncLabels() {
    if (!labelsToggle) return;
    labelsToggle.classList.toggle('is-on', labelsOn);
    labelsToggle.setAttribute('aria-pressed', String(labelsOn));
  }

  function syncAll() {
    syncRows();
    syncPresets();
    syncStatus();
    syncLens();
    syncCells();
    syncLabels();
  }

  syncAll();

  return {
    kind,
    syncAll,
    syncRows,
    syncLens,
    setLabelsVisible(value) {
      labelsOn = Boolean(value);
      syncLabels();
    },
    isLabelsVisible: () => labelsOn,
  };
}

/* ==========================================================================
   Slice panel (chapter 03)
   ========================================================================== */

export function createSlicePanel({ scene, onChange }) {
  const el = (id) => document.getElementById(id);
  const range = el('sliceRange');
  const timeline = el('timelineRange');
  const thumb = el('timelineThumb');
  const timelineShape = el('timelineShape');
  const sliceValue = el('sliceValue');
  const rangeOut = el('sliceRangeOut');
  const shapeName = el('sliceShapeName');
  const shapeDetail = el('sliceShapeDetail');
  const playBtn = el('slicePlay');
  const playLabel = el('slicePlayLabel');
  const speed = el('sliceSpeed');
  const speedOut = el('sliceSpeedOut');
  const pill = document.querySelector('.status-pill[data-status="slice"]');

  let lastThumb = '';

  function scrub(value, source) {
    scene.setPlaying(false);
    scene.setH(value);
    sync();
    if (onChange) onChange('scrub', source);
  }

  range.addEventListener('input', () => scrub(parseFloat(range.value), 'range'));
  timeline.addEventListener('input', () => scrub(parseFloat(timeline.value), 'timeline'));

  playBtn.addEventListener('click', () => {
    scene.togglePlaying();
    sync();
    if (onChange) onChange('playing', scene.playing);
  });

  speed.addEventListener('input', () => {
    const value = parseFloat(speed.value);
    scene.setSpeed(value);
    sync();
    if (onChange) onChange('speed', value);
  });

  function sync() {
    const state = scene.getState();
    const h = state.h;
    const pct = ((h + 2) / 4) * 100;
    const pctText = pct.toFixed(2) + '%';

    setText(sliceValue, formatSigned(h, 3));
    setText(rangeOut, formatSigned(h, 2));
    setText(timelineShape, state.shape.name);
    setText(shapeName, state.shape.name);
    setText(shapeDetail, state.shape.detail);

    const hText = h.toFixed(3);
    if (range.value !== hText) range.value = hText;
    if (timeline.value !== hText) timeline.value = hText;
    if (pctText !== lastThumb) {
      thumb.style.left = pctText;
      lastThumb = pctText;
    }

    const playing = state.playing;
    playBtn.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.title = playing ? 'Pause the auto-scan' : 'Let the tesseract drift through our space';
    setText(playLabel, playing ? 'Pause scan' : 'Auto-scan');
    setPill(pill, playing ? 'Scanning' : 'Paused', !playing);

    const speedText = state.speed.toFixed(2);
    if (document.activeElement !== speed) speed.value = speedText;
    setText(speedOut, speedText);
    paintLeft(speed, state.speed, 0.04, 0.5);
  }

  sync();
  return { sync };
}

/* ==========================================================================
   Sphere panel (chapter 05)
   ========================================================================== */

export function createSpherePanel({ scene, onChange }) {
  const el = (id) => document.getElementById(id);
  const count = el('sphereCount');
  const flow = el('sphereFlow');
  const flowOut = el('sphereFlowOut');
  const density = el('sphereDensity');
  const densityOut = el('sphereDensityOut');
  const playBtn = el('spherePlay');
  const playLabel = el('spherePlayLabel');
  const ringsToggle = el('sphereRingsToggle');
  const pointsToggle = el('spherePointsToggle');
  const resetBtn = el('sphereReset');
  const pill = document.querySelector('.status-pill[data-status="sphere"]');

  flow.addEventListener('input', () => {
    scene.setFlowSpeed(parseFloat(flow.value));
    sync();
    if (onChange) onChange('flow', scene.flowSpeed);
  });

  density.addEventListener('input', () => {
    scene.setDensity(parseInt(density.value, 10));
    sync();
    if (onChange) onChange('density', scene.tori);
  });

  playBtn.addEventListener('click', () => {
    scene.togglePlaying();
    sync();
    if (onChange) onChange('playing', scene.playing);
  });

  ringsToggle.addEventListener('click', () => {
    scene.setShowRings(!scene.showRings);
    sync();
    if (onChange) onChange('rings', scene.showRings);
  });

  pointsToggle.addEventListener('click', () => {
    scene.setShowPoints(!scene.showPoints);
    sync();
    if (onChange) onChange('points', scene.showPoints);
  });

  resetBtn.addEventListener('click', () => {
    scene.reset();
    sync();
    if (onChange) onChange('reset');
  });

  function sync() {
    const state = scene.getState();
    setText(count, state.ringCount.toLocaleString('en-US'));
    setText(flowOut, state.flowSpeed.toFixed(2) + '×');
    setText(densityOut, String(state.tori));
    if (document.activeElement !== flow) flow.value = String(state.flowSpeed);
    if (document.activeElement !== density) density.value = String(state.tori);
    paintLeft(flow, state.flowSpeed, 0, 1.5);
    paintLeft(density, state.tori, 5, 12);

    ringsToggle.classList.toggle('is-on', state.showRings);
    ringsToggle.setAttribute('aria-pressed', String(state.showRings));
    pointsToggle.classList.toggle('is-on', state.showPoints);
    pointsToggle.setAttribute('aria-pressed', String(state.showPoints));

    playBtn.classList.toggle('is-playing', state.playing);
    playBtn.setAttribute('aria-pressed', String(state.playing));
    playBtn.title = state.playing ? 'Pause the flow' : 'Resume the flow';
    setText(playLabel, state.playing ? 'Pause flow' : 'Resume flow');

    const streaming = state.playing && state.flowSpeed > 0;
    setPill(pill, streaming ? 'Streaming' : 'Still', !streaming);
  }

  sync();
  return { sync };
}

/* ==========================================================================
   Dweller panel (chapter 01): shadow rotation + passage scan in one card
   ========================================================================== */

export function createDwellerPanel({ scene, onChange }) {
  const app = document.getElementById('app');
  const el = (id) => document.getElementById(id);
  const modeBtns = [...document.querySelectorAll('[data-dweller-mode-btn]')];
  const anatomyToggles = [...document.querySelectorAll('[data-toggle="dweller-anatomy"]')];
  const walkToggle = document.querySelector('[data-toggle="dweller-walk"]');
  const stageLabel = el('stageLabel');
  const stageTag = el('stageTag');

  // Shadow mode reuses the shared six-plane rotation controls.
  const rotationPanel = createRotationPanel({
    kind: 'dweller',
    scene,
    onChange: (type, value) => {
      sync();
      if (onChange) onChange(type, value);
    },
  });

  const range = el('dwellerRange');
  const timeline = el('dwellerTimelineRange');
  const thumb = el('dwellerTimelineThumb');
  const timelineRegion = el('dwellerTimelineRegion');
  const valueOut = el('dwellerValue');
  const rangeOut = el('dwellerRangeOut');
  const regionName = el('dwellerRegion');
  const regionDetail = el('dwellerRegionDetail');
  const overlayEq = el('dwellerOverlayEq');
  const playBtn = el('dwellerPlay');
  const playLabel = el('dwellerPlayLabel');
  const speed = el('dwellerSpeed');
  const speedOut = el('dwellerSpeedOut');
  const resetPassage = el('dwellerResetPassage');
  const pill = document.querySelector('.status-pill[data-status="dweller"]');

  let lastThumb = '';

  function scrub(value) {
    scene.setPlaying(false);
    scene.setH(value);
    sync();
    if (onChange) onChange('depth', scene.h);
  }

  range.addEventListener('input', () => scrub(parseFloat(range.value)));
  timeline.addEventListener('input', () => scrub(parseFloat(timeline.value)));

  playBtn.addEventListener('click', () => {
    scene.togglePlaying();
    sync();
    if (onChange) onChange('playing', scene.playing);
  });

  speed.addEventListener('input', () => {
    scene.setDriftSpeed(parseFloat(speed.value));
    sync();
    if (onChange) onChange('driftSpeed', scene.driftSpeed);
  });

  resetPassage.addEventListener('click', () => {
    scene.resetPassage();
    sync();
    if (onChange) onChange('resetPassage');
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      scene.setMode(btn.dataset.dwellerModeBtn);
      sync();
      if (onChange) onChange('mode', scene.mode);
    });
  });

  anatomyToggles.forEach((btn) => {
    btn.addEventListener('click', () => {
      scene.setAnatomyVisible(!scene.anatomyVisible);
      sync();
      if (onChange) onChange('anatomy', scene.anatomyVisible);
    });
  });

  if (walkToggle) {
    walkToggle.addEventListener('click', () => {
      scene.setWalking(!scene.walking);
      sync();
      if (onChange) onChange('walking', scene.walking);
    });
  }

  function sync() {
    const state = scene.getState();
    const passage = state.mode === 'passage';
    app.dataset.dwellerMode = state.mode;

    modeBtns.forEach((btn) => {
      const on = btn.dataset.dwellerModeBtn === state.mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });

    anatomyToggles.forEach((btn) => {
      btn.classList.toggle('is-on', state.anatomyVisible);
      btn.setAttribute('aria-pressed', String(state.anatomyVisible));
    });
    if (walkToggle) {
      walkToggle.classList.toggle('is-on', state.walking);
      walkToggle.setAttribute('aria-pressed', String(state.walking));
    }

    if (app.dataset.chapter === 'dweller') {
      setText(stageLabel, passage ? 'THE DWELLER · 3D CROSS-SECTION' : 'THE DWELLER · 4D SHADOW');
      setText(stageTag, passage ? 'what our space meets' : 'what reaches our eyes');
    }

    if (passage) {
      setPill(pill, state.playing ? 'Crossing' : 'Paused', !state.playing);
    } else {
      const still = scene.isStill();
      setPill(pill, still ? 'Still' : 'Spinning', still);
    }

    const h = state.h;
    const pct = ((h + 2) / 4) * 100;
    const pctText = pct.toFixed(2) + '%';
    setText(valueOut, formatSigned(h, 3));
    setText(overlayEq, formatSigned(h, 3));
    setText(rangeOut, formatSigned(h, 2));
    setText(timelineRegion, state.region.name);
    setText(regionName, state.region.name);
    setText(regionDetail, state.region.detail);

    const hText = h.toFixed(3);
    if (range.value !== hText) range.value = hText;
    if (timeline.value !== hText) timeline.value = hText;
    if (pctText !== lastThumb) {
      thumb.style.left = pctText;
      lastThumb = pctText;
    }

    playBtn.classList.toggle('is-playing', state.playing);
    playBtn.setAttribute('aria-pressed', String(state.playing));
    playBtn.title = state.playing ? 'Pause the scan' : 'Let the Dweller cross our space';
    setText(playLabel, state.playing ? 'Pause scan' : 'Auto-scan');

    const speedText = state.driftSpeed.toFixed(2);
    if (document.activeElement !== speed) speed.value = speedText;
    setText(speedOut, speedText);
    paintLeft(speed, state.driftSpeed, 0.06, 0.5);
  }

  sync();

  return {
    sync,
    syncAll() {
      rotationPanel.syncAll();
      sync();
    },
    syncLens() {
      rotationPanel.syncLens();
    },
  };
}

/* ==========================================================================
   Dweller anatomy callouts (chapter 01, Shadow mode)
   ========================================================================== */

export function createDwellerLabels(container) {
  const pool = new Map();

  function makeLabel(label) {
    const el = document.createElement('div');
    el.className = 'dweller-label';
    const dot = document.createElement('i');
    dot.className = 'dl-dot';
    const title = document.createElement('span');
    title.className = 'dl-title';
    const note = document.createElement('span');
    note.className = 'dl-note';
    el.append(dot, title, note);
    container.appendChild(el);
    const entry = { el, title, note, lastTitle: '', lastNote: '', lastColor: '' };
    pool.set(label.id, entry);
    return entry;
  }

  return {
    update(labels, visible) {
      container.classList.toggle('is-on', Boolean(visible));
      if (!visible) return;
      for (const label of labels) {
        const entry = pool.get(label.id) || makeLabel(label);
        if (entry.lastTitle !== label.title) {
          entry.title.textContent = label.title;
          entry.lastTitle = label.title;
        }
        if (entry.lastNote !== label.note) {
          entry.note.textContent = label.note;
          entry.lastNote = label.note;
        }
        if (entry.lastColor !== label.color) {
          entry.el.classList.toggle('dweller-label--amber', label.color === 'amber');
          entry.el.classList.toggle('dweller-label--cyan', label.color !== 'amber');
          entry.lastColor = label.color;
        }
        /* Keep the pill fully inside the viewport (important on phones). */
        const vw = window.innerWidth || 1440;
        const vh = window.innerHeight || 900;
        const halfW = (entry.el.offsetWidth || 110) * 0.5;
        const halfH = (entry.el.offsetHeight || 22) * 0.5;
        const lx = Math.min(vw - halfW - 8, Math.max(halfW + 8, label.x));
        const ly = Math.min(vh - halfH - 8, Math.max(halfH + 8, label.y));
        entry.el.style.transform = 'translate3d(' + lx.toFixed(1) + 'px, ' + ly.toFixed(1) + 'px, 0) translate(-50%, -50%)';
        entry.el.style.opacity = label.visible ? '1' : '0';
      }
    },
    hide() {
      container.classList.remove('is-on');
    },
  };
}

/* ==========================================================================
   Vertex coordinate labels (chapter 02, optional)
   ========================================================================== */

export function createLabelOverlay(container) {
  const pool = new Map();

  function makeLabel(index) {
    const el = document.createElement('div');
    el.className = 'vertex-label';
    el.dataset.index = String(index);
    const bits = document.createElement('span');
    bits.className = 'vl-bits';
    const w = document.createElement('span');
    w.className = 'vl-w';
    el.append(bits, w);
    container.appendChild(el);
    const entry = { el, bits, w, lastBits: '', lastW: '' };
    pool.set(index, entry);
    return entry;
  }

  return {
    update(labels, visible) {
      container.classList.toggle('is-on', Boolean(visible));
      if (!visible) return;
      for (const label of labels) {
        const entry = pool.get(label.index) || makeLabel(label.index);
        if (entry.lastBits !== label.bits) {
          entry.bits.textContent = label.bits;
          entry.lastBits = label.bits;
        }
        const wText = 'w ' + formatSigned(label.w, 2);
        if (entry.lastW !== wText) {
          entry.w.textContent = wText;
          entry.lastW = wText;
        }
        entry.el.style.setProperty('--vl-color', label.color);
        entry.el.style.transform = 'translate3d(' + (label.x + 9).toFixed(1) + 'px, ' + (label.y - 11).toFixed(1) + 'px, 0)';
        entry.el.style.opacity = label.visible ? '1' : '0';
      }
    },
    hide() {
      container.classList.remove('is-on');
    },
  };
}
