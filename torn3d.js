// The torn parachute: real moving cloth. The acorn makes a hole, the rips run to the edge,
// the air goes out, and what is left trails above the pet on its cords and crumples on the ground.
import * as THREE from 'three';
import { canopy, frame, CORDS } from './pet3d.js';

const { PI, sin, cos, min, max, floor, hypot } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);

const SEG = canopy.seg, RINGS = canopy.rings, KNOTS = 5; // knots per cord
const CLOTH = 1 + SEG * RINGS, COUNT = CLOTH + CORDS * KNOTS;
const id = (i, j) => (j === 0 ? 0 : 1 + (j - 1) * SEG + (i % SEG)); // the top is a single point
export const reach = { l: 0, r: 0, low: 0, top: 0 }; // how far the cloth goes, so it is never cut off
export const torn = { on: false, t: 0, landed: 0 };

// ---------- cloth ----------
const rest = new Float32Array(CLOTH * 3), now = new Float32Array(COUNT * 3), old = new Float32Array(COUNT * 3), bump = new Float32Array(COUNT), near = new Float32Array(CLOTH);
const source = canopy.geometry.attributes, vertex = []; // which cloth point each corner of the mesh follows
for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= SEG; i++) {
  const v = j * (SEG + 1) + i, p = id(i, j); vertex.push(p);
  rest.set([source.position.getX(v), source.position.getY(v), source.position.getZ(v)], p * 3);
  bump[p] = 2 + 6 * (1 + sin(i * 0.55 + j * 0.9) * cos(j * 0.7 - i * 0.23)); // folds it keeps when lying down
}
bump.fill(1, CLOTH);
const links = []; // [a, b, length, where on the cloth]
const link = (a, b, u, v) => { if (a !== b) links.push({ a: a * 3, b: b * 3, len: hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]), u, v, cut: false }); };
for (let j = 1; j <= RINGS; j++) for (let i = 0; i < SEG; i++) {
  link(id(i, j), id(i + 1, j), (i + 0.5) / SEG, j / RINGS);
  link(id(i, j - 1), id(i, j), i / SEG, (j - 0.5) / RINGS);
  link(id(i, j - 1), id(i + 1, j), (i + 0.5) / SEG, (j - 0.5) / RINGS);
}

const geometry = new THREE.BufferGeometry(), points = new THREE.BufferAttribute(new Float32Array(vertex.length * 3), 3);
geometry.setAttribute('position', points); geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vertex.length * 3), 3));
geometry.setAttribute('color', source.color); geometry.setAttribute('uv', source.uv); 
const faces = canopy.geometry.index.array, shown = new THREE.BufferAttribute(new Uint16Array(faces.length), 1); geometry.setIndex(shown);
const far2 = (list, a, b) => (list[a] - list[b]) ** 2 + (list[a + 1] - list[b + 1]) ** 2 + (list[a + 2] - list[b + 2]) ** 2;
const size = Float32Array.from(faces, (_, n) => { const m = n % 3 === 2 ? n - 2 : n + 1; return far2(rest, vertex[faces[n]] * 3, vertex[faces[m]] * 3) * 3 + 6; }); // how far each side may stretch before it counts as torn
const gone = new Uint8Array(faces.length / 3);
geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(vertex.flatMap((_, v) => [(v % (SEG + 1)) / SEG, 1 - floor(v / (SEG + 1)) / RINGS]), 2));

// the hole is drawn on a map of the cloth: across = around the canopy, down = from the top to the edge
const TW = 1024, TH = 320, sheet = document.createElement('canvas'); sheet.width = TW; sheet.height = TH;
const pen = sheet.getContext('2d', { willReadFrequently: true });
const holes = new THREE.CanvasTexture(sheet); holes.channel = 1; holes.wrapS = THREE.RepeatWrapping; holes.generateMipmaps = false; holes.minFilter = THREE.LinearFilter;
const fabric = canopy.material.clone(); fabric.alphaMap = holes; fabric.alphaTest = 0.5; fabric.transparent = true; fabric.forceSinglePass = true;
fabric.onBeforeCompile = (s) => { // darker inside, so you can look into the hole
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n if (INSIDE) diffuseColor.rgb *= 0.3;'.replace('INSIDE', canopy.outside > 0 ? '!gl_FrontFacing' : 'gl_FrontFacing'));
};
export const model = new THREE.Group(); model.visible = false;
const mesh = new THREE.Mesh(geometry, fabric); mesh.frustumCulled = false; mesh.renderOrder = -1; model.add(mesh); // before the stars and hearts
const knob = new THREE.Mesh(canopy.knob.geometry, canopy.knob.material); knob.scale.copy(canopy.knob.scale); model.add(knob);
const cordMat = canopy.cord.clone(); cordMat.transparent = true;
const cords = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.55, 1, 5), cordMat, CORDS * (KNOTS + 1)); cords.frustumCulled = false; cords.renderOrder = -1; model.add(cords);

// ---------- the hole and its rips ----------
let hole = null;
function tear(k) { // k: 0 just hit .. 1 torn all the way
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, TW, TH); pen.fillStyle = '#000';
  const cx = hole.u * TW, cy = hole.v * TH, size = 0.45 + 0.55 * min(1, k * 2.5);
  pen.beginPath(); for (const [a, r] of hole.edge) pen.lineTo(cx + cos(a) * r * 58 * size, cy + sin(a) * r * 62 * size); pen.closePath(); pen.fill();
  for (const rip of hole.rips) { // each rip is a thin, crooked wedge
    const far = clamp(k * 1.25 - rip.late, 0, 1) * rip.long; if (far <= 0) continue;
    const left = [], right = [];
    for (let n = 0; n <= 14; n++) {
      const q = n / 14, d = q * far, wide = rip.wide * (1 - q * 0.75) * min(1, far / 60) + (n % 2) * 2.2, off = rip.bend[n] * q;
      const x = cx + cos(rip.a) * d - sin(rip.a) * off, y = cy + sin(rip.a) * d + cos(rip.a) * off;
      left.push([x - sin(rip.a) * wide, y + cos(rip.a) * wide]); right.unshift([x + sin(rip.a) * wide, y - cos(rip.a) * wide]);
    }
    pen.beginPath(); for (const [x, y] of left.concat(right)) pen.lineTo(x, y); pen.closePath(); pen.fill();
  }
  holes.needsUpdate = true;
  const px = pen.getImageData(0, 0, TW, TH).data; // the cloth is really cut there
  for (const l of links) if (!l.cut && px[(min(TH - 1, floor(l.v * TH)) * TW + floor(l.u * TW) % TW) * 4] < 128) l.cut = true;
}

const M = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), X = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
const anchors = Array.from({ length: CORDS }, () => new THREE.Vector3()), rim = Array.from({ length: CORDS }, (_, c) => id((c * SEG) / CORDS, RINGS) * 3);
let tied = true, ripped = 0, spare = 0, drift = 1, cordLen = [];
const hold = () => { frame.updateWorldMatrix(true, false); anchors.forEach((a, c) => a.set(...canopy.cordFrom(c)).applyMatrix4(frame.matrixWorld)); };

// side: which side the acorn came from; the torn cloth drifts to the other
export function start(side) {
  hold();
  for (let p = 0; p < CLOTH; p++) { M.fromArray(rest, p * 3).applyMatrix4(frame.matrixWorld).toArray(now, p * 3); }
  anchors.forEach((a, c) => {
    M.fromArray(now, rim[c]); cordLen[c] = M.distanceTo(a);
    for (let n = 0; n < KNOTS; n++) D.lerpVectors(a, M, (n + 1) / (KNOTS + 1)).toArray(now, (CLOTH + c * KNOTS + n) * 3);
  });
  old.set(now); gone.fill(0); for (const l of links) l.cut = false;
  const u = (PI / 2 - side * 0.35) / (PI * 2), v = 0.62;
  const rip = (a, longest, wide, late) => { let b = 0; return { a, long: longest, wide, late, bend: Array.from({ length: 15 }, () => (b += rand(-5, 5))) }; };
  hole = {
    u, v, edge: Array.from({ length: 22 }, (_, n) => [(n / 22) * PI * 2, n % 2 ? rand(0.6, 0.85) : rand(0.9, 1.2)]),
    rips: [rip(PI / 2 + rand(-0.15, 0.15), 175, 15, 0), rip(-PI / 2 + rand(-0.2, 0.2), 150, 10, 0.1), rip(rand(-0.3, 0.3), 120, 6, 0.2), rip(PI + rand(-0.3, 0.3), 105, 6, 0.25)],
  };
  for (let p = 0; p < CLOTH; p++) { const i = p ? (p - 1) % SEG : 0, j = p ? floor((p - 1) / SEG) + 1 : 0; near[p] = clamp(hypot((i / SEG - u) * TW, (j / RINGS - v) * TH) / 130, 0, 1); }
  Object.assign(torn, { on: true, t: 0, landed: 0 }); tied = true; ripped = 0; spare = 0; drift = -side; model.visible = true; fabric.opacity = cordMat.opacity = 1; fabric.alphaTest = 0.5;
  tear(0); draw();
}
export function stop() { torn.on = false; model.visible = false; }

function pull(a, b, len, wa, wb, slack) { // keep two points at most (or exactly) this far apart
  const x = now[b] - now[a], y = now[b + 1] - now[a + 1], z = now[b + 2] - now[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 0.001;
  if (slack && d <= len) return;
  const k = (d - len) / d / (wa + wb), ka = k * wa, kb = k * wb;
  now[a] += x * ka; now[a + 1] += y * ka; now[a + 2] += z * ka; now[b] -= x * kb; now[b + 1] -= y * kb; now[b + 2] -= z * kb;
}
function toAnchor(p, a, len) {
  const x = now[p] - a.x, y = now[p + 1] - a.y, z = now[p + 2] - a.z, d = Math.sqrt(x * x + y * y + z * z);
  if (d > len) { const k = len / d; now[p] = a.x + x * k; now[p + 1] = a.y + y * k; now[p + 2] = a.z + z * k; }
}

function tick(h, ground, pet) {
  const t = torn.t, full = clamp(1 - (t - 0.12) / 0.5, 0, 1); // how much air is still inside
  hold();
  const ax = anchors[0].x / 2 + anchors[CORDS >> 1].x / 2, falling = !torn.landed;
  let middle = 0; if (!falling) { for (let p = 0; p < CLOTH; p++) middle += now[p * 3]; middle /= CLOTH; }
  const spread = falling ? 0 : clamp(2 - torn.landed, 0, 1) * 9; // the heap slumps apart
  for (let p = 0, k = 0; p < COUNT; p++, k += 3) {
    const vx = (now[k] - old[k]) / h, vy = (now[k + 1] - old[k + 1]) / h, vz = (now[k + 2] - old[k + 2]) / h;
    const isCord = p >= CLOTH, drag = isCord ? 2 : 6.5, wave = t * 9 + now[k + 1] * 0.035;
    let fx = -drag * (vx - sin(wave + p * 0.011) * 75 - drift * (falling ? 25 : 70)), fy = -drag * vy - (isCord ? 700 : 760), fz = -drag * (vz - cos(wave * 0.8 + p * 0.017) * 60 + (falling ? 0 : 55));
    if (falling && !isCord) { fx -= (now[k] - ax) * 26; fz -= now[k + 2] * 26; } // without air it folds together
    if (spread && !isCord) fx += (now[k] - middle) * spread;
    old[k] = now[k]; old[k + 1] = now[k + 1]; old[k + 2] = now[k + 2];
    now[k] += (vx + fx * h) * h; now[k + 1] += (vy + fy * h) * h; now[k + 2] += (vz + fz * h) * h;
    if (full > 0 && !isCord) { // still partly blown up, but not around the hole
      const s = full * (0.25 + 0.75 * near[p]) * 0.5; M.fromArray(rest, k).applyMatrix4(frame.matrixWorld);
      now[k] += (M.x - now[k]) * s; now[k + 1] += (M.y - now[k + 1]) * s; now[k + 2] += (M.z - now[k + 2]) * s;
    }
  }
  for (let n = 0; n < 6; n++) {
    for (const l of links) if (!l.cut) pull(l.a, l.b, l.len, 1, 1, false);
    for (let c = 0; c < CORDS; c++) {
      const first = (CLOTH + c * KNOTS) * 3, part = cordLen[c] / (KNOTS + 1);
      if (tied) { toAnchor(first, anchors[c], part); toAnchor(rim[c], anchors[c], cordLen[c]); }
      for (let i = 1; i < KNOTS; i++) pull(first + (i - 1) * 3, first + i * 3, part, 1, 1, true);
      pull(first + (KNOTS - 1) * 3, rim[c], part, 1, 0.3, true);
    }
  }
  if (tied) for (let p = 0; p < CLOTH; p++) { // cloth hardly stretches: no point gets further away than its cord and panel allow
    const j = p ? floor((p - 1) / SEG) + 1 : 0, c = p ? Math.round((((p - 1) % SEG) / SEG) * CORDS) % CORDS : 0;
    toAnchor(p * 3, anchors[c], cordLen[c] + ((RINGS - j) / RINGS) * 104);
  }
  for (let p = 0, k = 0; p < COUNT; p++, k += 3) {
    if (p < CLOTH && pet) { // slides off the pet, never through it
      const x = now[k] - pet.x, y = now[k + 1] - pet.y, z = now[k + 2] + 4, d = Math.sqrt(x * x + y * y + z * z) || 1;
      if (d < 43) { const s = 43 / d; now[k] = pet.x + x * s; now[k + 1] = pet.y + y * s; now[k + 2] = z * s - 4 - (43 - d) * 0.4; }
    }
    const low = ground + bump[p];
    if (now[k + 1] < low) { now[k + 1] = low; old[k + 1] = low; old[k] += (now[k] - old[k]) * 0.35; old[k + 2] += (now[k + 2] - old[k + 2]) * 0.35; }
    if (now[k + 2] > 26) now[k + 2] = 26;
  }
}

function draw() {
  const a = points.array; for (let v = 0; v < vertex.length; v++) { const p = vertex[v] * 3; a[v * 3] = now[p]; a[v * 3 + 1] = now[p + 1]; a[v * 3 + 2] = now[p + 2]; }
  Object.assign(reach, { l: 1e9, r: -1e9, low: 1e9, top: -1e9 });
  for (let k = 0; k < now.length; k += 3) { reach.l = min(reach.l, now[k]); reach.r = max(reach.r, now[k]); reach.low = min(reach.low, now[k + 1]); reach.top = max(reach.top, now[k + 1]); }
  let used = 0; // leave out cloth that has been ripped apart
  for (let f = 0; f < faces.length; f += 3) {
    if (gone[f / 3]) continue;
    const p = vertex[faces[f]] * 3, q = vertex[faces[f + 1]] * 3, r = vertex[faces[f + 2]] * 3;
    if (ripped > 0.2 && (far2(now, p, q) > size[f] || far2(now, q, r) > size[f + 1] || far2(now, r, p) > size[f + 2])) { gone[f / 3] = 1; continue; }
    shown.array[used++] = faces[f]; shown.array[used++] = faces[f + 1]; shown.array[used++] = faces[f + 2];
  }
  geometry.setDrawRange(0, used); shown.array.fill(0, used); shown.needsUpdate = true;
  points.needsUpdate = true; geometry.computeVertexNormals();
  const n = geometry.attributes.normal; // no visible seam where the cloth meets itself
  for (let j = 1; j <= RINGS; j++) { const v = j * (SEG + 1), w = v + SEG; M.fromBufferAttribute(n, v).add(D.fromBufferAttribute(n, w)).normalize(); n.setXYZ(v, M.x, M.y, M.z); n.setXYZ(w, M.x, M.y, M.z); }
  knob.position.fromArray(now, 0);
  for (let c = 0, m = 0; c < CORDS; c++) for (let i = 0; i <= KNOTS; i++, m++) {
    const first = (CLOTH + c * KNOTS) * 3;
    if (i === 0) { if (tied) M.copy(anchors[c]); else M.fromArray(now, first); } else M.fromArray(now, first + (i - 1) * 3);
    D.fromArray(now, i === KNOTS ? rim[c] : first + i * 3).sub(M); const len = D.length() || 0.01;
    ONE.set(1, len, 1); X.compose(M.addScaledVector(D, 0.5), Q.setFromUnitVectors(UP, D.divideScalar(len)), ONE); cords.setMatrixAt(m, X);
  }
  cords.instanceMatrix.needsUpdate = true;
}

// ground: height of the floor; pet: its middle, or null; down: is it on the floor yet?
export function step(dt, ground, pet, down) {
  if (!torn.on) return;
  spare = min(spare + dt, 0.1); let moved = false;
  while (spare >= 1 / 60) {
    spare -= 1 / 60; torn.t += 1 / 60;
    if (down || torn.t > 6) torn.landed += 1 / 60;
    if (ripped < 1) { ripped = min(1, torn.t / 0.38); tear(ripped); }
    if (torn.landed > 1.3) tied = false; // the pet slips out of the straps
    if (torn.landed < 4) { tick(1 / 60, ground, torn.landed < 3 ? pet : null); moved = true; } // then it lies still
    const see = clamp((6.2 - torn.landed) / 1.2, 0, 1); fabric.opacity = cordMat.opacity = see; fabric.alphaTest = 0.5 * max(see, 0.02); knob.visible = see > 0.5;
    if (see <= 0) { stop(); return; }
  }
  if (moved) draw();
}
