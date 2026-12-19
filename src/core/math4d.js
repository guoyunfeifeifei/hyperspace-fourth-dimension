import * as THREE from 'three';

/**
 * Four-dimensional linear algebra helpers.
 * Points are plain arrays [x, y, z, w]; matrices are row-major 4x4 arrays.
 */

export const PLANES = [
  { id: 'xw', i: 0, j: 3, label: 'XW', fourth: true },
  { id: 'yw', i: 1, j: 3, label: 'YW', fourth: true },
  { id: 'zw', i: 2, j: 3, label: 'ZW', fourth: true },
  { id: 'xy', i: 0, j: 1, label: 'XY', fourth: false },
  { id: 'xz', i: 0, j: 2, label: 'XZ', fourth: false },
  { id: 'yz', i: 1, j: 2, label: 'YZ', fourth: false },
];

export const PLANE_IDS = PLANES.map((p) => p.id);

export function zeroSpeeds() {
  return Object.fromEntries(PLANE_IDS.map((id) => [id, 0]));
}

export function identity4() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

/** Row-major product a * b. */
export function multiply4(a, b) {
  const out = new Array(16);
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      let s = 0;
      for (let k = 0; k < 4; k += 1) s += a[r * 4 + k] * b[k * 4 + c];
      out[r * 4 + c] = s;
    }
  }
  return out;
}

/** Rotation by angle in the coordinate plane (i, j). */
export function planeMatrix4(i, j, angle) {
  const m = identity4();
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  m[i * 4 + i] = c;
  m[i * 4 + j] = -s;
  m[j * 4 + i] = s;
  m[j * 4 + j] = c;
  return m;
}

/** Compose the six coordinate-plane rotations. */
export function composeRotation4(angles) {
  let m = identity4();
  for (const plane of PLANES) {
    const a = angles[plane.id] || 0;
    if (a !== 0) m = multiply4(planeMatrix4(plane.i, plane.j, a), m);
  }
  return m;
}

/** Apply a 4x4 matrix to a 4-vector, writing into out. */
export function apply4(m, v, out) {
  const x = v[0];
  const y = v[1];
  const z = v[2];
  const w = v[3];
  out[0] = m[0] * x + m[1] * y + m[2] * z + m[3] * w;
  out[1] = m[4] * x + m[5] * y + m[6] * z + m[7] * w;
  out[2] = m[8] * x + m[9] * y + m[10] * z + m[11] * w;
  out[3] = m[12] * x + m[13] * y + m[14] * z + m[15] * w;
  return out;
}

/**
 * Perspective projection from the fourth axis onto ordinary 3D space.
 * The 4D eye sits at w = +d looking back toward the origin.
 * Returns [x, y, z, magnification].
 */
export function project4(v, d, out) {
  const k = d / Math.max(d - v[3], 0.18);
  out[0] = v[0] * k;
  out[1] = v[1] * k;
  out[2] = v[2] * k;
  out[3] = k;
  return out;
}

/* ------------------------------------------------------------------ */
/* Colour language: cyan = far along W, ivory = middle, amber = near.  */
/* ------------------------------------------------------------------ */

export const COLOR_LOW = new THREE.Color('#4fdcff');
export const COLOR_MID = new THREE.Color('#fff0d6');
export const COLOR_HIGH = new THREE.Color('#ffab45');

const _gradA = new THREE.Color();
const _gradB = new THREE.Color();

/** Map a W coordinate in [-2, 2] to the cyan -> ivory -> amber ramp. */
export function wColor(w, target = new THREE.Color()) {
  const t = THREE.MathUtils.clamp(w / 2, -1, 1);
  if (t < 0) return target.copy(COLOR_MID).lerp(COLOR_LOW, -t);
  return target.copy(COLOR_MID).lerp(COLOR_HIGH, t);
}

/** Map any t in [0, 1] to the cyan -> ivory -> amber ramp. */
export function gradientColor(t, target = new THREE.Color()) {
  const v = THREE.MathUtils.clamp(t, 0, 1);
  if (v < 0.5) return target.copy(COLOR_LOW).lerp(COLOR_MID, v * 2);
  return target.copy(COLOR_MID).lerp(COLOR_HIGH, (v - 0.5) * 2);
}

/* ------------------------------------------------------------------ */
/* Polytope construction                                               */
/* ------------------------------------------------------------------ */

export function distSq4(a, b) {
  let s = 0;
  for (let i = 0; i < 4; i += 1) s += (a[i] - b[i]) ** 2;
  return s;
}

export function dot4(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

/**
 * Tesseract (8-cell): vertices at all (+/-1, +/-1, +/-1, +/-1).
 * Bit a of the vertex index is 1 when coordinate a is +1.
 */
export function buildTesseract() {
  const vertices = [];
  for (let idx = 0; idx < 16; idx += 1) {
    vertices.push([0, 1, 2, 3].map((a) => ((idx >> a) & 1 ? 1 : -1)));
  }

  const edges = [];
  for (let a = 0; a < 16; a += 1) {
    for (let b = a + 1; b < 16; b += 1) {
      if (distSq4(vertices[a], vertices[b]) === 4) edges.push([a, b]);
    }
  }

  const indexOf = (coords) => {
    let idx = 0;
    for (let a = 0; a < 4; a += 1) if (coords[a] > 0) idx |= 1 << a;
    return idx;
  };

  const cells = [];
  for (let axis = 0; axis < 4; axis += 1) {
    for (const sign of [-1, 1]) {
      const vertexIndices = [];
      for (let idx = 0; idx < 16; idx += 1) if (vertices[idx][axis] === sign) vertexIndices.push(idx);

      const free = [0, 1, 2, 3].filter((a) => a !== axis);
      const faces = [];
      for (const faceAxis of free) {
        const [u, v] = free.filter((a) => a !== faceAxis);
        for (const faceSign of [-1, 1]) {
          const coords = () => [0, 0, 0, 0];
          const c1 = coords(); c1[axis] = sign; c1[faceAxis] = faceSign; c1[u] = -1; c1[v] = -1;
          const c2 = coords(); c2[axis] = sign; c2[faceAxis] = faceSign; c2[u] = 1; c2[v] = -1;
          const c3 = coords(); c3[axis] = sign; c3[faceAxis] = faceSign; c3[u] = 1; c3[v] = 1;
          const c4 = coords(); c4[axis] = sign; c4[faceAxis] = faceSign; c4[u] = -1; c4[v] = 1;
          faces.push([indexOf(c1), indexOf(c2), indexOf(c3), indexOf(c4)]);
        }
      }
      cells.push({ axis, sign, vertexIndices, faces });
    }
  }

  return { vertices, edges, cells };
}

/**
 * 24-cell: vertices at all permutations of (+/-1, +/-1, 0, 0).
 * Its 24 octahedral cells come in two families:
 *   - 8 cells x_i = +/-1
 *   - 16 cells (s . x) = 2 for sign vectors s in {+/-1}^4
 */
export function buildCell24() {
  const vertices = [];
  for (let i = 0; i < 4; i += 1) {
    for (let j = i + 1; j < 4; j += 1) {
      for (const si of [-1, 1]) {
        for (const sj of [-1, 1]) {
          const v = [0, 0, 0, 0];
          v[i] = si;
          v[j] = sj;
          vertices.push(v);
        }
      }
    }
  }

  const edges = [];
  for (let a = 0; a < vertices.length; a += 1) {
    for (let b = a + 1; b < vertices.length; b += 1) {
      if (Math.abs(distSq4(vertices[a], vertices[b]) - 2) < 1e-9) edges.push([a, b]);
    }
  }

  const vertexSets = [];
  for (let axis = 0; axis < 4; axis += 1) {
    for (const sign of [-1, 1]) {
      const set = [];
      vertices.forEach((v, idx) => { if (v[axis] === sign) set.push(idx); });
      vertexSets.push({ family: 'axis', axis, sign, set });
    }
  }
  for (let mask = 0; mask < 16; mask += 1) {
    const sigma = [0, 1, 2, 3].map((a) => ((mask >> a) & 1 ? 1 : -1));
    const set = [];
    vertices.forEach((v, idx) => { if (Math.abs(dot4(v, sigma) - 2) < 1e-9) set.push(idx); });
    vertexSets.push({ family: 'diagonal', sigma, set });
  }

  const cells = vertexSets.map((cell) => {
    const { set } = cell;
    const used = new Set();
    const pairs = [];
    for (const a of set) {
      if (used.has(a)) continue;
      const b = set.find((candidate) => candidate !== a && !used.has(candidate) && Math.abs(dot4(vertices[a], vertices[candidate])) < 1e-9);
      if (b === undefined) throw new Error('24-cell: missing antipodal vertex in octahedral cell');
      used.add(a);
      used.add(b);
      pairs.push([a, b]);
    }
    const faces = [];
    for (let choice = 0; choice < 8; choice += 1) {
      faces.push([pairs[0][(choice >> 0) & 1], pairs[1][(choice >> 1) & 1], pairs[2][(choice >> 2) & 1]]);
    }
    return { ...cell, vertexIndices: set, faces };
  });

  return { vertices, edges, cells };
}

/**
 * Orthogonal 4D rotation whose new W coordinate is (x + y + z + w) / 2.
 * It turns the tesseract so that its long body diagonal points along W;
 * slicing it with planes w = const then yields the classic sequence
 * point -> tetrahedron -> truncated tetrahedron -> octahedron -> ...
 */
export function diagonalSlicingBasis() {
  const s2 = Math.SQRT2;
  const s6 = Math.sqrt(6);
  const s12 = Math.sqrt(12);
  const rows = [
    [1 / s2, -1 / s2, 0, 0],
    [1 / s6, 1 / s6, -2 / s6, 0],
    [1 / s12, 1 / s12, 1 / s12, -3 / s12],
    [0.5, 0.5, 0.5, 0.5],
  ];
  return rows.flat();
}

/**
 * Intersect a rotated 4D polytope with the hyperplane q.w = h,
 * where q = B * p. Returns 3D points in our universe.
 */
export function slicePolytope(polytope, rotation, basis, h, center = true) {
  const M = multiply4(basis, rotation);
  const q = polytope.vertices.map((v) => apply4(M, v, [0, 0, 0, 0]));
  const points = [];
  const pushPoint = (p) => {
    for (const existing of points) {
      if (Math.abs(existing[0] - p[0]) < 1e-5 && Math.abs(existing[1] - p[1]) < 1e-5 && Math.abs(existing[2] - p[2]) < 1e-5) return;
    }
    points.push(p);
  };

  for (const [ia, ib] of polytope.edges) {
    const a = q[ia];
    const b = q[ib];
    const da = a[3] - h;
    const db = b[3] - h;
    if (Math.abs(da) < 1e-9) pushPoint([a[0], a[1], a[2]]);
    if (Math.abs(db) < 1e-9) pushPoint([b[0], b[1], b[2]]);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      pushPoint([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }

  if (center && points.length > 0) {
    const c = [0, 0, 0];
    for (const p of points) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }
    c[0] /= points.length; c[1] /= points.length; c[2] /= points.length;
    for (const p of points) { p[0] -= c[0]; p[1] -= c[1]; p[2] -= c[2]; }
  }
  return points;
}
