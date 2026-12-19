import * as THREE from 'three';
import { buildTesseract, buildCell24, wColor, zeroSpeeds } from '../core/math4d.js';
import { PolytopeRenderer } from './PolytopeRenderer.js';
import { ROTATION_PRESETS } from '../data.js';

const _camVec = new THREE.Vector3();
const _labelColor = new THREE.Color();

class RotatingScene {
  constructor(options) {
    this.kind = options.kind;
    this.defaultSpeeds = { ...zeroSpeeds(), ...options.speeds };
    this.speeds = { ...this.defaultSpeeds };
    this.defaultAngles = { ...zeroSpeeds(), ...options.angles };
    this.defaultLens = options.lens;
    this.group = new THREE.Group();
    this.group.name = options.kind;

    this.renderer = new PolytopeRenderer(options.polytope, {
      edgeRadius: options.edgeRadius,
      vertexRadius: options.vertexRadius,
      cellOpacity: options.cellOpacity,
      depth: options.lens,
      angles: this.defaultAngles,
      name: options.kind,
    });
    this.renderer.group.scale.setScalar(options.groupScale ?? 1);
    this.group.add(this.renderer.group);
  }

  setSpeed(planeId, value) {
    this.speeds[planeId] = value;
  }

  setSpeeds(partial) {
    this.speeds = { ...zeroSpeeds(), ...partial };
  }

  applyPreset(presetId) {
    const preset = ROTATION_PRESETS[this.kind].find((p) => p.id === presetId);
    if (!preset) return;
    this.setSpeeds(preset.speeds);
  }

  activePreset() {
    for (const preset of ROTATION_PRESETS[this.kind]) {
      const target = { ...zeroSpeeds(), ...preset.speeds };
      const same = Object.keys(target).every((id) => Math.abs(target[id] - (this.speeds[id] || 0)) < 1e-4);
      if (same) return preset.id;
    }
    return null;
  }

  setLens(value) {
    this.lens = value;
    this.renderer.setDepth(value);
    this.renderer.step(0, null, 0);
  }

  setCellsVisible(visible) {
    this.renderer.setCellsVisible(visible);
  }

  update(dt, elapsed) {
    this.renderer.step(dt, this.speeds, elapsed);
  }

  redraw(elapsed = 0) {
    this.renderer.step(0, null, elapsed);
  }

  resetOrientation() {
    this.renderer.angles = { ...this.defaultAngles };
    this.redraw();
  }

  isStill() {
    return Object.values(this.speeds).every((v) => Math.abs(v) < 1e-4);
  }

  getState() {
    return {
      speeds: { ...this.speeds },
      angles: { ...this.renderer.angles },
      lens: this.lens ?? this.defaultLens,
      cellsVisible: this.renderer.cellGroup.visible,
    };
  }
}

export class ShadowScene extends RotatingScene {
  constructor(polytope) {
    super({
      kind: 'shadow',
      polytope,
      speeds: { xw: 0.32 },
      angles: { xw: 0.58, xy: 0.26, xz: -0.12, yz: 0.2 },
      lens: 3.2,
      edgeRadius: 0.0125,
      vertexRadius: 0.036,
      cellOpacity: 0.9,
      groupScale: 0.98,
    });
    this.lens = 3.2;
    this.defaultLens = 3.2;
    this.labels = [];
  }

  /** Returns projected screen-space labels for the 16 vertices. */
  getLabels(camera, width, height) {
    this.renderer.group.updateMatrixWorld(true);
    const out = this.labels;
    out.length = 0;
    const { rotated, projected } = this.renderer;
    for (let i = 0; i < projected.length; i += 1) {
      const p = projected[i];
      _camVec.set(p[0], p[1], p[2]).applyMatrix4(this.renderer.group.matrixWorld).project(camera);
      wColor(rotated[i][3], _labelColor);
      let bits = '';
      for (let a = 0; a < 4; a += 1) bits += (i >> a) & 1 ? '1' : '0';
      out.push({
        index: i,
        bits,
        x: (_camVec.x * 0.5 + 0.5) * width,
        y: (-_camVec.y * 0.5 + 0.5) * height,
        visible: _camVec.z > -1 && _camVec.z < 1 && Math.abs(_camVec.x) < 1.05 && Math.abs(_camVec.y) < 1.05,
        color: '#' + _labelColor.getHexString(),
        w: rotated[i][3],
      });
    }
    return out;
  }
}

export class DoubleSpinScene extends RotatingScene {
  constructor(polytope) {
    super({
      kind: 'double',
      polytope,
      speeds: { xw: 0.36, yz: 0.36 },
      angles: { xw: 0.42, yz: 0.24, xy: 0.16, xz: -0.1 },
      lens: 3.2,
      edgeRadius: 0.0085,
      vertexRadius: 0.03,
      cellOpacity: 0.7,
      groupScale: 1.42,
    });
    this.lens = 3.2;
    this.defaultLens = 3.2;
  }
}

export function createShadowScene() {
  return new ShadowScene(buildTesseract());
}

export function createDoubleSpinScene() {
  return new DoubleSpinScene(buildCell24());
}
