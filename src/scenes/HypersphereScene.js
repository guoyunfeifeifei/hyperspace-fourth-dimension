import * as THREE from 'three';
import { gradientColor } from '../core/math4d.js';

const THETA_START = 0.42;
const THETA_END = 2.72;
const PROJECTION_SCALE = 0.86;
const RING_SAMPLES = 144;
const FIBERS_PER_TORUS = 12;
const PARTICLES_PER_FIBER = 4;
const TWO_PI = Math.PI * 2;

const _color = new THREE.Color();

function hash2(a, b) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const RING_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aFlow;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vFlow;
  varying float vRad;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vFlow = aFlow;
    vRad = length(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  uniform float uPhase;
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vFlow;
  varying float vRad;

  void main() {
    float fade = 1.0 - smoothstep(2.85, 4.05, vRad);
    float inner = mix(0.52, 1.0, smoothstep(0.1, 1.15, vRad));
    float wave = 0.74 + 0.26 * sin(6.2831853 * (vFlow - uPhase) + 1.3);
    float shimmer = 0.93 + 0.07 * sin(uTime * 0.8 + vFlow * 19.0);
    vec3 col = vColor * (0.42 + 0.62 * wave) * shimmer * mix(0.72, 1.0, smoothstep(0.08, 1.1, vRad));
    float alpha = vAlpha * uOpacity * fade * wave * inner;
    gl_FragColor = vec4(col, alpha);
  }
`;

const STREAM_VERTEX = /* glsl */ `
  uniform float uPhase;
  uniform float uSize;
  uniform float uDpr;
  uniform float uScale;
  attribute vec4 aParams; // cos(theta/2), sin(theta/2), phi, offset (turns)
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  varying float vFade;

  void main() {
    float psi = 6.28318530718 * (uPhase + aParams.w);
    float c = aParams.x;
    float s = aParams.y;
    float phi = aParams.z;
    float x1 = c * cos(psi);
    float x2 = c * sin(psi);
    float x3 = s * cos(psi + phi);
    float x4 = s * sin(psi + phi);
    float denom = max(1.0 - x4, 0.075);
    vec3 pos = vec3(x1, x2, x3) / denom * uScale;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float r = length(pos);
    vFade = (1.0 - smoothstep(2.65, 3.85, r)) * smoothstep(0.03, 0.095, denom);
    vColor = aColor;
    gl_PointSize = uSize * aSize * uDpr * (7.2 / max(-mv.z, 3.2));
  }
`;

const STREAM_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vFade;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p);
    if (d > 0.5) discard;
    float halo = smoothstep(0.5, 0.0, d);
    float core = pow(halo, 5.0);
    vec3 col = mix(vColor, vec3(1.0), 0.35 + 0.55 * core);
    float alpha = vFade * (0.28 + 0.9 * halo);
    gl_FragColor = vec4(col * (0.75 + 0.85 * core), alpha);
  }
`;

export class HypersphereScene {
  constructor(options = {}) {
    this.kind = 'sphere';
    this.group = new THREE.Group();
    this.group.name = 'hypersphere';

    this.tori = options.tori ?? 9;
    this.defaultTori = this.tori;
    this.fibersPerTorus = FIBERS_PER_TORUS;
    this.particlesPerFiber = PARTICLES_PER_FIBER;

    this.flowSpeed = 0.38;
    this.defaultFlowSpeed = 0.38;
    this.playing = true;
    this.phase = 0.13;
    this.showRings = true;
    this.showPoints = true;
    this.spin = 0;
    this.ringCount = this.tori * this.fibersPerTorus;

    this.ringMaterial = new THREE.ShaderMaterial({
      vertexShader: RING_VERTEX,
      fragmentShader: RING_FRAGMENT,
      uniforms: {
        uOpacity: { value: 0.86 },
        uPhase: { value: 0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    this.streamMaterial = new THREE.ShaderMaterial({
      vertexShader: STREAM_VERTEX,
      fragmentShader: STREAM_FRAGMENT,
      uniforms: {
        uPhase: { value: 0 },
        uSize: { value: 10.5 },
        uDpr: { value: 1 },
        uScale: { value: PROJECTION_SCALE },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    this.content = new THREE.Group();
    this.content.name = 'hopf-fibration';
    this.group.add(this.content);

    this._build();
  }

  _build() {
    this._disposeContent();

    const { tori, fibersPerTorus } = this;
    const ringPositions = [];
    const ringColors = [];
    const ringAlphas = [];
    const ringFlows = [];

    const pointParams = [];
    const pointColors = [];
    const pointSizes = [];

    for (let j = 0; j < tori; j += 1) {
      const torusT = tori === 1 ? 0.5 : j / (tori - 1);
      const theta = THETA_START + (THETA_END - THETA_START) * torusT;
      const c = Math.cos(theta / 2);
      const s = Math.sin(theta / 2);
      gradientColor(Math.pow(torusT, 0.92), _color);
      const ringR = _color.r;
      const ringG = _color.g;
      const ringB = _color.b;

      for (let k = 0; k < fibersPerTorus; k += 1) {
        const phi = TWO_PI * (k / fibersPerTorus + j * 0.3819660113);
        const ringHash = hash2(j + 1, k + 1);
        const ringAlpha = 0.36 + 0.3 * ringHash + 0.07 * torusT;
        const flowOffset = ringHash;

        // Sample the projected Hopf circle.
        const samples = [];
        for (let sIdx = 0; sIdx <= RING_SAMPLES; sIdx += 1) {
          const psi = (sIdx / RING_SAMPLES) * TWO_PI;
          const x1 = c * Math.cos(psi);
          const x2 = c * Math.sin(psi);
          const x3 = s * Math.cos(psi + phi);
          const x4 = s * Math.sin(psi + phi);
          const denom = Math.max(1 - x4, 0.075);
          samples.push([x1 / denom * PROJECTION_SCALE, x2 / denom * PROJECTION_SCALE, x3 / denom * PROJECTION_SCALE]);
        }

        const cMix = 0.045;
        const cr = ringR + (1 - ringR) * cMix;
        const cg = ringG + (1 - ringG) * cMix;
        const cb = ringB + (1 - ringB) * cMix;

        for (let sIdx = 0; sIdx < RING_SAMPLES; sIdx += 1) {
          const a = samples[sIdx];
          const b = samples[sIdx + 1];
          ringPositions.push(a[0], a[1], a[2], b[0], b[1], b[2]);
          ringColors.push(cr, cg, cb, cr, cg, cb);
          ringAlphas.push(ringAlpha, ringAlpha);
          const f0 = sIdx / RING_SAMPLES + flowOffset;
          const f1 = (sIdx + 1) / RING_SAMPLES + flowOffset;
          ringFlows.push(f0, f1);
        }

        for (let p = 0; p < this.particlesPerFiber; p += 1) {
          const offset = p / this.particlesPerFiber + (hash2(j * 7 + 3, k * 5 + p + 1) - 0.5) * 0.045;
          pointParams.push(c, s, phi, offset);
          const bright = 0.86;
          pointColors.push(
            ringR + (0.2 + (1 - ringR) * 0.8) * (1 - bright) * 0.5,
            ringG + (0.2 + (1 - ringG) * 0.8) * (1 - bright) * 0.5,
            ringB + (0.2 + (1 - ringB) * 0.8) * (1 - bright) * 0.5,
          );
          // Simpler and color-faithful: lighten the ring colour toward warm white.
          pointColors[pointColors.length - 3] = THREE.MathUtils.lerp(ringR, 1, 0.22);
          pointColors[pointColors.length - 2] = THREE.MathUtils.lerp(ringG, 0.96, 0.22);
          pointColors[pointColors.length - 1] = THREE.MathUtils.lerp(ringB, 0.9, 0.22);
          pointSizes.push(0.72 + 0.68 * hash2(j * 11 + p, k * 13 + 2));
        }
      }
    }

    const ringGeometry = new THREE.BufferGeometry();
    ringGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ringPositions, 3));
    ringGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(ringColors, 3));
    ringGeometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(ringAlphas, 1));
    ringGeometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(ringFlows, 1));
    this.rings = new THREE.LineSegments(ringGeometry, this.ringMaterial);
    this.rings.frustumCulled = false;
    this.rings.renderOrder = 1;
    this.rings.visible = this.showRings;
    this.content.add(this.rings);

    const streamGeometry = new THREE.BufferGeometry();
    // Every particle needs a position attribute for three.js, even though the vertex shader computes it.
    const dummyPositions = new Float32Array((pointParams.length / 4) * 3);
    streamGeometry.setAttribute('position', new THREE.BufferAttribute(dummyPositions, 3));
    streamGeometry.setAttribute('aParams', new THREE.Float32BufferAttribute(pointParams, 4));
    streamGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(pointColors, 3));
    streamGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(pointSizes, 1));
    this.streams = new THREE.Points(streamGeometry, this.streamMaterial);
    this.streams.frustumCulled = false;
    this.streams.renderOrder = 2;
    this.streams.visible = this.showPoints;
    this.content.add(this.streams);

    this.ringCount = tori * fibersPerTorus;
    this.pointCount = pointParams.length / 4;
  }

  _disposeContent() {
    if (this.rings) {
      this.content.remove(this.rings);
      this.rings.geometry.dispose();
      this.rings = null;
    }
    if (this.streams) {
      this.content.remove(this.streams);
      this.streams.geometry.dispose();
      this.streams = null;
    }
  }

  setDensity(tori) {
    const next = THREE.MathUtils.clamp(Math.round(tori), 5, 12);
    if (next === this.tori) return;
    this.tori = next;
    this._build();
  }

  setFlowSpeed(value) {
    this.flowSpeed = THREE.MathUtils.clamp(value, 0, 1.5);
  }

  setPlaying(playing) {
    this.playing = playing;
  }

  togglePlaying() {
    this.playing = !this.playing;
    return this.playing;
  }

  setShowRings(visible) {
    this.showRings = visible;
    if (this.rings) this.rings.visible = visible;
  }

  setShowPoints(visible) {
    this.showPoints = visible;
    if (this.streams) this.streams.visible = visible;
  }

  setDpr(dpr) {
    this.streamMaterial.uniforms.uDpr.value = dpr;
  }

  reset() {
    this.flowSpeed = this.defaultFlowSpeed;
    this.playing = true;
    this.phase = 0.13;
    this.showRings = true;
    this.showPoints = true;
    if (this.tori !== this.defaultTori) {
      this.tori = this.defaultTori;
      this._build();
    }
    if (this.rings) this.rings.visible = true;
    if (this.streams) this.streams.visible = true;
  }

  update(dt, elapsed) {
    if (this.playing && dt > 0) {
      this.phase = (this.phase + dt * this.flowSpeed * 0.075) % 1;
    }
    if (dt > 0) this.spin += dt * 0.022;
    this.group.rotation.y = this.spin;
    this.ringMaterial.uniforms.uPhase.value = this.phase;
    this.ringMaterial.uniforms.uTime.value = elapsed;
    this.streamMaterial.uniforms.uPhase.value = this.phase;
  }

  getState() {
    return {
      tori: this.tori,
      fibersPerTorus: this.fibersPerTorus,
      ringCount: this.ringCount,
      pointCount: this.pointCount,
      flowSpeed: this.flowSpeed,
      playing: this.playing,
      showRings: this.showRings,
      showPoints: this.showPoints,
      phase: this.phase,
    };
  }
}
