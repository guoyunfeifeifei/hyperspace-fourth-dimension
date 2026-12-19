import * as THREE from 'three';
import {
  PLANES,
  composeRotation4,
  zeroSpeeds,
  apply4,
  COLOR_LOW,
  COLOR_MID,
  COLOR_HIGH,
} from '../core/math4d.js';
import { ROTATION_PRESETS } from '../data.js';
import {
  buildDwellerGeometry,
  dwellerRegion,
  DWELLER_CALLOUTS,
  DWELLER_TILT_SHADOW,
  DWELLER_TILT_PASSAGE,
} from '../core/dweller.js';

const LENS_MIN = 2.2;
const LENS_MAX = 5.2;
const WALK_FREQ = 2.0;

const VERTEX = /* glsl */ `
  uniform mat4 uRot;
  uniform float uTilt;
  uniform float uPassage;
  uniform float uDepth;
  uniform float uH;
  uniform float uTime;
  uniform float uWalk;
  uniform float uAnatomy;
  uniform float uDpr;
  uniform float uSizeScale;
  uniform float uHeightNorm;

  attribute float aDw;
  attribute float aOff;
  attribute float aHalfW;
  attribute float aKind;
  attribute float aLimb;
  attribute float aSize;
  attribute float aSeed;

  varying float vColorT;
  varying float vKind;
  varying float vAlpha;
  varying float vRim;

  const float PI = 3.14159265359;

  void rotX(inout vec3 p, vec3 pivot, float a) {
    vec2 d = p.yz - pivot.yz;
    float c = cos(a);
    float s = sin(a);
    p.y = pivot.y + c * d.x - s * d.y;
    p.z = pivot.z + s * d.x + c * d.y;
  }

  void rotZ(inout vec3 p, vec3 pivot, float a) {
    vec2 d = p.xy - pivot.xy;
    float c = cos(a);
    float s = sin(a);
    p.x = pivot.x + c * d.x - s * d.y;
    p.y = pivot.y + s * d.x + c * d.y;
  }

  void main() {
    vec3 p = position;
    float kind = aKind;
    vec3 pos = p;
    float colorT = 0.5;
    float rim = 0.0;
    float alpha = 0.0;
    float sizeMul = 1.0;

    if (uPassage > 0.5) {
      /* Our 3D space is the hyperplane w = uH. Keep the slab of the body that
         lies inside our space; everything else remains as a faint ghost. */
      float wCenter = aDw + uTilt * p.y;
      float d = uH - wCenter;
      float e = clamp(abs(d) / max(aHalfW, 1e-4), 0.0, 1.0);
      float inside = 1.0 - step(1.0, e);
      rim = smoothstep(0.35, 1.0, e) * inside;

      if (kind < 0.5) {
        /* skin */
        alpha = mix(0.026, 0.165 + 0.30 * rim, inside);
        sizeMul = mix(0.68, 0.94 + 0.32 * rim, inside);
      } else if (kind < 1.5) {
        /* interior */
        alpha = mix(0.010, 0.04 + 0.13 * rim * rim, inside);
        sizeMul = mix(0.66, 0.86 + 0.18 * rim, inside);
      } else if (kind < 2.5) {
        /* bone */
        alpha = mix(0.014, 0.26 + 0.31 * rim, inside) * uAnatomy;
        sizeMul = mix(0.68, 0.98 + 0.22 * rim, inside);
      } else if (kind < 3.5) {
        /* hearts */
        alpha = mix(0.020, 0.44 + 0.29 * rim, inside) * uAnatomy;
        sizeMul = mix(0.72, 1.16 + 0.22 * rim, inside);
      } else {
        /* brains and lungs */
        alpha = mix(0.016, 0.30 + 0.23 * rim, inside) * uAnatomy;
        sizeMul = mix(0.70, 0.98 + 0.20 * rim, inside);
      }
      colorT = clamp(0.5 + p.y * 0.42, 0.0, 1.0);
      pos = p;
    } else {
      /* Optional mid-stride walk, applied in ordinary 3D before the 4D rotation. */
      if (uWalk > 0.001) {
        float limb = aLimb;
        float phase = uTime * ${WALK_FREQ.toFixed(1)};
        float swing = sin(phase);
        float legAmp = 0.40 * uWalk;
        float armAmp = 0.28 * uWalk;
        float bendL = uWalk * (0.10 + 0.48 * pow(max(0.0, cos(phase)), 1.4));
        float bendR = uWalk * (0.10 + 0.48 * pow(max(0.0, -cos(phase)), 1.4));

        /* Shins first, then the thighs carry them around the hip. */
        if (limb > 2.5 && limb < 3.5) rotX(p, vec3(-0.155, -0.55, 0.02), bendL);
        if (limb > 3.5 && limb < 4.5) rotX(p, vec3(0.155, -0.55, 0.02), bendR);
        float aL = -swing * legAmp;
        float aR = swing * legAmp;
        if ((limb > 0.5 && limb < 1.5) || (limb > 2.5 && limb < 3.5)) rotX(p, vec3(-0.13, -0.09, 0.0), aL);
        if ((limb > 1.5 && limb < 2.5) || (limb > 3.5 && limb < 4.5)) rotX(p, vec3(0.13, -0.09, 0.0), aR);

        /* The hanging arms counter-swing. */
        if (limb > 4.5 && limb < 5.5) rotX(p, vec3(-0.36, 0.77, 0.0), swing * armAmp);
        if (limb > 5.5 && limb < 6.5) rotX(p, vec3(0.36, 0.77, 0.0), -swing * armAmp);

        /* The raised W-arms breathe open and closed. */
        float lift = 0.08 * uWalk * sin(phase * 0.5 + 0.8);
        if (limb > 6.5 && limb < 7.5) rotZ(p, vec3(-0.30, 0.60, 0.012), -lift);
        if (limb > 7.5 && limb < 8.5) rotZ(p, vec3(0.30, 0.60, 0.012), lift);

        p.y += 0.016 * uWalk * sin(phase * 2.0 - 0.5);
      }

      /* Lift into four dimensions, rotate there, then project to our 3D shadow. */
      float w = aOff + uTilt * p.y;
      vec4 q = uRot * vec4(p, w);
      float s = uDepth / max(uDepth - q.w, 0.18);
      pos = q.xyz * s;
      colorT = clamp(0.5 + q.w * 0.52, 0.0, 1.0);
      rim = 0.0;

      if (kind < 0.5) {
        alpha = 0.16;
        sizeMul = 0.86;
      } else if (kind < 1.5) {
        alpha = 0.032;
        sizeMul = 0.78;
      } else if (kind < 2.5) {
        alpha = 0.30 * uAnatomy;
        sizeMul = 0.94;
      } else if (kind < 3.5) {
        alpha = 0.50 * uAnatomy;
        sizeMul = 1.16;
      } else if (kind < 4.5) {
        alpha = 0.38 * uAnatomy;
        sizeMul = 1.02;
      } else {
        alpha = 0.18 * uAnatomy;
        sizeMul = 0.9;
      }
      sizeMul *= mix(1.0, clamp(s, 0.72, 1.45), 0.5);
      sizeMul *= 0.93 + 0.12 * sin(uTime * 1.6 + aSeed * 45.0);
    }

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(-mv.z, 0.5);
    /* Normalise by viewport height so point overlap (and brightness) stays
       constant on short landscape phones as well as tall desktop screens. */
    float px = aSize * uSizeScale * uHeightNorm * uDpr * (7.2 / dist) * sizeMul;
    gl_PointSize = clamp(px, 1.0, 24.0 * uDpr);

    vColorT = colorT;
    vKind = kind;
    vAlpha = alpha;
    vRim = rim;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uLow;
  uniform vec3 uMid;
  uniform vec3 uHigh;

  varying float vColorT;
  varying float vKind;
  varying float vAlpha;
  varying float vRim;

  vec3 palette(float t) {
    t = clamp(t, 0.0, 1.0);
    if (t < 0.5) return mix(uLow, uMid, smoothstep(0.0, 0.5, t));
    return mix(uMid, uHigh, smoothstep(0.5, 1.0, t));
  }

  void main() {
    vec2 pc = gl_PointCoord - vec2(0.5);
    float d = length(pc);
    if (d > 0.5) discard;
    float halo = smoothstep(0.5, 0.0, d);
    float core = pow(halo, 4.5);

    vec3 col;
    float a = vAlpha;

    if (vKind < 0.5) {
      /* Skin: W gradient, ivory-hot where the hyperplane cuts it. */
      col = palette(vColorT);
      col = mix(col, vec3(1.0, 0.98, 0.94), 0.22 * vRim + 0.30 * core);
      a *= 0.40 + 0.82 * halo;
    } else if (vKind < 1.5) {
      /* Interior glow. */
      col = palette(vColorT) * 0.82;
      a *= 0.30 + 0.75 * halo;
    } else if (vKind < 2.5) {
      /* Bone: warm ivory. */
      col = mix(vec3(1.0, 0.93, 0.82), vec3(1.0, 0.80, 0.58), vColorT * 0.35);
      a *= 0.55 + 0.70 * core;
    } else if (vKind < 3.5) {
      /* Hearts: hot centres tinted by their side of W. */
      col = mix(palette(vColorT), vec3(1.0, 0.92, 0.82), 0.30 + 0.45 * core);
      a *= 0.62 + 0.70 * core;
    } else if (vKind < 4.5) {
      /* Brains: cyan-white. */
      col = mix(palette(vColorT), vec3(0.72, 0.93, 1.0), 0.5);
      a *= 0.52 + 0.72 * core;
    } else {
      /* Lungs. */
      col = mix(palette(vColorT), vec3(0.62, 0.86, 1.0), 0.22);
      a *= 0.34 + 0.62 * halo;
    }

    col *= 1.0 + 0.55 * core;
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }
`;

const _camVec = new THREE.Vector3();

export class DwellerScene {
  constructor() {
    this.kind = 'dweller';
    this.defaultSpeeds = { ...zeroSpeeds(), xw: 0.24, yw: -0.14 };
    this.speeds = { ...this.defaultSpeeds };
    this.defaultAngles = { ...zeroSpeeds(), xw: 0.28, yw: 0.22, zw: 0.0, xy: 0.06, xz: 0.0, yz: 0.12 };
    this.angles = { ...this.defaultAngles };
    this.lens = 3.2;
    this.defaultLens = 3.2;

    this.mode = 'shadow';
    this.defaultH = -2;
    this.h = this.defaultH;
    this.playing = true;
    this.driftSpeed = 0.28;
    this.defaultDriftSpeed = 0.28;
    this.anatomyVisible = true;
    this.walking = true;
    this.dpr = 1;
    this.pointCount = 0;
    this._elapsed = 0;

    this.group = new THREE.Group();
    this.group.name = 'dweller';

    const data = buildDwellerGeometry();
    this.pointCount = data.count;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('aDw', new THREE.BufferAttribute(data.aDw, 1));
    geometry.setAttribute('aOff', new THREE.BufferAttribute(data.aOff, 1));
    geometry.setAttribute('aHalfW', new THREE.BufferAttribute(data.aHalfW, 1));
    geometry.setAttribute('aKind', new THREE.BufferAttribute(data.aKind, 1));
    geometry.setAttribute('aLimb', new THREE.BufferAttribute(data.aLimb, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(data.aSize, 1));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(data.aSeed, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 3);

    this.rotationMatrix = new THREE.Matrix4();
    this.rowMatrix = composeRotation4(this.angles);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uRot: { value: this.rotationMatrix },
        uTilt: { value: DWELLER_TILT_SHADOW },
        uPassage: { value: 0 },
        uDepth: { value: this.lens },
        uH: { value: this.h },
        uTime: { value: 0 },
        uWalk: { value: 1 },
        uAnatomy: { value: 1 },
        uDpr: { value: 1 },
        uSizeScale: { value: 2.1 },
        uHeightNorm: { value: 1 },
        uLow: { value: new THREE.Color(COLOR_LOW) },
        uMid: { value: new THREE.Color(COLOR_MID) },
        uHigh: { value: new THREE.Color(COLOR_HIGH) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geometry, this.material);
    this.points.name = 'dweller-points';
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.group.add(this.points);
    this._sync(0);
  }

  /* ---- rotation (shared vocabulary with the other instruments) ---- */

  setSpeed(planeId, value) {
    this.speeds[planeId] = value;
  }

  setSpeeds(partial) {
    this.speeds = { ...zeroSpeeds(), ...partial };
  }

  applyPreset(presetId) {
    const list = ROTATION_PRESETS[this.kind] || [];
    const preset = list.find((p) => p.id === presetId);
    if (!preset) return false;
    this.setSpeeds(preset.speeds);
    return true;
  }

  activePreset() {
    const list = ROTATION_PRESETS[this.kind] || [];
    for (const preset of list) {
      const target = { ...zeroSpeeds(), ...preset.speeds };
      const same = Object.keys(target).every((id) => Math.abs(target[id] - (this.speeds[id] || 0)) < 1e-4);
      if (same) return preset.id;
    }
    return null;
  }

  setLens(value) {
    this.lens = THREE.MathUtils.clamp(value, LENS_MIN, LENS_MAX);
    this._sync();
  }

  resetOrientation() {
    this.angles = { ...this.defaultAngles };
    this._sync();
  }

  isStill() {
    return Object.values(this.speeds).every((v) => Math.abs(v) < 1e-4);
  }

  /* ---- species controls ---- */

  setMode(mode) {
    const next = mode === 'passage' ? 'passage' : 'shadow';
    this.mode = next;
    this._sync();
    return this.mode;
  }

  setH(value) {
    this.h = THREE.MathUtils.clamp(Number(value) || 0, -2, 2);
    this._sync();
    return this.h;
  }

  setDepth(value, options = {}) {
    this.setH(value);
    if (options.pause !== false) this.setPlaying(false);
    return this.h;
  }

  setPlaying(playing) {
    this.playing = Boolean(playing);
  }

  togglePlaying() {
    this.playing = !this.playing;
    return this.playing;
  }

  setDriftSpeed(value) {
    this.driftSpeed = THREE.MathUtils.clamp(Number(value) || 0, 0.06, 0.5);
  }

  setAnatomyVisible(visible) {
    this.anatomyVisible = Boolean(visible);
    this._sync();
  }

  setWalking(walking) {
    this.walking = Boolean(walking);
  }

  resetPassage() {
    this.h = this.defaultH;
    this.driftSpeed = this.defaultDriftSpeed;
    this.playing = true;
    this._sync();
  }

  setDpr(dpr) {
    this.dpr = dpr;
    this.material.uniforms.uDpr.value = dpr;
  }

  /* Keep the specimen's screen-space grain the same at any viewport height. */
  setHeightNorm(cssHeight) {
    if (!Number.isFinite(cssHeight) || cssHeight <= 0) return;
    this.material.uniforms.uHeightNorm.value = Math.min(1.45, Math.max(0.3, cssHeight / 900));
  }

  /* ---- per-frame sync ---- */

  _sync(elapsed = this._elapsed) {
    this._elapsed = elapsed;
    const m = composeRotation4(this.angles);
    this.rowMatrix = m;
    this.rotationMatrix.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], m[12], m[13], m[14], m[15]);
    const u = this.material.uniforms;
    const passage = this.mode === 'passage';
    u.uTilt.value = passage ? DWELLER_TILT_PASSAGE : DWELLER_TILT_SHADOW;
    u.uPassage.value = passage ? 1 : 0;
    u.uDepth.value = this.lens;
    u.uH.value = this.h;
    u.uTime.value = elapsed;
    u.uWalk.value = !passage && this.walking ? 1 : 0;
    u.uAnatomy.value = this.anatomyVisible ? 1 : 0;
  }

  update(dt, elapsed) {
    if (dt > 0) {
      for (const plane of PLANES) {
        const speed = this.speeds[plane.id] || 0;
        if (speed !== 0) this.angles[plane.id] += speed * dt;
      }
      if (this.mode === 'passage' && this.playing) {
        this.h += this.driftSpeed * dt;
        if (this.h > 2) this.h = -2 + (this.h - 2);
        if (this.h > 2) this.h = -2;
      }
    }
    this._sync(elapsed);
  }

  redraw(elapsed = 0) {
    this._sync(elapsed);
  }

  /** Screen-space anchors for the anatomical callouts (Shadow mode only). */
  getLabels(camera, width, height) {
    if (this.mode !== 'shadow' || !this.anatomyVisible) return [];
    const out = [];
    const m = this.rowMatrix;
    const rotated = [0, 0, 0, 0];
    for (const callout of DWELLER_CALLOUTS) {
      const y = callout.p[1];
      const v = [callout.p[0], y, callout.p[2], callout.dw + DWELLER_TILT_SHADOW * y];
      apply4(m, v, rotated);
      const k = this.lens / Math.max(this.lens - rotated[3], 0.18);
      const wx = rotated[0] * k;
      const wy = rotated[1] * k;
      const wz = rotated[2] * k;
      _camVec.set(wx, wy, wz).applyMatrix4(this.points.matrixWorld).project(camera);
      const x = (_camVec.x * 0.5 + 0.5) * width;
      const yPx = (-_camVec.y * 0.5 + 0.5) * height;
      const visible = _camVec.z > -1 && _camVec.z < 1 && Math.abs(_camVec.x) < 0.94 && Math.abs(_camVec.y) < 0.94;
      out.push({
        id: callout.id,
        title: callout.title,
        note: callout.note,
        color: callout.color,
        anchorX: x,
        anchorY: yPx,
        x: x + callout.dx,
        y: yPx + callout.dy,
        visible,
      });
    }
    return out;
  }

  getState() {
    return {
      mode: this.mode,
      h: this.h,
      playing: this.playing,
      driftSpeed: this.driftSpeed,
      region: dwellerRegion(this.h),
      speeds: { ...this.speeds },
      angles: { ...this.angles },
      lens: this.lens,
      anatomyVisible: this.anatomyVisible,
      walking: this.walking,
      pointCount: this.pointCount,
    };
  }
}