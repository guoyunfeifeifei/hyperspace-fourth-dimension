/**
 * The Dweller: a speculative four-dimensional humanoid.
 *
 * The body is defined as a union of 4D-extruded primitives. Every point stores
 * its 3D body position (x, y, z) plus:
 *   aDw   - the W-depth offset of the body part it belongs to
 *   aOff  - aDw plus a sample across the part's W half-thickness (aHalfW)
 *   aHalfW- how far the part extends on either side of its W centre
 *
 * In Shadow mode the fourth coordinate of a point is aOff + tilt * y, so the
 * whole body lives in four dimensions and can be rotated there. In Passage
 * mode the creature is tilted so its height runs along W; our space slices it
 * with the hyperplane w = h, keeping points where |h - (aDw + tilt * y)| <= aHalfW.
 *
 * All coordinates are already in scene units: the Dweller stands 2.4 units tall.
 */

export const DWELLER_TILT_SHADOW = 0.55;
export const DWELLER_TILT_PASSAGE = 1.25;
export const DWELLER_HEIGHT = 2.4;

export const KIND = {
  SKIN: 0,
  VOLUME: 1,
  BONE: 2,
  HEART: 3,
  BRAIN: 4,
  LUNG: 5,
};

export const LIMB = {
  BODY: 0,
  L_THIGH: 1,
  R_THIGH: 2,
  L_SHIN: 3,
  R_SHIN: 4,
  L_ARM: 5,
  R_ARM: 6,
  L_WARM: 7,
  R_WARM: 8,
};

/* Deterministic RNG so the specimen is identical on every load. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SIDES = [
  { side: -1, arm: LIMB.L_ARM, warm: LIMB.L_WARM, thigh: LIMB.L_THIGH, shin: LIMB.L_SHIN },
  { side: 1, arm: LIMB.R_ARM, warm: LIMB.R_WARM, thigh: LIMB.R_THIGH, shin: LIMB.R_SHIN },
];

const ell = (c, r, o = {}) => ({ type: 'ell', c, r, dw: 0, wt: 0.18, limb: LIMB.BODY, ...o });
const cap = (a, b, ra, rb, o = {}) => ({ type: 'cap', a, b, ra, rb, dw: 0, wt: 0.15, limb: LIMB.BODY, ...o });

/* -------------------------------------------------------------------------- */
/* Body plan: one torso and head, two legs, and two pairs of arms             */
/* -------------------------------------------------------------------------- */

function buildBodyParts() {
  const parts = [
    ell([0, -0.02, 0.0], [0.28, 0.205, 0.175], { wt: 0.23 }), // pelvis
    ell([0, 0.22, 0.012], [0.205, 0.235, 0.15], { wt: 0.21 }), // waist
    ell([0, 0.52, 0.0], [0.295, 0.29, 0.185], { wt: 0.24 }), // chest
    cap([0, 0.84, 0.0], [0, 0.97, 0.008], 0.08, 0.072, { wt: 0.13 }), // neck
    ell([0, 1.085, 0.012], [0.175, 0.215, 0.185], { wt: 0.22 }), // skull
    ell([0, 1.0, 0.052], [0.112, 0.1, 0.122], { wt: 0.17 }), // jaw
    ell([0, 1.062, 0.19], [0.025, 0.045, 0.034], { wt: 0.07 }), // nose bridge
  ];

  for (const s of SIDES) {
    const x = s.side;

    // Primary pair of arms: hanging at the near W layer (+0.08).
    parts.push(ell([x * 0.335, 0.775, 0.0], [0.105, 0.105, 0.105], { wt: 0.16, limb: s.arm }));
    parts.push(cap([x * 0.37, 0.77, 0.0], [x * 0.52, 0.47, 0.025], 0.085, 0.068, { dw: 0.08, wt: 0.145, limb: s.arm }));
    parts.push(cap([x * 0.52, 0.47, 0.025], [x * 0.585, 0.13, 0.09], 0.066, 0.048, { dw: 0.08, wt: 0.125, limb: s.arm }));
    parts.push(ell([x * 0.598, 0.03, 0.102], [0.046, 0.095, 0.033], { dw: 0.08, wt: 0.11, limb: s.arm }));

    // Second pair of arms, raised outward at the far W layer (-0.24).
    parts.push(ell([x * 0.30, 0.60, 0.012], [0.095, 0.095, 0.095], { dw: -0.24, wt: 0.135, limb: s.warm }));
    parts.push(cap([x * 0.33, 0.60, 0.015], [x * 0.54, 0.60, 0.06], 0.075, 0.06, { dw: -0.24, wt: 0.13, limb: s.warm }));
    parts.push(cap([x * 0.54, 0.60, 0.06], [x * 0.715, 0.755, 0.08], 0.06, 0.045, { dw: -0.24, wt: 0.115, limb: s.warm }));
    parts.push(ell([x * 0.74, 0.835, 0.085], [0.04, 0.083, 0.031], { dw: -0.24, wt: 0.10, limb: s.warm }));

    // Legs: thigh, shin and foot.
    parts.push(cap([x * 0.13, -0.09, 0.0], [x * 0.155, -0.55, 0.02], 0.13, 0.095, { wt: 0.19, limb: s.thigh }));
    parts.push(cap([x * 0.155, -0.55, 0.02], [x * 0.145, -1.02, -0.02], 0.085, 0.055, { wt: 0.15, limb: s.shin }));
    parts.push(ell([x * 0.145, -1.095, 0.085], [0.078, 0.065, 0.165], { wt: 0.145, limb: s.shin }));
  }
  return parts;
}

/* -------------------------------------------------------------------------- */
/* Geometry helpers                                                           */
/* -------------------------------------------------------------------------- */

function capsuleFrame(a, b) {
  const ax = b[0] - a[0];
  const ay = b[1] - a[1];
  const az = b[2] - a[2];
  const len = Math.hypot(ax, ay, az) || 1;
  const d = [ax / len, ay / len, az / len];
  // Pick a reference axis not parallel to the bone direction.
  const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let e1 = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]];
  const l1 = Math.hypot(e1[0], e1[1], e1[2]) || 1;
  e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
  return { len, d, e1, e2 };
}

function ellipsoidArea(r) {
  const p = 1.6075;
  const a = Math.pow(r[0] * r[1], p);
  const b = Math.pow(r[0] * r[2], p);
  const c = Math.pow(r[1] * r[2], p);
  return 4 * Math.PI * Math.pow((a + b + c) / 3, 1 / p);
}

function ellipsoidVolume(r) {
  return (4 / 3) * Math.PI * r[0] * r[1] * r[2];
}

function capsuleArea(part) {
  return 2 * Math.PI * ((part.ra + part.rb) * 0.5) * Math.hypot(part.b[0] - part.a[0], part.b[1] - part.a[1], part.b[2] - part.a[2]);
}

function capsuleVolume(part) {
  const len = Math.hypot(part.b[0] - part.a[0], part.b[1] - part.a[1], part.b[2] - part.a[2]);
  return (Math.PI / 3) * len * (part.ra * part.ra + part.ra * part.rb + part.rb * part.rb);
}

/** Split `total` integer samples across `weights`. */
function allocate(weights, total) {
  const sum = weights.reduce((s, w) => s + w, 0) || 1;
  const raw = weights.map((w) => (w / sum) * total);
  const out = raw.map((v) => Math.floor(v));
  let left = total - out.reduce((s, v) => s + v, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  let k = 0;
  while (left > 0) {
    out[order[k % order.length][1]] += 1;
    left -= 1;
    k += 1;
  }
  return out;
}

/** Sample a random point on (or inside) a primitive. */
function samplePrimitive(part, rand, mode) {
  // mode: 'surface' | 'volume'
  if (part.type === 'ell') {
    const z = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - z * z));
    const ux = s * Math.cos(phi);
    const uy = z;
    const uz = s * Math.sin(phi);
    const k = mode === 'surface' ? 1 : Math.cbrt(rand());
    return [
      part.c[0] + ux * part.r[0] * k,
      part.c[1] + uy * part.r[1] * k,
      part.c[2] + uz * part.r[2] * k,
    ];
  }
  // Capsule with a linearly tapering radius.
  const { len, d, e1, e2 } = capsuleFrame(part.a, part.b);
  const r0 = part.ra;
  const r1 = part.rb;
  let t;
  if (mode === 'surface') {
    if (Math.abs(r1 - r0) < 1e-6) t = rand();
    else t = (Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0)) - r0) / (r1 - r0);
  } else if (Math.abs(r1 - r0) < 1e-6) t = rand();
  else t = (Math.cbrt(r0 * r0 * r0 + rand() * (r1 * r1 * r1 - r0 * r0 * r0)) - r0) / (r1 - r0);
  const r = r0 + (r1 - r0) * t;
  const k = mode === 'surface' ? 1 : Math.cbrt(rand());
  const phi = rand() * Math.PI * 2;
  const cx = Math.cos(phi) * k;
  const sx = Math.sin(phi) * k;
  return [
    part.a[0] + d[0] * len * t + (e1[0] * cx + e2[0] * sx) * r,
    part.a[1] + d[1] * len * t + (e1[1] * cx + e2[1] * sx) * r,
    part.a[2] + d[2] * len * t + (e1[2] * cx + e2[2] * sx) * r,
  ];
}

/* -------------------------------------------------------------------------- */
/* Skeleton, hearts, brains and lungs                                         */
/* -------------------------------------------------------------------------- */

function buildBoneJobs() {
  const jobs = [];
  const boneCap = (a, b, ra, rb, weight, limb = LIMB.BODY) => jobs.push({ type: 'cap', a, b, ra, rb, weight, limb });
  const boneEll = (c, r, weight, o = {}) => jobs.push({ type: 'ell', c, r, weight, limb: o.limb ?? LIMB.BODY, shell: o.shell !== false });

  boneEll([0, 1.085, 0.012], [0.15, 0.185, 0.162], 900); // skull shell
  boneCap([0, -0.06, -0.028], [0, 0.93, -0.02], 0.036, 0.03, 430); // spine
  boneCap([-0.032, 0.0, 0.0], [-0.032, 0.9, 0.0], 0.011, 0.009, 150); // left nerve cord
  boneCap([0.032, 0.0, 0.0], [0.032, 0.9, 0.0], 0.011, 0.009, 150); // right nerve cord

  // Ribs: five arcs per side wrapping from the spine around to the sternum.
  for (const y of [0.36, 0.44, 0.52, 0.6, 0.68]) {
    for (const s of SIDES) {
      jobs.push({ type: 'arc', y, side: s.side, rx: 0.255 - (y - 0.36) * 0.06, rz: 0.175, a0: -1.32, a1: 1.02, tube: 0.013, weight: 110, limb: LIMB.BODY });
    }
  }
  boneCap([0, 0.335, 0.148], [0, 0.69, 0.128], 0.022, 0.02, 120); // sternum
  boneCap([-0.105, -0.04, 0.02], [0.105, -0.04, 0.02], 0.032, 0.032, 150); // pelvic bar
  boneEll([0, -0.04, -0.01], [0.075, 0.075, 0.06], 120); // sacrum

  for (const s of SIDES) {
    const x = s.side;
    // Clavicles, legs and the near arm pair.
    boneCap([x * 0.04, 0.79, 0.085], [x * 0.325, 0.795, 0.015], 0.022, 0.018, 100);
    boneCap([x * 0.135, -0.11, 0.0], [x * 0.155, -0.54, 0.02], 0.028, 0.023, 160, s.thigh); // femur
    boneCap([x * 0.155, -0.575, 0.02], [x * 0.145, -1.0, -0.01], 0.023, 0.017, 140, s.shin); // tibia
    boneCap([x * 0.178, -0.585, 0.025], [x * 0.168, -1.0, 0.0], 0.011, 0.009, 80, s.shin); // fibula
    boneCap([x * 0.37, 0.77, 0.0], [x * 0.52, 0.47, 0.025], 0.022, 0.018, 120, s.arm); // humerus
    boneCap([x * 0.535, 0.465, 0.025], [x * 0.595, 0.14, 0.09], 0.017, 0.013, 100, s.arm); // radius
    boneCap([x * 0.505, 0.465, 0.035], [x * 0.572, 0.145, 0.1], 0.011, 0.01, 70, s.arm); // ulna
    boneEll([x * 0.598, 0.03, 0.102], [0.03, 0.07, 0.02], 70, { limb: s.arm }); // hand
    // Raised W-arms.
    boneCap([x * 0.33, 0.6, 0.015], [x * 0.54, 0.6, 0.06], 0.02, 0.016, 100, s.warm);
    boneCap([x * 0.555, 0.605, 0.062], [x * 0.72, 0.755, 0.08], 0.016, 0.012, 90, s.warm);
    boneEll([x * 0.74, 0.835, 0.085], [0.026, 0.06, 0.02], 60, { limb: s.warm });
  }
  return jobs;
}

function buildOrganJobs() {
  return [
    // Two hearts, one on each side of W.
    { type: 'ell', c: [-0.065, 0.5, 0.108], r: [0.068, 0.086, 0.066], dw: 0.16, wt: 0.11, kind: KIND.HEART, weight: 1.1 },
    { type: 'ell', c: [0.065, 0.512, 0.09], r: [0.062, 0.082, 0.064], dw: -0.16, wt: 0.11, kind: KIND.HEART, weight: 1.1 },
    // Two brains folded along W.
    { type: 'ell', c: [0.0, 1.085, 0.015], r: [0.115, 0.135, 0.13], dw: 0.11, wt: 0.145, kind: KIND.BRAIN, weight: 1.4 },
    { type: 'ell', c: [0.0, 1.085, 0.015], r: [0.115, 0.135, 0.13], dw: -0.11, wt: 0.145, kind: KIND.BRAIN, weight: 1.4 },
    // Four lungs: two lobes at each W depth.
    { type: 'ell', c: [-0.135, 0.575, 0.0], r: [0.078, 0.145, 0.088], dw: 0.14, wt: 0.14, kind: KIND.LUNG, weight: 0.65 },
    { type: 'ell', c: [0.135, 0.575, 0.0], r: [0.078, 0.145, 0.088], dw: 0.14, wt: 0.14, kind: KIND.LUNG, weight: 0.65 },
    { type: 'ell', c: [-0.135, 0.575, 0.0], r: [0.078, 0.145, 0.088], dw: -0.14, wt: 0.14, kind: KIND.LUNG, weight: 0.65 },
    { type: 'ell', c: [0.135, 0.575, 0.0], r: [0.078, 0.145, 0.088], dw: -0.14, wt: 0.14, kind: KIND.LUNG, weight: 0.65 },
  ];
}

/* -------------------------------------------------------------------------- */
/* Point-cloud builder                                                        */
/* -------------------------------------------------------------------------- */

export function buildDwellerGeometry() {
  const rand = mulberry32(0x4d574f52); // "4DWOR" style seed
  const TOTAL_SKIN = 46000;
  const TOTAL_VOLUME = 24000;
  const TOTAL_BONE = 6400;
  const TOTAL_HEART = 2200;
  const TOTAL_BRAIN = 2800;
  const TOTAL_LUNG = 2600;

  const count = TOTAL_SKIN + TOTAL_VOLUME + TOTAL_BONE + TOTAL_HEART + TOTAL_BRAIN + TOTAL_LUNG;
  const positions = new Float32Array(count * 3);
  const aDw = new Float32Array(count);
  const aOff = new Float32Array(count);
  const aHalfW = new Float32Array(count);
  const aKind = new Float32Array(count);
  const aLimb = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aSeed = new Float32Array(count);

  let cursor = 0;
  function emit(p, dw, wt, kind, limb, sizeBase, offsetW) {
    positions[cursor * 3] = p[0];
    positions[cursor * 3 + 1] = p[1];
    positions[cursor * 3 + 2] = p[2];
    aDw[cursor] = dw;
    aOff[cursor] = dw + offsetW;
    aHalfW[cursor] = wt;
    aKind[cursor] = kind;
    aLimb[cursor] = limb;
    aSize[cursor] = sizeBase * (0.86 + rand() * 0.28);
    aSeed[cursor] = rand();
    cursor += 1;
  }

  const body = buildBodyParts();

  /* Skin: samples across each primitive's outer surface. */
  const skinCounts = allocate(body.map((part) => (part.type === 'ell' ? ellipsoidArea(part.r) : capsuleArea(part))), TOTAL_SKIN);
  body.forEach((part, i) => {
    for (let n = 0; n < skinCounts[i]; n += 1) {
      const p = samplePrimitive(part, rand, 'surface');
      emit(p, part.dw, part.wt, KIND.SKIN, part.limb, 1.0, (rand() * 2 - 1) * part.wt);
    }
  });

  /* Interior: dim volumetric haze that gives the body 4D solidity. */
  const volumeCounts = allocate(body.map((part) => (part.type === 'ell' ? ellipsoidVolume(part.r) : capsuleVolume(part))), TOTAL_VOLUME);
  body.forEach((part, i) => {
    for (let n = 0; n < volumeCounts[i]; n += 1) {
      const p = samplePrimitive(part, rand, 'volume');
      emit(p, part.dw, part.wt, KIND.VOLUME, part.limb, 0.84, (rand() * 2 - 1) * part.wt);
    }
  });

  /* Skeleton. */
  const bones = buildBoneJobs();
  const boneCounts = allocate(bones.map((job) => job.weight), TOTAL_BONE);
  bones.forEach((job, i) => {
    const n = boneCounts[i];
    for (let k = 0; k < n; k += 1) {
      let p;
      if (job.type === 'arc') {
        const a = job.a0 + rand() * (job.a1 - job.a0);
        const tube = (rand() * 2 - 1) * job.tube;
        const rr = Math.hypot(job.rx * Math.cos(a), job.rz * Math.sin(a)) || 1;
        p = [
          job.side * (job.rx + tube) * Math.cos(a),
          job.y + tube * 0.75 + (rand() - 0.5) * 0.012,
          (job.rz + tube) * Math.sin(a) - 0.005,
        ];
        void rr;
      } else if (job.type === 'ell') {
        p = samplePrimitive(job, rand, job.shell ? 'surface' : 'volume');
      } else {
        p = samplePrimitive(job, rand, 'surface');
      }
      emit(p, 0, 0.16, KIND.BONE, job.limb ?? LIMB.BODY, 0.88, (rand() * 2 - 1) * 0.13);
    }
  });

  /* Organs: hearts, brains, lungs. */
  const organs = buildOrganJobs();
  const totals = { [KIND.HEART]: TOTAL_HEART, [KIND.BRAIN]: TOTAL_BRAIN, [KIND.LUNG]: TOTAL_LUNG };
  const sizes = { [KIND.HEART]: 1.18, [KIND.BRAIN]: 1.06, [KIND.LUNG]: 0.94 };
  for (const kind of [KIND.HEART, KIND.BRAIN, KIND.LUNG]) {
    const group = organs.filter((job) => job.kind === kind);
    const counts = allocate(group.map((job) => job.weight), totals[kind]);
    group.forEach((job, i) => {
      for (let k = 0; k < counts[i]; k += 1) {
        const p = samplePrimitive(job, rand, 'volume');
        emit(p, job.dw, job.wt, kind, LIMB.BODY, sizes[kind], (rand() * 2 - 1) * job.wt * 0.8);
      }
    });
  }

  return { positions, aDw, aOff, aHalfW, aKind, aLimb, aSize, aSeed, count };
}

/* -------------------------------------------------------------------------- */
/* Passage readout: what part of the Dweller is inside our space at depth h  */
/* -------------------------------------------------------------------------- */

const REGIONS = [
  { max: -1.6, name: 'Before entry', detail: 'Nothing of the Dweller has reached our space yet.' },
  { max: -1.3, name: 'Both feet', detail: 'Two feet arrive first — each a 3D slab of solid 4D matter.' },
  { max: -0.86, name: 'Shins & ankles', detail: 'Two shins, each wrapped around the long bones of the lower leg.' },
  { max: -0.58, name: 'Knees', detail: 'Two knees. In four dimensions a knee could bend in two independent planes.' },
  { max: -0.26, name: 'Thighs', detail: 'Two thighs, each bone crossing a whole range of W-depth.' },
  { max: 0.14, name: 'Pelvis & hands', detail: 'The pelvis arrives with both hanging hands, half a W-step from their forearms.' },
  { max: 0.42, name: 'Waist & forearms', detail: 'The waist and both forearms — the near pair of arms is crossing.' },
  { max: 0.7, name: 'Ribcage & W-arms', detail: 'Ribcage, the raised second pair of arms, and the far heart at -W.' },
  { max: 1.02, name: 'Chest & near heart', detail: 'Chest, four lungs and the near heart at +W. Both hearts now beat in our space.' },
  { max: 1.3, name: 'Shoulders & neck', detail: 'Shoulders, collarbones and neck — the raised W-hands dissolve at the edges.' },
  { max: 1.72, name: 'Skull & brains', detail: 'The skull arrives carrying a pair of brains folded along W.' },
  { max: 1.88, name: 'Crown of the skull', detail: 'The last curve of the skull thins to a cap and lets go of our space.' },
  { max: Infinity, name: 'After exit', detail: 'The Dweller has passed. Nothing of it remains in our three dimensions.' },
];

export function dwellerRegion(h) {
  for (const region of REGIONS) {
    if (h < region.max) return { name: region.name, detail: region.detail };
  }
  const last = REGIONS[REGIONS.length - 1];
  return { name: last.name, detail: last.detail };
}

/** Anchor points for anatomy callouts in Shadow mode. */
export const DWELLER_CALLOUTS = [
  { id: 'heart-far', title: 'Far heart', note: 'at -W', p: [0.065, 0.512, 0.09], dw: -0.16, dx: 92, dy: 46, color: 'cyan' },
  { id: 'heart-near', title: 'Near heart', note: 'at +W', p: [-0.065, 0.5, 0.108], dw: 0.16, dx: -88, dy: 26, color: 'amber' },
  { id: 'brain', title: 'Two brains', note: 'stacked along W', p: [0.0, 1.13, 0.02], dw: 0.11, dx: -84, dy: -14, color: 'cyan' },
  { id: 'warm', title: 'Second arm pair', note: 'raised at -W', p: [0.74, 0.84, 0.085], dw: -0.24, dx: 84, dy: -24, color: 'cyan' },
];