import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import {
  buildTesseract,
  diagonalSlicingBasis,
  slicePolytope,
  composeRotation4,
  zeroSpeeds,
  gradientColor,
  COLOR_LOW,
  COLOR_HIGH,
} from '../core/math4d.js';

const SHAPE_SCALE = 0.94;
const EDGE_LIMIT = 96;
const VERTEX_LIMIT = 48;
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _matrix = new THREE.Matrix4();
const _color = new THREE.Color();
const _white = new THREE.Color('#ffffff');
const _v3 = new THREE.Vector3();

const CRYSTAL_VERTEX = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CRYSTAL_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);

    float rise = smoothstep(-0.85, 0.85, N.y);
    float side = 0.5 + 0.5 * N.x;
    vec3 base = mix(uColorA, uColorB, clamp(rise * 0.74 + side * 0.26, 0.0, 1.0));
    base = mix(base, vec3(0.95, 0.93, 0.89), 0.16);

    float key = clamp(dot(N, normalize(vec3(0.35, 0.78, 0.55))), 0.0, 1.0);
    float rim = pow(1.0 - ndv, 2.2);
    float facet = 0.24 + key * 0.7;
    float sheen = 0.5 + 0.5 * sin(vLocalPos.y * 7.0 - uTime * 0.9 + vLocalPos.x * 4.0);
    vec3 col = base * facet + base * sheen * 0.12;
    col += vec3(1.0, 0.96, 0.9) * rim * 0.48;
    col += base * rise * 0.12;

    float alpha = 0.80 + rim * 0.18;
    gl_FragColor = vec4(col, alpha);
  }
`;

function buildRig() {
  const rig = new THREE.Group();
  rig.name = 'slice-rig';

  // Coordinate axes of our space: x coral, y mint, z periwinkle.
  const axes = [
    { dir: [1, 0, 0], color: '#ff9b83' },
    { dir: [0, 1, 0], color: '#84efd0' },
    { dir: [0, 0, 1], color: '#9fb6ff' },
  ];
  for (const axis of axes) {
    const [dx, dy, dz] = axis.dir;
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-dx * 2.72, -dy * 2.72, -dz * 2.72),
      new THREE.Vector3(dx * 2.72, dy * 2.72, dz * 2.72),
    ]);
    const mat = new THREE.LineBasicMaterial({
      color: axis.color,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    rig.add(new THREE.Line(geo, mat));
  }

  // Ticks along each axis, perpendicular to it.
  const tickPositions = [];
  for (let i = -5; i <= 5; i += 1) {
    if (i === 0) continue;
    const t = i * 0.5;
    const len = i % 2 === 0 ? 0.055 : 0.03;
    tickPositions.push(-len, t, 0, len, t, 0); // y-axis ticks, spread along x
    tickPositions.push(t, -len, 0, t, len, 0); // x-axis ticks, spread along y
    tickPositions.push(-len, 0, t, len, 0, t); // z-axis ticks, spread along x
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPositions, 3));
  const tickMat = new THREE.LineBasicMaterial({
    color: '#8798c4',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  rig.add(new THREE.LineSegments(tickGeo, tickMat));

  // Three great circles of our 3D space: XY, YZ, ZX.
  const radius = 2.5;
  const segments = 128;
  const planes = [
    (a) => [Math.cos(a) * radius, Math.sin(a) * radius, 0],
    (a) => [0, Math.cos(a) * radius, Math.sin(a) * radius],
    (a) => [Math.cos(a) * radius, 0, Math.sin(a) * radius],
  ];
  for (const plane of planes) {
    const pts = [];
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(...plane(a)));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: '#7f93c2',
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    rig.add(new THREE.LineLoop(geo, mat));
  }

  // A quiet floor of concentric rings gives the space a sense of "down".
  for (const [r, op] of [[1.2, 0.10], [1.8, 0.09], [2.45, 0.07]]) {
    const pts = [];
    for (let i = 0; i < 96; i += 1) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, -2.2, Math.sin(a) * r));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: '#7788b6',
      transparent: true,
      opacity: op,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    rig.add(new THREE.LineLoop(geo, mat));
  }
  return rig;
}

export class SliceScene {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'slice';

    this.polytope = buildTesseract();
    this.basis = diagonalSlicingBasis();
    this.rotation = composeRotation4(zeroSpeeds());

    this.h = 0.58;
    this.defaultH = 0.58;
    this.defaultSpeed = 0.17;
    this.speed = this.defaultSpeed;
    this.playing = true;
    this.direction = -1;

    this._lastH = null;
    this._dirty = true;
    this.vertexCount = 0;
    this.edgeCount = 0;

    this.shapeGroup = new THREE.Group();
    this.shapeGroup.scale.setScalar(SHAPE_SCALE);
    this.group.add(this.shapeGroup);

    // The crystal solid.
    this.crystalMaterial = new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_VERTEX,
      fragmentShader: CRYSTAL_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: COLOR_LOW.clone() },
        uColorB: { value: COLOR_HIGH.clone() },
      },
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
    });
    this.solid = new THREE.Mesh(new THREE.BufferGeometry(), this.crystalMaterial);
    this.solid.frustumCulled = false;
    this.solid.renderOrder = 1;
    this.shapeGroup.add(this.solid);

    // Luminous edges.
    const edgeGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.97 });
    this.edges = new THREE.InstancedMesh(edgeGeo, edgeMat, EDGE_LIMIT);
    this.edges.frustumCulled = false;
    this.edges.renderOrder = 3;
    this.edges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < EDGE_LIMIT; i += 1) this.edges.setColorAt(i, _white);
    this.edges.count = 0;
    this.shapeGroup.add(this.edges);

    // Bright vertices.
    const vertexGeo = new THREE.IcosahedronGeometry(1, 2);
    const vertexMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.vertices = new THREE.InstancedMesh(vertexGeo, vertexMat, VERTEX_LIMIT);
    this.vertices.frustumCulled = false;
    this.vertices.renderOrder = 4;
    this.vertices.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < VERTEX_LIMIT; i += 1) this.vertices.setColorAt(i, _white);
    this.vertices.count = 0;
    this.shapeGroup.add(this.vertices);

    // A single glowing point for the moment of entry / exit.
    this.pointMarker = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.075, 2),
      new THREE.MeshBasicMaterial({ color: '#fff0d6', toneMapped: false }),
    );
    this.pointMarker.visible = false;
    this.pointMarker.renderOrder = 4;
    this.shapeGroup.add(this.pointMarker);

    // Soft inner haze that sits behind the crystal.
    this.haze = new THREE.Mesh(
      new THREE.SphereGeometry(2.55, 48, 32),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uStrength: { value: 0.17 } },
        vertexShader: /* glsl */ `
          varying vec3 vN;
          varying vec3 vW;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uStrength;
          varying vec3 vN;
          varying vec3 vW;
          void main() {
            vec3 V = normalize(cameraPosition - vW);
            float edge = pow(1.0 - abs(dot(normalize(vN), V)), 2.6);
            vec3 col = mix(vec3(0.22, 0.62, 0.95), vec3(1.0, 0.58, 0.25), smoothstep(-1.6, 1.8, vW.y));
            gl_FragColor = vec4(col * edge * uStrength, 1.0);
          }
        `,
      }),
    );
    this.haze.renderOrder = 0;
    this.shapeGroup.add(this.haze);

    this.rig = buildRig();
    this.group.add(this.rig);
  }

  setH(value) {
    const next = THREE.MathUtils.clamp(value, -2, 2);
    if (Math.abs(next - this.h) > 1e-6) {
      this.h = next;
      this._dirty = true;
    }
  }

  setPlaying(playing) {
    this.playing = playing;
  }

  togglePlaying() {
    this.playing = !this.playing;
    return this.playing;
  }

  setSpeed(value) {
    this.speed = THREE.MathUtils.clamp(value, 0.03, 0.6);
  }

  reset() {
    this.h = this.defaultH;
    this.speed = this.defaultSpeed;
    this.playing = true;
    this.direction = -1;
    this._dirty = true;
  }

  update(dt, elapsed) {
    if (this.playing && dt > 0) {
      this.h += this.direction * this.speed * dt;
      if (this.h >= 2) {
        this.h = 2;
        this.direction = -1;
      } else if (this.h <= -2) {
        this.h = -2;
        this.direction = 1;
      }
      this._dirty = true;
    }

    if (this._dirty || this.h !== this._lastH) {
      this._rebuildShape();
    }
    this.crystalMaterial.uniforms.uTime.value = elapsed;
    this.haze.rotation.y = elapsed * 0.02;
  }

  _rebuildShape() {
    this._lastH = this.h;
    this._dirty = false;

    const raw = slicePolytope(this.polytope, this.rotation, this.basis, this.h, true);
    const points = raw.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    this.vertexCount = points.length;

    if (this.solid.geometry) this.solid.geometry.dispose();
    this.solid.geometry = new THREE.BufferGeometry();

    if (points.length >= 4) {
      let geometry;
      try {
        geometry = new ConvexGeometry(points);
      } catch (error) {
        geometry = null;
      }

      if (geometry && geometry.attributes.position && geometry.attributes.position.count >= 12) {
        geometry.computeVertexNormals();
        if (!geometry.attributes.normal) geometry.computeVertexNormals();
        this.solid.geometry = geometry;
        this.solid.visible = true;

        const edgeGeometry = new THREE.EdgesGeometry(geometry, 1.5);
        const arr = edgeGeometry.attributes.position.array;
        const totalEdges = Math.floor(arr.length / 6);
        const count = Math.min(totalEdges, EDGE_LIMIT);
        this.edgeCount = count;
        for (let i = 0; i < count; i += 1) {
          _v3.set(arr[i * 6], arr[i * 6 + 1], arr[i * 6 + 2]);
          const bx = arr[i * 6 + 3];
          const by = arr[i * 6 + 4];
          const bz = arr[i * 6 + 5];
          _dir.set(bx - _v3.x, by - _v3.y, bz - _v3.z);
          const len = _dir.length();
          if (len < 1e-5) {
            _matrix.makeScale(0, 0, 0);
          } else {
            _dir.divideScalar(len);
            _mid.set((_v3.x + bx) * 0.5, (_v3.y + by) * 0.5, (_v3.z + bz) * 0.5);
            _quat.setFromUnitVectors(_up, _dir);
            _scale.set(0.021, len, 0.021);
            _matrix.compose(_mid, _quat, _scale);
          }
          this.edges.setMatrixAt(i, _matrix);
          const t = THREE.MathUtils.clamp(((_v3.y + by) * 0.5) / 3.2 + 0.5, 0, 1);
          gradientColor(t, _color).lerp(_white, 0.2);
          this.edges.setColorAt(i, _color);
        }
        edgeGeometry.dispose();
        this.edges.count = count;
        this.edges.instanceMatrix.needsUpdate = true;
        if (this.edges.instanceColor) this.edges.instanceColor.needsUpdate = true;

        const vCount = Math.min(points.length, VERTEX_LIMIT);
        for (let i = 0; i < vCount; i += 1) {
          const p = points[i];
          const len = Math.hypot(p.x, p.y, p.z) || 1;
          const nx = p.x / len;
          const ny = p.y / len;
          _v3.copy(p);
          _scale.setScalar(0.052);
          _matrix.compose(_v3, _quat.identity(), _scale);
          this.vertices.setMatrixAt(i, _matrix);
          const t = THREE.MathUtils.clamp(p.y / 3.2 + 0.5 + nx * 0.04 + ny * 0.02, 0, 1);
          gradientColor(t, _color).lerp(_white, 0.36);
          this.vertices.setColorAt(i, _color);
        }
        this.vertices.count = vCount;
        this.vertices.instanceMatrix.needsUpdate = true;
        if (this.vertices.instanceColor) this.vertices.instanceColor.needsUpdate = true;

        this.pointMarker.visible = false;
      } else {
        if (geometry) geometry.dispose();
        this._showDegenerate(points);
      }
    } else {
      this._showDegenerate(points);
    }
  }

  _showDegenerate(points) {
    this.solid.visible = false;
    this.edges.count = 0;
    this.vertices.count = 0;
    this.edgeCount = 0;
    if (points.length > 0) {
      this.pointMarker.visible = true;
      this.pointMarker.position.copy(points[0]);
      const pulse = 1 + 0.12 * Math.sin(performance.now() * 0.004);
      this.pointMarker.scale.setScalar(pulse);
    } else {
      this.pointMarker.visible = false;
    }
  }

  getShapeInfo() {
    const h = Math.abs(this.h);
    if (h >= 1.997) {
      return {
        name: 'A single point',
        detail: 'One corner of the tesseract is crossing the boundary of our space.',
      };
    }
    if (h > 1.003) {
      return {
        name: 'Tetrahedron',
        detail: '4 vertices · 6 edges · 4 triangular faces',
      };
    }
    if (h >= 0.997) {
      return {
        name: 'Tetrahedron',
        detail: 'Regular · 4 vertices · 6 edges · 4 triangular faces',
      };
    }
    if (h <= 0.004) {
      return {
        name: 'Octahedron',
        detail: 'Regular · 6 vertices · 12 edges · 8 triangular faces',
      };
    }
    return {
      name: 'Truncated tetrahedron',
      detail: '12 vertices · 18 edges · 4 triangles + 4 hexagons',
    };
  }

  getState() {
    return {
      h: this.h,
      playing: this.playing,
      speed: this.speed,
      direction: this.direction,
      shape: this.getShapeInfo(),
      vertexCount: this.vertexCount,
      edgeCount: this.edgeCount,
    };
  }
}
