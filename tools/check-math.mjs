import { buildTesseract, buildCell24, composeRotation4, zeroSpeeds, diagonalSlicingBasis, slicePolytope, multiply4, identity4, dot4, distSq4 } from '../src/core/math4d.js';
const t = buildTesseract();
console.log('tesseract', t.vertices.length, t.edges.length, t.cells.length, t.cells[0].faces.length, t.cells.every(c => c.vertexIndices.length === 8));
const c = buildCell24();
console.log('24cell', c.vertices.length, c.edges.length, c.cells.length, [...new Set(c.cells.map(x => x.vertexIndices.length))], [...new Set(c.cells.map(x => x.faces.length))]);
// verify 24-cell faces are equilateral triangles of edge sqrt2 and valid vertex sets unique
let minEdge = 99, maxEdge = 0, bad = 0; const sets = new Set();
for (const cell of c.cells) {
  sets.add([...cell.vertexIndices].sort((a,b)=>a-b).join(','));
  for (const f of cell.faces) for (let i=0;i<3;i++){ const d = Math.sqrt(distSq4(c.vertices[f[i]], c.vertices[f[(i+1)%3]])); minEdge=Math.min(minEdge,d); maxEdge=Math.max(maxEdge,d); if (Math.abs(d-Math.SQRT2)>1e-6) bad++; }
}
console.log('24cell unique cells', sets.size, 'face edges', minEdge.toFixed(4), maxEdge.toFixed(4), 'bad', bad);
const B = diagonalSlicingBasis();
const BB = multiply4(B, B); console.log('B orthogonal diag', [0,5,10,15].map(i=>BB[i].toFixed(3)), 'offdiag', BB.filter((_,i)=>![0,5,10,15].includes(i)).every(v=>Math.abs(v)<1e-9));
const rot = composeRotation4(zeroSpeeds());
for (const h of [-2, -1.9, -1.5, -1.001, -1, -0.999, -0.5, -0.001, 0, 0.001, 0.5, 0.999, 1, 1.001, 1.5, 1.9, 2]) {
  const pts = slicePolytope(t, rot, B, h);
  console.log('h', h, 'points', pts.length, 'maxr', Math.max(...pts.map(p=>Math.hypot(...p)), 0).toFixed(3));
}

/* -------------------------------------------------------------------------- */
/* The Dweller specimen: geometry, species traits and passage physiology      */
/* -------------------------------------------------------------------------- */
import { buildDwellerGeometry, dwellerRegion, DWELLER_CALLOUTS, DWELLER_TILT_PASSAGE, DWELLER_TILT_SHADOW, KIND, LIMB } from '../src/core/dweller.js';

const dwFailures = [];
const expectDw = (name, ok, detail = '') => {
  if (!ok) dwFailures.push(name + (detail ? ' :: ' + detail : ''));
};

const dw = buildDwellerGeometry();
const dwCount = dw.count;
expectDw('point count is 84000', dwCount === 84000, String(dwCount));

const kindCounts = {};
const limbCounts = {};
const organs = { heartFar: 0, heartNear: 0, brainFar: 0, brainNear: 0, lung: [0, 0, 0, 0] };
let minX = 9, maxX = -9, minY = 9, maxY = -9, minZ = 9, maxZ = -9;
let tiltMin = 9, tiltMax = -9, shadowMin = 9, shadowMax = -9;
let badLimb = 0;
for (let i = 0; i < dwCount; i += 1) {
  const x = dw.positions[i * 3];
  const y = dw.positions[i * 3 + 1];
  const z = dw.positions[i * 3 + 2];
  const kind = dw.aKind[i];
  const limb = dw.aLimb[i];
  kindCounts[kind] = (kindCounts[kind] || 0) + 1;
  if (!Number.isFinite(limb)) badLimb += 1;
  else limbCounts[limb] = (limbCounts[limb] || 0) + 1;
  minX = Math.min(minX, x); maxX = Math.max(maxX, x);
  minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  tiltMin = Math.min(tiltMin, dw.aDw[i] + DWELLER_TILT_PASSAGE * y);
  tiltMax = Math.max(tiltMax, dw.aDw[i] + DWELLER_TILT_PASSAGE * y);
  shadowMin = Math.min(shadowMin, dw.aDw[i] + DWELLER_TILT_SHADOW * y);
  shadowMax = Math.max(shadowMax, dw.aDw[i] + DWELLER_TILT_SHADOW * y);
  if (kind === KIND.HEART) { if (dw.aDw[i] < 0) organs.heartFar += 1; else organs.heartNear += 1; }
  if (kind === KIND.BRAIN) { if (dw.aDw[i] < 0) organs.brainFar += 1; else organs.brainNear += 1; }
  if (kind === KIND.LUNG) organs.lung[(x < 0 ? 0 : 1) + (dw.aDw[i] > 0 ? 2 : 0)] += 1;
}

const kindTotal = Object.values(kindCounts).reduce((a, b) => a + b, 0);
expectDw('all 6 tissue kinds exist and sum to point count', kindTotal === dwCount && [KIND.SKIN, KIND.VOLUME, KIND.BONE, KIND.HEART, KIND.BRAIN, KIND.LUNG].every((k) => (kindCounts[k] || 0) > 500), JSON.stringify(kindCounts));
expectDw('every point has a valid limb rig id (0-8), no NaN', badLimb === 0 && [LIMB.BODY, LIMB.L_THIGH, LIMB.R_THIGH, LIMB.L_SHIN, LIMB.R_SHIN, LIMB.L_ARM, LIMB.R_ARM, LIMB.L_WARM, LIMB.R_WARM].every((l) => (limbCounts[l] || 0) > 1000), JSON.stringify({ badLimb, limbCounts }));
const limbTotal = Object.values(limbCounts).reduce((a, b) => a + b, 0);
expectDw('limb rig covers every point', limbTotal === dwCount, limbTotal + ' vs ' + dwCount);
expectDw('upright proportions: 2.46 tall, 1.56 wide', minY <= -1.15 && minY >= -1.18 && maxY >= 1.28 && maxY <= 1.32 && Math.abs(minX + maxX) < 0.01 && maxX <= 0.79 && minZ > -0.25 && maxZ < 0.30, JSON.stringify({ minX, maxX, minY, maxY, minZ, maxZ }));
expectDw('two hearts (one per W side)', organs.heartFar >= 1000 && organs.heartNear >= 1000 && Math.abs(organs.heartFar - organs.heartNear) <= 2, JSON.stringify(organs));
expectDw('two brains folded along W', organs.brainFar >= 1200 && organs.brainNear >= 1200 && Math.abs(organs.brainFar - organs.brainNear) <= 2, JSON.stringify(organs));
expectDw('four lungs (left/right x near/far)', organs.lung.every((n) => n >= 600), JSON.stringify(organs.lung));
expectDw('two separate W-tilts: passage inside body span, shadow compressed', DWELLER_TILT_PASSAGE === 1.25 && DWELLER_TILT_SHADOW === 0.55 && tiltMin < -1.3 && tiltMax > 1.6 && tiltMax < 2 && shadowMin > -0.8 && shadowMax < 0.9, JSON.stringify({ tiltMin, tiltMax, shadowMin, shadowMax }));

/* Passage regions: every region reachable, monotonic and ordered feet -> crown. */
const regionNames = ['Before entry', 'Both feet', 'Shins & ankles', 'Knees', 'Thighs', 'Pelvis & hands', 'Waist & forearms', 'Ribcage & W-arms', 'Chest & near heart', 'Shoulders & neck', 'Skull & brains', 'Crown of the skull', 'After exit'];
const regionHits = new Set();
let lastIndex = 0;
let monotonic = true;
for (let h = -2; h <= 2.0001; h += 0.005) {
  const r = dwellerRegion(h);
  const idx = regionNames.indexOf(r.name);
  if (idx < lastIndex || idx < 0) monotonic = false;
  if (idx > lastIndex + 1) monotonic = false;
  lastIndex = idx;
  regionHits.add(r.name);
  if (!r.detail || r.detail.length < 15) monotonic = false;
}
expectDw('passage regions are monotonic across h in [-2, 2]', monotonic);
expectDw('all 13 passage regions are reachable', regionHits.size === 13, regionHits.size + ' reached');
expectDw('before entry / after exit thresholds', dwellerRegion(-2).name === 'Before entry' && dwellerRegion(2).name === 'After exit' && dwellerRegion(0.88).name === 'Chest & near heart' && dwellerRegion(-1.1).name === 'Shins & ankles');

/* Anatomy callouts: four valid anchors on the body. */
expectDw('4 anatomy callouts anchored in body bounds', DWELLER_CALLOUTS.length === 4 && new Set(DWELLER_CALLOUTS.map((c) => c.id)).size === 4 && DWELLER_CALLOUTS.every((c) => Math.abs(c.p[0]) <= 0.78 && c.p[1] >= -1.16 && c.p[1] <= 1.30 && c.title && c.note), JSON.stringify(DWELLER_CALLOUTS.map((c) => c.id)));

console.log('dweller', dwCount, 'points | kinds', JSON.stringify(kindCounts), '| limbs', JSON.stringify(limbCounts));
console.log('dweller organs', JSON.stringify(organs), '| tilt span', tiltMin.toFixed(3) + '..' + tiltMax.toFixed(3), '| shadow span', shadowMin.toFixed(3) + '..' + shadowMax.toFixed(3));
console.log('dweller regions passed', dwFailures.length === 0 ? 'all' : dwFailures.length + ' failures');
if (dwFailures.length) {
  console.log('DWELLER CHECK FAILURES:\n' + dwFailures.join('\n'));
  process.exitCode = 1;
}
