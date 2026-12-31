// The 3D pet: model and animation. app.js decides where it goes and what it does.
// One 3D unit is one screen pixel; the floor is y = 0 and the character faces +z (towards you).
import * as THREE from 'three';
import flagPicture from './flag.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ===== Colours: change these to restyle the pet =====
const C = {
  body: '#22d6c3', shade: '#0b7f8c', limbs: '#12a99f', eye: '#ffffff', pupil: '#1d1d2b',
  cheek: '#ff7da3', antenna: '#8b9bc0', tip: '#ffcb3d', pack: '#ff7a52', strap: '#8a3a26',
  cord: '#5c5c66',
};
export const PIVOT = 38;      // height of the body's middle; it turns around this point (app.js uses it too)
const GORES = 10;      // parachute panels
const { PI, sin, cos, abs, max, min } = Math;

// ---------- model helpers ----------
export const vinyl = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25, ...o });
export const sphere = new THREE.SphereGeometry(1, 24, 18); // round enough at the size they have on the screen
export function add(parent, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}
// Joins parts that never move on their own into one mesh, so there is far less to draw. keep: parts that do move.
export function bake(parent, ...keep) {
  const sets = new Map();
  for (const m of [...parent.children]) {
    if (keep.includes(m)) continue;
    const q = m.material;
    if (!m.isMesh) { bake(m, ...keep); continue; }
    if (m.children.length || q.map || q.transparent || q.vertexColors || (q.emissive && q.emissive.getHex())) continue;
    const key = [q.type, q.roughness, q.metalness, q.clearcoat, q.clearcoatRoughness, q.sheen, q.side].join();
    if (!sets.has(key)) sets.set(key, []); sets.get(key).push(m);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const pos = [], nor = [], col = [], idx = [], v = new THREE.Vector3(), turned = new THREE.Matrix3();
    for (const m of list) {
      m.updateMatrix(); turned.getNormalMatrix(m.matrix);
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, c = m.material.color, from = pos.length / 3;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyNormalMatrix(turned); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
      if (m.geometry.index) for (const i of m.geometry.index.array) idx.push(from + i); else for (let i = 0; i < p.count; i++) idx.push(from + i);
      parent.remove(m);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
    g.setIndex(idx); const mat = list[0].material.clone(); mat.vertexColors = true; mat.color.set('#ffffff'); parent.add(new THREE.Mesh(g, mat));
  }
}
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// swing (hangs from the parachute) > roll (feet to floor or wall) > yaw (which way it faces) > squash > body
const SWING_Y = 190;
export const root = new THREE.Group();
const swing = group(root, 0, SWING_Y);
const roll = group(swing, 0, PIVOT - SWING_Y);
const yaw = group(roll);
const squash = group(yaw, 0, -PIVOT);
export const body = group(squash);
export const saddle = group(body, 0, 63.5, -1); // the cat rides here

// ---------- body ----------
const bodyGeo = new RoundedBoxGeometry(64, 50, 48, 8, 21);
{ // lighter on top, darker underneath
  const p = bodyGeo.attributes.position, col = [], a = new THREE.Color(C.body), b = new THREE.Color(C.shade), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.copy(b).lerp(a, THREE.MathUtils.smoothstep(p.getY(i), -24, 6)); col.push(c.r, c.g, c.b); }
  bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
}
add(body, bodyGeo, vinyl('#ffffff', { vertexColors: true }), 0, 40);

const dark = vinyl(C.pupil, { roughness: 0.15, clearcoat: 1 });
const eyes = [-13, 13].map((x) => {
  const g = group(body, x, 45, 21.5);
  add(g, sphere, vinyl(C.eye, { roughness: 0.2 }), 0, 0, 0, 8.5, 9.5, 4.5);
  const pupil = group(g, 0, 0, 3.4);
  add(pupil, sphere, dark, 0, 0, 0, 5, 5.8, 2.2);
  add(pupil, sphere, new THREE.MeshBasicMaterial({ color: '#fff' }), -1.6, 2.2, 1.9, 1.6);
  return { g, pupil };
});
for (const x of [-23.5, 23.5]) add(body, sphere, vinyl(C.cheek, { roughness: 0.7, clearcoat: 0 }), x, 33.5, 19, 5, 3.4, 2.4).rotation.y = x > 0 ? 0.6 : -0.6;
const smile = add(body, new THREE.TorusGeometry(5, 1.3, 10, 24, PI), dark, 0, 34.5, 23.6);
smile.rotation.z = PI;
// round glasses: on while the day is being logged
const GLASSES_Y = 45, glasses = group(body, 0, GLASSES_Y, 27); glasses.visible = false;
{
  const m = vinyl('#7a3b2e', { roughness: 0.25 }), glass = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.16, depthWrite: false });
  for (const x of [-13, 13]) { add(glasses, new THREE.TorusGeometry(11, 1.35, 10, 36), m, x, 0, 0); add(glasses, new THREE.CircleGeometry(10.8, 32), glass, x, 0, 0.4); }
  add(glasses, new THREE.TorusGeometry(2.6, 1.2, 8, 16, PI), m, 0, 0.5, 0.2);
  for (const s of [-1, 1]) add(glasses, new RoundedBoxGeometry(11, 2.2, 1.8, 2, 0.8), m, s * 27.5, 1.5, -4.2).rotation.y = s * 0.85;
}
const gasp = add(body, sphere, vinyl('#7d2440', { roughness: 0.4 }), 0, 31, 23.4, 4.4, 5.4, 1.6);

// antenna with a springy glowing tip
const antenna = group(body, 0, 63);
add(antenna, new THREE.CylinderGeometry(1.4, 2, 13, 12), vinyl(C.antenna), 0, 6);
add(antenna, sphere, vinyl(C.tip, { emissive: C.tip, emissiveIntensity: 0.35 }), 0, 15, 0, 5.2);

// arms and legs swing from the shoulder / hip
const limbMat = vinyl(C.limbs);
const arms = [-1, 1].map((s) => {
  const g = group(body, s * 30, 39, 3);
  add(g, new THREE.CapsuleGeometry(4.6, 9, 6, 16), limbMat, 0, -6);
  add(g, sphere, vinyl(C.body), 0, -13, 0, 5.6);
  return g;
});
const legs = [-1, 1].map((s) => {
  const g = group(body, s * 14, 19);
  add(g, new THREE.CapsuleGeometry(5.6, 7, 6, 16), limbMat, 0, -7);
  add(g, sphere, limbMat, 0, -14.6, 3.5, 8, 4.6, 10.5);
  return g;
});

// climbing arms and legs, with elbows and knees. They replace the simple ones while on a wall.
export const WALL = 31;       // from the middle of the body to the wall
const STRIDE = 46, GRIP = 0.6; // height gained per full left-right cycle; part of it that a hand or foot stays put
const rod = new THREE.CylinderGeometry(1, 1, 1, 16);
const climbers = [-1, 1].flatMap((s) => [
  { s, arm: true, from: new THREE.Vector3(s * 27, 36, 8), bend: new THREE.Vector3(s * 0.5, -1, -0.5), len: 20, thick: 4.6, top: 67, side: 25, phase: s > 0 ? 0 : 0.5 },
  { s, arm: false, from: new THREE.Vector3(s * 14, 20, 8), bend: new THREE.Vector3(s, 0.7, -0.1), len: 18, thick: 5.4, top: 17, side: 19, phase: s > 0 ? 0.5 : 0 }, // opposite foot moves with each hand
]).map((c) => {
  const g = group(body); g.visible = false;
  const part = (mat, r) => add(g, sphere, mat, 0, 0, 0, r);
  return { ...c, g, upper: add(g, rod, limbMat), lower: add(g, rod, limbMat), root: part(limbMat, c.thick), joint: part(limbMat, c.thick), end: add(g, sphere, c.arm ? vinyl(C.body) : limbMat, 0, 0, 0, ...(c.arm ? [5.6, 6.4, 4] : [6.4, 5, 8])) };
});
// a clipboard and pencil for taking notes about your work
const board = group(body, 2, 16.5, 33); board.rotation.x = -0.5; board.scale.setScalar(0.8); board.visible = false;
add(board, new RoundedBoxGeometry(35, 25, 2, 3, 0.9), vinyl('#b9793f', { roughness: 0.6 }), 0, 0, -1.2);
add(board, new THREE.PlaneGeometry(31, 20), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), 0, -1.2, 0.1);
add(board, new RoundedBoxGeometry(11, 3.6, 2.4, 2, 0.9), vinyl('#f4845f'), 0, 11, 0);
const LINES = 4, notes = Array.from({ length: LINES }, (_, i) => { const m = add(board, new THREE.PlaneGeometry(1, 1.5), new THREE.MeshBasicMaterial({ color: i % 2 ? '#f4845f' : '#14857b' }), 0, 5.6 - i * 4.3, 0.4); return m; });
const pencil = group(board); pencil.rotation.set(0.5, 0, -0.5);
add(pencil, new THREE.CylinderGeometry(1.5, 1.5, 17, 8), vinyl('#ffc21f'), 0, 11.5); add(pencil, new THREE.ConeGeometry(1.5, 3.4, 8), vinyl('#3a2a20'), 0, 1.7).rotation.x = PI; add(pencil, sphere, vinyl('#ff8fab'), 0, 20.5, 0, 1.8);
const W1 = { x: 0, line: 0 };
function writePose(dt) { // each key you press adds a little to the notes
  if (look.jot > 0) { W1.x += dt * 30; if (W1.x > 27) { W1.x = 0; W1.line = (W1.line + 1) % LINES; } }
  look.jot = max(0, look.jot - dt * 4);
  notes.forEach((m, i) => { const w = i < W1.line ? 27 - (i * 7) % 9 : i === W1.line ? max(0.1, W1.x) : 0.1; m.scale.x = w; m.position.x = -13.5 + w / 2; m.visible = w > 0.2; });
  pencil.position.set(-13.5 + W1.x, 5.6 - W1.line * 4.3 + sin(t * 34) * 1.1 * min(1, look.jot * 2), 0.6);
  body.updateWorldMatrix(true, true);
  cords.forEach((m, i) => { const x = i ? 14 : -14; board.localToWorld(v1.set(x, 11, 0)); bone(m, body.worldToLocal(v1), v3.set(x * 1.35, 47, 22), 0.8); });
  for (const c of climbers.filter((q) => q.arm)) { // left hand holds the clipboard, right hand the pencil
    if (mode === 'hanging') { if (c.s === dir) { gripWall(c); continue; } pencil.localToWorld(v1.set(1, 7, 0)); reachFor(c, body.worldToLocal(v1)); continue; } // one hand on the wall, the other writes
    const target = c.s < 0 ? v1.set(-19, -3, 1) : v1.set(1, 7, 0);
    (c.s < 0 ? board : pencil).localToWorld(target); reachFor(c, body.worldToLocal(target));
  }
}
// hanging: the clipboard is on a strap around the neck
const cords = [0, 1].map(() => { const m = add(body, rod, vinyl('#7a2f1d', { roughness: 0.7 })); m.visible = false; return m; });
function gripWall(c) { swing.localToWorld(v1.set(dir * (WALL - 3), 88 - SWING_Y, 9)); reachFor(c, body.worldToLocal(v1)); }
function reachFor(c, target) { // bend the arm so the hand gets there
    const L = 27, line = v2.subVectors(target, c.from), d = min(line.length(), L * 1.98); line.normalize();
    target.copy(c.from).addScaledVector(line, d);
    const out = v3.set(c.s * 0.7, -1.6, 0); out.addScaledVector(line, -out.dot(line)).normalize();
    c.joint.position.copy(c.from).addScaledVector(line, d / 2).addScaledVector(out, Math.sqrt(max(0, L * L - d * d / 4)));
    c.root.position.copy(c.from); c.end.position.copy(target);
    bone(c.upper, c.from, c.joint.position, c.thick); bone(c.lower, c.joint.position, target, c.thick * 0.92);
}
// a magnifying glass for following your mouse; the eye behind it looks bigger
const lens = group(body, 13, 45, 37); lens.visible = false;
add(lens, new THREE.TorusGeometry(12.5, 1.9, 12, 40), vinyl('#ffc21f'), 0, 0, 0);
add(lens, new THREE.CircleGeometry(12, 36), new THREE.MeshBasicMaterial({ color: '#d8f3ff', transparent: true, opacity: 0.2, depthWrite: false }), 0, 0, 0.2);
add(lens, new THREE.PlaneGeometry(2.6, 9), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }), -6, 4.5, 0.5).rotation.z = -0.65;
const grip = group(lens, 8.8, -8.8, 0); grip.rotation.z = PI / 4;
add(grip, new THREE.CapsuleGeometry(2.3, 12, 6, 14), vinyl('#b9793f', { roughness: 0.6 }), 0, -8);
function lensPose(dt) {
  if (abs(S.lx) > 0.25) S.side = S.lx > 0 ? 1 : -1; // in front of the eye on the mouse's side
  const hand = mode === 'hanging' ? -dir : 1; grip.position.x = hand * 8.8; grip.rotation.z = hand * PI / 4; lens.scale.setScalar(1 + look.alert * 0.22); // a click makes it pop
  lens.position.x = ease(lens.position.x, (S.side || 1) * 13 + S.lx * 2, 9, dt); lens.position.y = 45 + S.ly * 2.5 + sin(t * 3) * 0.7;
  body.updateWorldMatrix(true, true);
  if (mode === 'hanging') gripWall(climbers.find((q) => q.arm && q.s === dir));
  const c = climbers.find((q) => q.arm && q.s === hand); reachFor(c, body.worldToLocal(grip.localToWorld(v1.set(0, -11, 0))));
}
const UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
function bone(m, a, b, r) { v4.subVectors(b, a); m.scale.set(r, v4.length(), r); m.position.copy(a).addScaledVector(v4, 0.5); m.quaternion.setFromUnitVectors(UP, v4.normalize()); }
function climbPose(height) {
  body.updateWorldMatrix(true, false);
  for (const c of climbers) {
    // a gripping hand stays at one spot on the wall while the body rises past it; then it lets go and reaches up
    const p = ((height / STRIDE + c.phase) % 1 + 1) % 1, k = max(0, (p - GRIP) / (1 - GRIP)), e = k * k * (3 - 2 * k);
    const up = k ? c.top - GRIP * STRIDE * (1 - e) : c.top - p * STRIDE, off = sin(k * PI) * (c.arm ? 9 : 6);
    const target = v1.set(dir * (WALL - (c.arm ? 4 : 6.5) - off), up - PIVOT, -dir * c.s * c.side);
    roll.localToWorld(target); body.worldToLocal(target);
    const line = v2.subVectors(target, c.from), d = min(line.length(), c.len * 1.98); line.normalize();
    target.copy(c.from).addScaledVector(line, d);
    const out = v3.copy(c.bend).addScaledVector(line, -c.bend.dot(line)).normalize();
    c.joint.position.copy(c.from).addScaledVector(line, d / 2).addScaledVector(out, Math.sqrt(max(0, c.len * c.len - d * d / 4)));
    c.root.position.copy(c.from); c.end.position.copy(target);
    bone(c.upper, c.from, c.joint.position, c.thick); bone(c.lower, c.joint.position, target, c.thick * 0.92);
  }
}

// parachute pack and straps
add(body, new RoundedBoxGeometry(36, 32, 15, 6, 6), vinyl(C.pack, { roughness: 0.65, clearcoat: 0.1 }), 0, 41, -29);
add(body, new RoundedBoxGeometry(27, 11, 4, 4, 2), vinyl(C.strap, { roughness: 0.7, clearcoat: 0 }), 0, 35, -37);
for (const x of [-19, 19]) {
  const strap = add(body, new THREE.TorusGeometry(25.4, 1.9, 8, 40, PI * 1.02), vinyl(C.strap, { roughness: 0.7, clearcoat: 0 }), x, 40, -1);
  strap.rotation.y = PI / 2; strap.scale.set(0.99, 1.0, 1);
}

// ---------- parachute ----------
const CHUTE_Y = 62; // where the cords meet, above the pack
const chute = group(roll, 0, CHUTE_Y - PIVOT, -4);
export const frame = group(roll, 0, CHUTE_Y - PIVOT, -4); // the same place, but it never folds away
export const CORDS = GORES, canopy = {}; // torn3d.js makes the torn parachute from these
const RIM_R = 70, RIM_Y = 66, DOME = 58;
{
  // The flag is printed on the canopy as seen from the front. DISC is how wide its red circle is.
  const DISC = 46, FLAG_H = DISC * 1.5, FLAG_W = FLAG_H / 0.6, MID_Y = RIM_Y + DOME * 0.52;
  const flag = new THREE.TextureLoader().load(flagPicture);
  flag.colorSpace = THREE.SRGBColorSpace; flag.anisotropy = 8; // past its edges the flag's green simply continues
  const seg = GORES * 8, rings = 20, pos = [], col = [], uv = [], idx = [];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
    const ang = (i / seg) * PI * 2, t = j / rings, puff = abs(sin((i / 8) * PI)); // each panel bulges between its cords
    const r = RIM_R * sin(t * PI * 0.5) * (1 + 0.05 * puff * t), x = cos(ang) * r, y = RIM_Y + DOME * cos(t * PI * 0.5) + puff * t * 5;
    pos.push(x, y, sin(ang) * r);
    uv.push(0.45 + x / FLAG_W, 0.5 + (y - sin(ang) * r * 0.131 - (MID_Y - RIM_R * 0.105)) / FLAG_H); // the circle's middle is 45% along the flag; 0.131 allows for the camera looking slightly down
    const seam = i % 8 ? 1 : 0.72; col.push(seam, seam, seam);
    if (j < rings && i < seg) { const k = j * (seg + 1) + i, n = k + seg + 1; idx.push(k, k + 1, n + 1, k, n + 1, n); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const cloth = add(chute, g, new THREE.MeshStandardMaterial({ map: flag, color: '#cfcfcf', vertexColors: true, roughness: 0.9, envMapIntensity: 0.7, side: THREE.DoubleSide }));
  const knob = add(chute, sphere, vinyl(C.tip), 0, RIM_Y + DOME, 0, 4, 2.6, 4);
  const cordMat = new THREE.MeshStandardMaterial({ color: C.cord, roughness: 0.8 }), up = new THREE.Vector3(0, 1, 0);
  const cordFrom = (i) => [cos((i / GORES) * PI * 2) >= 0 ? 17 : -17, -6, -10];
  const nz = g.attributes.normal, mid = 12 * (seg + 1) + seg / 4; // does the front of the cloth face outwards?
  Object.assign(canopy, { geometry: g, material: cloth.material, knob, cord: cordMat, seg, rings, cordFrom, outside: nz.getZ(mid) });
  for (let i = 0; i < GORES; i++) {
    const ang = (i / GORES) * PI * 2;
    const from = new THREE.Vector3(...cordFrom(i)), to = new THREE.Vector3(cos(ang) * RIM_R, RIM_Y, sin(ang) * RIM_R);
    const d = to.clone().sub(from), m = add(chute, new THREE.CylinderGeometry(0.55, 0.55, d.length(), 5), cordMat);
    m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize());
  }
}

// ---------- soft shadow on the floor ----------
export const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  for (const [at, dark] of [[0, 0.5], [0.35, 0.36], [0.7, 0.1], [1, 0]]) g.addColorStop(at, `rgba(18,28,64,${dark})`); // a cool, soft edge
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const shadow = add(root, new THREE.PlaneGeometry(92, 78), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 0, 0.3, 2);
shadow.rotation.x = -PI / 2;

// ============================================================
//  Animation
// ============================================================
let mode = 'idle', dir = 1, t = 0, since = 0, stride = 0, blinkAt = 2;
export const look = { x: 0, y: 0, turn: 0.4, carrying: false, lean: 0, height: 0, glasses: false, jot: 0, alert: 0, focus: 0, tickle: 0, talk: 0, salute: 0, tool: 'notes' }; // gaze -1..1, how far to turn, cat on head, sideways speed
export const S = { roll: 0, yaw: 0, tilt: 0, open: 0, openV: 0, sq: 1, sqV: 0, hop: 0, ant: 0, antV: 0, lx: 0, ly: 0, swing: 0, shadow: 0 };
export const ease = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));

export function setMode(m, d) {
  if (m === mode && (!d || d === dir)) return;
  mode = m; dir = d || dir; since = 0;
  if (S.roll > PI) S.roll -= 2 * PI;   // after a flip, "once round" is upright again
  if (S.roll < -PI) S.roll += 2 * PI;
  if (m === 'landing') S.sqV = -7;
  if (m === 'happy') S.sqV = 4;
  if (m === 'alert') { S.sqV = 5; S.antV += 9; }
  if (m === 'hanging' || m === 'hovering') { S.sqV = 4; S.antV += dir * 8; S.jolt = 1; }
  if (m === 'falling') { S.openV = 3; S.antV += 6; }
}

export function step(dt) {
  t += dt; since += dt;
  const onWall = mode === 'climbing' || mode === 'perched';
  const moving = mode === 'walking' || mode === 'scurrying';
  const hanging = mode === 'hanging', hovering = mode === 'hovering', still = hanging || hovering, chuteUp = mode === 'falling' || hovering; // busy with you, high above the floor
  S.jolt = max(0, (S.jolt || 0) - dt * 0.9);
  const air = still || ['falling', 'dropping', 'jumping', 'dragging'].includes(mode);

  // facing and rolling: feet to the wall when climbing, a full backflip when leaping off
  const yawTo = onWall ? dir * 1.17 : moving ? dir * 1.0 : mode === 'patting' ? dir * 0.9 : mode === 'falling' ? sin(t * 0.9) * 0.45 : hanging ? -dir * 0.12 + S.lx * 0.5 : S.lx * look.turn;
  S.yaw = ease(S.yaw, yawTo, 8, dt);
  const rollTo = mode === 'jumping' ? dir * PI * 2 : mode === 'dragging' ? sin(t * 9) * 0.12 : mode === 'dizzy' ? sin(t * 5) * 0.1 : hanging ? sin(t * 2.1) * 0.045 + sin(t * 9) * 0.16 * S.jolt : 0;
  S.roll = ease(S.roll, rollTo, mode === 'jumping' ? 6 : 10, dt);
  S.swing = ease(S.swing, mode === 'falling' ? cos(t * 2) * 0.09 - look.lean * 0.12 : hovering ? sin(t * 1.3) * 0.055 : 0, 5, dt);

  // parachute opens with a bounce, folds away quickly
  const k = chuteUp ? 130 : 260, damp = chuteUp ? 11 : 32;
  S.openV += ((chuteUp ? 1 : 0) - S.open) * k * dt - S.openV * damp * dt;
  S.open = max(0, S.open + S.openV * dt);
  chute.visible = S.open > 0.02;
  const flap = 1 + sin(t * 7) * 0.012;
  chute.scale.set(max(S.open, 0.01) * flap, max(0.01, S.open * (0.55 + 0.45 * S.open)) / flap, max(S.open, 0.01) * flap);

  // squash and stretch
  S.sqV += (1 - S.sq) * 260 * dt - S.sqV * 13 * dt;
  S.sq = min(1.25, max(0.7, S.sq + S.sqV * dt));
  const asleep = mode === 'sleeping';
  const breathe = asleep ? sin(t * 1.6) * 0.035 - 0.1 : mode === 'idle' ? sin(t * 2.4) * 0.014 : 0, sy = S.sq + breathe;
  squash.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));

  // walking: legs and arms swing, body bobs and leans
  stride += dt * (mode === 'walking' ? 11.5 : 19);
  const s = moving ? sin(stride) : 0, amp = mode === 'walking' ? 0.6 : 0.95;
  const hop = mode === 'alert' ? sin(min(1, since / 0.3) * PI) * 13 : mode === 'happy' ? abs(sin(min(since, 0.9) / 0.45 * PI)) * 16 : moving ? abs(cos(stride)) * 2.2 : 0;
  S.hop = ease(S.hop, hop, 40, dt);
  body.position.y = S.hop; body.position.x = ease(body.position.x, hanging ? -dir * 9 : 0, 9, dt);
  body.rotation.x = ease(body.rotation.x, mode === 'scurrying' ? 0.2 : onWall ? -0.1 : mode === 'jumping' ? -0.25 : asleep ? 0.16 : mode === 'patting' ? 0.22 : moving ? 0.08 : mode === 'tracking' ? 0.05 - S.ly * 0.14 : 0, 8, dt);
  look.tickle = max(0, look.tickle - dt * 0.9); const giggle = min(1, look.tickle * 1.6) * (onWall ? 0.4 : 1); // you rub it with the mouse
  body.rotation.z = ease(body.rotation.z, giggle > 0.05 ? sin(t * 24) * 0.085 * giggle : moving ? sin(stride) * 0.075 : onWall ? sin((look.height / STRIDE) * PI * 2) * 0.075 : 0, 14, dt); // weight shifts to the gripping side
  legs.forEach((l, i) => {
    const side = i ? 1 : -1;
    const to = moving ? s * side * amp : mode === 'falling' ? 0.25 + sin(t * 3 + i) * 0.2 : still ? sin(t * 3.2 + i * PI) * (0.3 + S.jolt * 0.5) - 0.12 : mode === 'dragging' ? sin(t * 16 + i * PI) * 0.6 : mode === 'jumping' ? -0.8 : asleep ? -1.2 : 0;
    l.rotation.x = ease(l.rotation.x, to, 22, dt);
    l.rotation.z = ease(l.rotation.z, air ? side * 0.18 : 0, 10, dt);
    const lift = moving ? max(0, -cos(stride) * side) : 0; // the leg that swings forward leaves the floor
    l.scale.y = ease(l.scale.y, 1 - lift * 0.24, 26, dt); l.position.y = 19 + lift * 1.2;
  });
  look.salute = max(0, look.salute - dt * 0.75); const salute = look.salute > 0.12 && (mode === 'idle' || mode === 'walking'); // for the boss
  arms.forEach((a, i) => {
    const side = i ? 1 : -1;
    // arms: up on the cords, reaching while climbing, waving when happy
    const up = mode === 'falling' || mode === 'holding' ? 2.55 : mode === 'dragging' ? 2.2 + sin(t * 18 + i * 2) * 0.4 : mode === 'happy' ? 2.3 + sin(t * 20) * 0.35 : mode === 'jumping' ? 1.7 : mode === 'alert' ? 1.5 : 0.35;
    const reach = mode === 'patting' && i ? -1.25 + sin(t * 9) * 0.3 : 0;
    const hi = salute && i; // the hand goes to the brow
    a.rotation.z = ease(a.rotation.z, hi ? 2.95 : side * up, 14, dt); a.position.z = ease(a.position.z, hi ? 17 : 3, 16, dt);
    a.rotation.x = ease(a.rotation.x, hi ? -0.35 : moving ? -s * side * amp : reach, 20, dt);
  });

  // springy antenna follows the body's movement
  const push = moving ? sin(stride * 2) * 9 : mode === 'dragging' ? sin(t * 11) * 16 : mode === 'falling' ? cos(t * 2) * 5 : 0;
  S.antV += (-S.ant * 90 + push) * dt - S.antV * 5 * dt;
  S.ant += S.antV * dt;
  S.bend = ease(S.bend || 0, look.carrying ? 1.2 : 0, 10, dt); // make room for the cat
  antenna.rotation.z = S.ant + S.bend - (S.fo || 0) * S.lx * 0.35; antenna.rotation.x = S.ant * 0.5;

  // face: eyes follow the mouse, blink, react
  S.fo = ease(S.fo || 0, look.focus, 9, dt); S.lx = ease(S.lx, look.x, 7 + S.fo * 8, dt); S.ly = ease(S.ly, look.y, 7 + S.fo * 8, dt);
  const noting = mode === 'noting' || (still && look.tool !== 'lens'), tracking = mode === 'tracking' || (still && look.tool === 'lens');
  const freeLook = !moving && !onWall && mode !== 'dragging';
  if (t > blinkAt + 0.14) blinkAt = t + 2.2 + Math.random() * 3;
  const blink = asleep ? 0.08 : giggle > 0.35 && mode !== 'dragging' ? 0.3 : t > blinkAt && mode !== 'dragging' ? 0.12 : 1, wide = (mode === 'dragging' || mode === 'jumping' ? 1.15 : mode === 'alert' ? 1.25 : 1) + look.alert * 0.22 + look.focus * 0.07; look.alert = max(0, look.alert - dt * 2.2); // a click makes it look up
  for (const { g, pupil } of eyes) {
    const big = tracking ? 1 + 0.32 * max(0, 1 - abs(lens.position.x - g.position.x) / 13) : 1;
    g.scale.y = ease(g.scale.y, blink * wide * big, 45, dt); g.scale.x = ease(g.scale.x, wide * big, 20, dt);
    pupil.position.x = ease(pupil.position.x, freeLook ? S.lx * 2.8 : 0, 14, dt);
    pupil.position.y = ease(pupil.position.y, mode === 'dragging' || mode === 'climbing' ? 2.8 : freeLook ? S.ly * 3 : 0, 14, dt);
  }
  if (mode === 'dizzy') for (const { pupil } of eyes) { pupil.position.x = cos(t * 10) * 2.8; pupil.position.y = sin(t * 10) * 2.8; }
  const shocked = ['dragging', 'dropping', 'dizzy', 'alert'].includes(mode), talk = shocked ? 0 : look.talk;
  gasp.visible = shocked || talk > 0.3; smile.visible = !gasp.visible; gasp.scale.set(talk ? 4 : 4.4, talk ? 1.6 + talk * 2.6 : 5.4, 1.6);
  const grin = ['falling', 'happy', 'perched', 'jumping', 'patting', 'holding', 'noting', 'tracking', 'hanging', 'hovering'].includes(mode) || giggle > 0.2 ? 1.45 : 1;
  smile.scale.set(ease(smile.scale.x, grin, 10, dt), ease(smile.scale.y, grin, 10, dt), 1);

  swing.rotation.z = S.swing; roll.rotation.z = S.roll; yaw.rotation.y = S.yaw;
  for (const l of legs) l.visible = !onWall; arms.forEach((a, i) => { a.visible = !onWall && !noting && !(tracking && (i || hanging)); });
  for (const c of climbers) c.g.visible = onWall || (noting && c.arm) || (tracking && c.arm && (c.s > 0 || hanging));
  board.visible = noting; S.pop = max(0, (S.pop || 0) - dt * 3); board.scale.setScalar(0.8 * (1 + sin(S.pop * PI) * 0.3)); lens.visible = tracking; for (const m of cords) m.visible = noting && still; S.gl = ease(S.gl || 0, look.glasses ? 1 : 0, 12, dt); glasses.visible = S.gl > 0.03; glasses.scale.setScalar(max(0.01, S.gl)); glasses.position.y = GLASSES_Y + (1 - S.gl) * 22 + look.alert * 1.5;
  if (onWall) climbPose(look.height); else if (noting) writePose(dt); else if (tracking) lensPose(dt);
  S.shadow = ease(S.shadow, air || onWall ? 0 : 1 - S.hop / 40, 14, dt);
  shadow.material.opacity = S.shadow; shadow.visible = S.shadow > 0.02;
}
bake(root, smile, gasp, ...climbers.map((c) => c.g), ...cords, ...notes);
