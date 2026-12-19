import * as THREE from 'three';
import { PLANES, composeRotation4, apply4, project4, wColor, zeroSpeeds } from '../core/math4d.js';

const EDGE_SEGMENTS = 3;

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _matrix = new THREE.Matrix4();
const _color = new THREE.Color();
const _white = new THREE.Color('#ffffff');

const CELL_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  varying vec3 vColor;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vColor = aColor;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CELL_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  uniform float uTime;
  varying vec3 vColor;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);
    float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.0);
    float lit = 0.36 + 0.64 * clamp(abs(dot(N, normalize(vec3(0.35, 0.8, 0.55)))), 0.0, 1.0);
    float shimmer = 0.93 + 0.07 * sin(uTime * 0.8 + vWorldPos.y * 4.5 + vWorldPos.x * 2.5);
    vec3 col = vColor * (0.28 + lit * 0.42 + rim * 0.55) * shimmer + vec3(1.0, 0.94, 0.86) * rim * 0.05;
    float alpha = (0.016 + rim * 0.135) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Projects a 4D polytope into 3D with a perspective lens:
 * glassy cells, chromatic edges and luminous vertices, all updated on the GPU each frame.
 */
export class PolytopeRenderer {
  constructor(polytope, options = {}) {
    this.polytope = polytope;
    this.edgeRadius = options.edgeRadius ?? 0.017;
    this.vertexRadius = options.vertexRadius ?? 0.055;
    this.cellOpacity = options.cellOpacity ?? 0.9;
    this.depth = options.depth ?? 3.2;
    this.angles = { ...zeroSpeeds(), ...(options.angles || {}) };

    this.group = new THREE.Group();
    this.group.name = options.name || 'polytope';

    this.rotated = polytope.vertices.map(() => [0, 0, 0, 0]);
    this.projected = polytope.vertices.map(() => [0, 0, 0, 1]);

    this.cellMaterial = new THREE.ShaderMaterial({
      vertexShader: CELL_VERTEX,
      fragmentShader: CELL_FRAGMENT,
      uniforms: {
        uOpacity: { value: this.cellOpacity },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this._buildCells();
    this._buildEdges();
    this._buildVertices();

    this.step(0, null, 0);
  }

  _buildCells() {
    this.cellGroup = new THREE.Group();
    this.cellGroup.name = 'cells';
    this.group.add(this.cellGroup);
    this.cellEntries = [];

    for (const cell of this.polytope.cells) {
      const corners = [];
      for (const face of cell.faces) {
        for (let k = 1; k < face.length - 1; k += 1) {
          corners.push(face[0], face[k], face[k + 1]);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners.length * 3), 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(corners.length * 3), 3));
      geometry.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(corners.length * 3), 3));
      const mesh = new THREE.Mesh(geometry, this.cellMaterial);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      this.cellGroup.add(mesh);
      this.cellEntries.push({ mesh, geometry, corners });
    }
  }

  _buildEdges() {
    const count = this.polytope.edges.length * EDGE_SEGMENTS;
    const geometry = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      transparent: true,
      opacity: 0.96,
      depthWrite: true,
    });
    this.edges = new THREE.InstancedMesh(geometry, material, count);
    this.edges.name = 'edges';
    this.edges.frustumCulled = false;
    this.edges.renderOrder = 2;
    this.edges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Seed the instance-color buffer so the material compiles with instancing colors.
    for (let i = 0; i < count; i += 1) this.edges.setColorAt(i, _white);
    this.group.add(this.edges);
  }

  _buildVertices() {
    const geometry = new THREE.IcosahedronGeometry(1, 2);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.vertices = new THREE.InstancedMesh(geometry, material, this.polytope.vertices.length);
    this.vertices.name = 'vertices';
    this.vertices.frustumCulled = false;
    this.vertices.renderOrder = 3;
    this.vertices.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.polytope.vertices.length; i += 1) this.vertices.setColorAt(i, _white);
    this.group.add(this.vertices);
  }

  setCellsVisible(visible) {
    this.cellGroup.visible = visible;
  }

  setDepth(depth) {
    this.depth = depth;
  }

  /**
   * Advance accumulated 4D angles by speed * dt, then refresh all buffers.
   * Passing speeds = null only redraws the current orientation.
   */
  step(dt, speeds, elapsed = 0) {
    if (speeds && dt > 0) {
      for (const plane of PLANES) {
        const speed = speeds[plane.id] || 0;
        if (speed !== 0) this.angles[plane.id] += speed * dt;
      }
    }

    const matrix = composeRotation4(this.angles);
    const { rotated, projected, polytope } = this;

    for (let i = 0; i < polytope.vertices.length; i += 1) {
      apply4(matrix, polytope.vertices[i], rotated[i]);
      project4(rotated[i], this.depth, projected[i]);
    }

    this._updateCells();
    this._updateEdges();
    this._updateVertices();
    this.cellMaterial.uniforms.uTime.value = elapsed;
  }

  _updateCells() {
    if (!this.cellGroup.visible) return;
    const { projected, rotated } = this;

    for (const entry of this.cellEntries) {
      const { corners, geometry } = entry;
      const pos = geometry.attributes.position.array;
      const col = geometry.attributes.aColor.array;
      for (let i = 0; i < corners.length; i += 1) {
        const vi = corners[i];
        const p = projected[vi];
        const o = i * 3;
        pos[o] = p[0];
        pos[o + 1] = p[1];
        pos[o + 2] = p[2];
        wColor(rotated[vi][3], _color);
        col[o] = _color.r;
        col[o + 1] = _color.g;
        col[o + 2] = _color.b;
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aColor.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  }

  _updateEdges() {
    const { projected, rotated, polytope, edges } = this;
    const radius = this.edgeRadius;
    let instance = 0;

    for (const [ia, ib] of polytope.edges) {
      const pa = projected[ia];
      const pb = projected[ib];
      const wa = rotated[ia][3];
      const wb = rotated[ib][3];

      for (let s = 0; s < EDGE_SEGMENTS; s += 1) {
        const t0 = s / EDGE_SEGMENTS;
        const t1 = (s + 1) / EDGE_SEGMENTS;
        _a.set(
          pa[0] + (pb[0] - pa[0]) * t0,
          pa[1] + (pb[1] - pa[1]) * t0,
          pa[2] + (pb[2] - pa[2]) * t0,
        );
        _b.set(
          pa[0] + (pb[0] - pa[0]) * t1,
          pa[1] + (pb[1] - pa[1]) * t1,
          pa[2] + (pb[2] - pa[2]) * t1,
        );
        _dir.subVectors(_b, _a);
        const len = _dir.length();
        if (len < 1e-5) {
          _matrix.makeScale(0, 0, 0);
        } else {
          _dir.divideScalar(len);
          _mid.addVectors(_a, _b).multiplyScalar(0.5);
          _quat.setFromUnitVectors(_up, _dir);
          const magnification = (pa[3] * (1 - (t0 + t1) * 0.5)) + (pb[3] * ((t0 + t1) * 0.5));
          const r = radius * (0.80 + 0.22 * Math.min(magnification, 2.6));
          _scale.set(r, len, r);
          _matrix.compose(_mid, _quat, _scale);
        }
        edges.setMatrixAt(instance, _matrix);
        const tw = wa + (wb - wa) * ((t0 + t1) * 0.5);
        wColor(tw, _color);
        _color.lerp(_white, 0.12);
        edges.setColorAt(instance, _color);
        instance += 1;
      }
    }

    edges.instanceMatrix.needsUpdate = true;
    if (edges.instanceColor) edges.instanceColor.needsUpdate = true;
  }

  _updateVertices() {
    const { projected, rotated, vertices } = this;
    for (let i = 0; i < projected.length; i += 1) {
      const p = projected[i];
      _a.set(p[0], p[1], p[2]);
      const r = this.vertexRadius * (0.78 + 0.24 * Math.min(p[3], 2.6));
      _scale.setScalar(r);
      _matrix.compose(_a, _quat.identity(), _scale);
      vertices.setMatrixAt(i, _matrix);
      wColor(rotated[i][3], _color);
      _color.lerp(_white, 0.3);
      vertices.setColorAt(i, _color);
    }
    vertices.instanceMatrix.needsUpdate = true;
    if (vertices.instanceColor) vertices.instanceColor.needsUpdate = true;
  }
}
