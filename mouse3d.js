// The 3D mouse the cat loves to chase. app.js decides where it goes and how fast; this file makes it move like a real one.
// Its back is one soft skin that bends along five points, from the rump to the neck. The legs have knees and elbows, and a paw on the floor stays where it is.
import * as THREE from 'three';
import { vinyl, sphere, add, group, ease, shadowTex, bake } from './pet3d.js';

// ===== Colours =====
const C = { back: '#8b7c73', fur: '#ab9b8f', belly: '#f4ece1', ear: '#f2aaa6', paw: '#f3b3aa', tail: '#dc9f98', nose: '#ee7d88', eye: '#15110f', whisker: '#6d625c', cheese: '#ffc93c' };
// ===== How it goes. stride: length of a full step, duty: how long a paw stays down, late: when each paw starts (back left, back right, front left, front right) =====
const GAIT = {
  walk: { stride: 23, duty: 0.66, late: [0, 0.5, 0.25, 0.75], lift: 2.6 },
  trot: { stride: 40, duty: 0.46, late: [0, 0.5, 0.5, 0], lift: 3.6 },
  run: { stride: 66, duty: 0.3, late: [0, 0.07, 0.46, 0.56], lift: 5.5 }, // back legs push together, then it lands on the front ones
  tip: { stride: 15, duty: 0.58, late: [0, 0.5], lift: 3.4 }, // on its back legs
};
// ===== The back in each pose: rump, hips, middle, shoulders, neck, each [height, forward] =====
const BACK = {
  stand: [8, -13.5, 9.2, -7, 10.2, -0.5, 9, 5.5, 10.4, 10.2],
  low: [6.6, -14, 7.4, -7.5, 7.9, -0.5, 6.8, 6, 7.4, 11.4],
  sit: [3.2, -9.6, 6.6, -6.6, 12.4, -6.4, 17, -2.2, 19.4, 2.4],
  rear: [3.6, -8.6, 6.8, -5.8, 12.6, -4.4, 17.8, -0.6, 21.6, 3],
  up: [3.4, -5.6, 7, -4.8, 13.4, -4.6, 19.2, -3, 23.6, -0.8],
  crouch: [5.2, -11.6, 6.5, -6, 9.2, -0.6, 6.4, 4.6, 7.8, 9.6],
  air: [9.4, -15, 9.8, -8, 9.8, -0.6, 10, 6.6, 11.6, 12],
  hang: [-11.6, -10.4, -7.2, -6.6, -2.6, 0, -6.6, 6.2, -11.2, 9.6], // from the cat's teeth, which hold it in the middle
};
const { PI, sin, cos, abs, min, max, hypot, atan2 } = Math, TAU = PI * 2;

export const root = new THREE.Group();
export const pose = { speed: 0, rise: 0, height: 0, above: 0, land: 0, carry: false, reach: 0 }; // set by app.js. rise: going up or down in a jump, height: above the floor, above: above the place it jumps from or lands on, reach: how high it holds something
const hold = group(root), yaw = group(hold), body = group(yaw);
const soft = (color, o = {}) => vinyl(color, { roughness: 0.72, clearcoat: 0, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff0df'), ...o });
const fur = soft(C.fur), pale = soft(C.belly), skin = vinyl(C.paw, { roughness: 0.6, clearcoat: 0.1 }), pink = vinyl(C.ear, { roughness: 0.75, clearcoat: 0 });

// ---------- skin: a tube of rings that can bend ----------
const mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function tube(parent, rings, seg, mat, tint) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(rings * seg * 3), idx = [], col = [];
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    if (tint) { const c = tint(i / (rings - 1), cos((j / seg) * TAU)); col.push(c.r, c.g, c.b); }
    if (i < rings - 1) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); idx.push(a, a + seg, b, b, a + seg, b + seg); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; parent.add(mesh);
  return {
    mesh,
    ring(i, x, y, z, ty, tz, rx, ry) { for (let j = 0, n = i * seg * 3; j < seg; j++) { const a = (j / seg) * TAU, u = cos(a) * ry; pos[n++] = x + sin(a) * rx; pos[n++] = y + tz * u; pos[n++] = z - ty * u; } }, // ty, tz: the way the tube goes
    done() { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); },
  };
}
const shade = (() => { // dark along the back, pale below, with a soft edge
  const back = new THREE.Color(C.back), side = new THREE.Color(C.fur), low = new THREE.Color(C.belly);
  return (up, edge = -0.3) => side.clone().lerp(back, smooth(0.35, 0.95, up)).lerp(low, smooth(edge + 0.22, edge - 0.28, up));
})();
const RINGS = 16, THICK = [1.4, 4.9, 6.6, 7.3, 7.5, 7.4, 7.1, 6.8, 6.5, 6.2, 6, 5.8, 5.6, 5.3, 5, 4.6]; // from the rump to the neck
const coat = tube(body, RINGS, 20, soft('#ffffff', { vertexColors: true }), (_u, up) => shade(up));
const TAIL = 15, tail = tube(body, TAIL, 8, vinyl(C.tail, { roughness: 0.65, clearcoat: 0, side: THREE.DoubleSide }));

// ---------- head: a long nose, big round ears, eyes like beads ----------
const head = group(body), HEAD = [[-5.4, 0.6], [-4.6, 3], [-3, 4.9], [-1, 5.9], [1, 6.1], [3, 5.7], [5, 4.7], [6.8, 3.7], [8.4, 2.9], [9.8, 2.2], [10.8, 1.5], [11.4, 0.6]];
const skull = tube(head, HEAD.length, 22, soft('#ffffff', { vertexColors: true }), (u, up) => shade(up, mix(-0.45, 0.05, smooth(0.45, 1, u))));
HEAD.forEach(([z, r], i) => skull.ring(i, 0, z > 0 ? -z * z * 0.021 : 0, z, 0, 1, r * (z > 1 && z < 6 ? 1.06 : 1), r * 0.93)); skull.done();
const nose = add(head, sphere, vinyl(C.nose, { roughness: 0.3 }), 0, -2.2, 11.4, 1.25, 1, 1);
const eyes = group(head, 0, 1.5, 3.6), bead = vinyl(C.eye, { roughness: 0.05, clearcoat: 1 });
for (const s of [-1, 1]) { add(eyes, sphere, bead, s * 4.6, 0, 0, 1.5, 1.85, 1.85); add(eyes, sphere, new THREE.MeshBasicMaterial({ color: '#fff' }), s * 5.5, 0.85, 1.05, 0.52); }
const ears = [-1, 1].map((s) => {
  const ear = group(head, s * 4.5, 3.9, -1.6); ear.rotation.set(-0.12, s * 0.5, -s * 0.42, 'YXZ');
  add(ear, sphere, fur, 0, 4.3, 0, 4.7, 5.2, 0.85); add(ear, sphere, pink, 0, 4.2, 0.62, 3.7, 4.2, 0.55);
  return ear;
});
const jaw = group(head, 0, -2.6, 4); add(jaw, sphere, pale, 0, -0.6, 2.6, 2.2, 1.3, 3.2);
for (const s of [-1, 1]) add(head, sphere, vinyl('#fffbe8'), s * 0.55, -4, 9.4, 0.5, 1.1, 0.4); // two front teeth
export const teeth = group(head, 0, -4, 9.6); // where it carries things
const whiskers = [-1, 1].map((s) => {
  const g = group(head, s * 1.9, -2, 9), m = new THREE.MeshBasicMaterial({ color: C.whisker });
  for (const a of [-0.38, -0.08, 0.24]) add(g, new THREE.CylinderGeometry(0.2, 0.08, 9, 4), m, s * 4.2, a * 4.4, -1.4).rotation.set(0, s * 0.32, s * (PI / 2 + a), 'YXZ');
  return g;
});

// ---------- legs: thigh, shin and foot. The knee or elbow finds its own place ----------
const limb = (r, long, mat, wide = 1) => { const g = group(body); add(g, sphere, mat, 0, -long * 0.42, 0, r * wide, long * 0.66, r); return g; };
const legs = [0, 1, 2, 3].map((i) => {
  const hind = i < 2, s = i % 2 ? 1 : -1, foot = group(body), flat = hind ? 5.2 : 2.2, a = hind ? 7.4 : 6.2, b = hind ? 7.6 : 6.6;
  add(foot, sphere, skin, 0, 0.75, flat * 0.45, hind ? 1.35 : 1.2, 0.85, flat * 0.62);
  for (const x of [-1, 0, 1]) add(foot, sphere, skin, x * 0.95, 0.5, flat + (x ? 0.2 : 0.8), 0.6, 0.5, 1.35); // toes
  return { hind, s, foot, flat, a, b, up: hind ? limb(4, a, fur, 0.74) : limb(2.3, a, fur), low: limb(hind ? 1.6 : 1.25, b, hind ? fur : pale) };
});
export const paws = group(body); // between its front paws
const crumb = add(paws, new THREE.BoxGeometry(1, 1, 1), vinyl(C.cheese, { roughness: 0.65 }), 0, 0, 0.6, 3.6, 3, 2.8);
const shadow = add(yaw, new THREE.PlaneGeometry(27, 46), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 0, 0.3, 1); shadow.rotation.x = -PI / 2;

// ============================================================
// Everything that can move is one row of numbers, so it glides from any pose into any other
const FEET = 10, TURN = 26, JAW = 29, EAR = 30, TAIL_A = 31, TAIL_B = 32, WAG = 33, PITCH = 34, SWAY = 35, GRIP = 36, N = 37; // TURN: the head, up and down, left and right, and to one side
const want = new Float32Array(N), from = new Float32Array(N), now = new Float32Array(N);
let t = 0, face = 0, beat = 0, key = '', since = 0, blend = 1, gazeAt = 0, gaze = 0, swing = 0, swingV = 0, across = 0, lastX = null, lastV = 0;
const foot = (i, x, y, z, pitch = 0) => { const n = FEET + i * 4; want[n] = (i % 2 ? 1 : -1) * x; want[n + 1] = y; want[n + 2] = z; want[n + 3] = pitch; }; // where the toes are
const back = (...at) => { foot(0, ...at); foot(1, ...at); }, front = (...at) => { foot(2, ...at); foot(3, ...at); };
const bend = (...by) => by.forEach((v, i) => { want[i] += v; });
const look = (wide) => { if (t > gazeAt) { gazeAt = t + 0.45 + Math.random() * 0.9; gaze = Math.random() * 2 - 1; } want[TURN + 1] = gaze * wide; }; // quick little looks, as mice do
function take(name, turn = 0) { // starts from one of the backs, with its paws on the floor
  want.fill(0); want.set(BACK[name]); want[TURN] = turn; back(4.7, 0, -2.4); front(3.1, 0, 8.2);
  want[TAIL_A] = -0.35; want[TAIL_B] = 0.12; want[WAG] = 0.1;
}
function steps(dt, name) { // a paw on the floor goes back exactly as fast as the mouse goes forward, so it never slides
  const g = GAIT[name], half = (g.stride * g.duty) / 2, at = (late) => cos((beat - late) * TAU);
  beat = (beat + (dt * pose.speed) / (g.stride * max(0.5, abs(sin(face))))) % 1000;
  g.late.forEach((late, i) => {
    const p = (((beat - late) % 1) + 1) % 1, home = name === 'tip' ? 1.6 : i < 2 ? -2.4 : 8.2, x = i < 2 ? 4.5 : 3.1;
    if (p < g.duty) { const k = p / g.duty; foot(i, x, 0, home + half * (1 - 2 * k), smooth(0.6, 1, k) * 0.75); return; }
    const k = (p - g.duty) / (1 - g.duty); foot(i, x, sin(k * PI) * g.lift, home - half + 2 * half * smooth(0, 1, k), 0.75 * (1 - k) ** 2 - sin(k * PI) * 0.35);
  });
  if (name === 'run') { // the back folds up and stretches out again, like a spring
    const fold = at(0.92), hips = at(0.6) * 1.9, chest = at(0.17) * 1.9;
    bend(hips, fold * 1.6, hips, fold * 1.5, 1 + fold * 2.6, 0, chest, -fold * 1.3, chest * 1.1, -fold * 1.7); want[TURN] = 0.02 - at(0.17) * 0.1;
  } else if (name === 'trot') { const up = abs(sin(beat * TAU)) * 1.2; bend(up, 0, up, 0, up, 0, up, 0, up * 0.7); } else { want[SWAY] = 0.9; want[TURN] += sin(beat * TAU * 2) * 0.05; }
}

function act(dt, mode) { // fills `want` for this moment, and says which pose it is
  if (mode === 'run' || mode === 'walk' || mode === 'creep') {
    const low = mode === 'creep', name = low || mode === 'walk' || pose.speed <= 85 ? 'walk' : pose.speed > 170 ? 'run' : 'trot';
    take(low ? 'low' : 'stand', low ? -0.08 : 0.04); steps(dt, name);
    [want[TAIL_A], want[TAIL_B], want[WAG], want[EAR]] = { run: [0.16, 0.1, 0.13, -0.75], trot: [-0.05, 0.2, 0.16, -0.35], walk: [-0.22, 0.2, 0.16, 0] }[name];
    if (pose.carry) { bend(0, 0, 0, 0, 0, 0, 0.6, 0, 2, -0.6); want[TURN] -= 0.2; } // head high, or it would trip over it
    return mode + name;
  }
  if (mode === 'jump') { // it stretches while it goes up, and reaches for the floor on the way down
    take('air'); const down = smooth(140, -170, pose.rise), tuck = 1 - abs(down * 2 - 1);
    want[PITCH] = -atan2(pose.rise, max(120, pose.speed)) * 0.72; bend(0, tuck * 1.6, 0, tuck * 1.6, tuck * 1.5, 0, 0, -tuck);
    back(4.2, mix(2.6, 3.2, down) + tuck * 1.6, mix(-17.5, -3.5, down), mix(1.5, 0.1, down)); front(3, mix(7, 1, down), mix(10.5, 16.5, down), mix(1.2, 0.35, down));
    want[TURN] = mix(-0.12, 0.22, down); want[EAR] = -0.6; want[TAIL_A] = mix(-0.25, 0.55, down); want[TAIL_B] = mix(0.05, 0.35, down); want[WAG] = 0.05; return mode;
  }
  if (mode === 'crouch') { take('crouch'); back(5, 0, -1.2); want[EAR] = -0.3; want[TAIL_B] = 0; return mode; } // about to jump
  if (mode === 'caught') { // limp over the cat's jaw: its head hangs down on one side, its tail on the other. Now and then it wriggles
    take('hang', 0.95 + sin(t * 1.9) * 0.05); const kick = smooth(0.55, 0.9, sin(t * 1.7)) * sin(t * 19);
    for (const i of [0, 1]) { const k = i ? kick : -kick; foot(i, 4, -18.6 + i * 0.7, -7.4 + k * 3, 1.15); foot(i + 2, 3, -17 + i * 0.6, 4.2 - k * 2.4, 1.25); }
    want[GRIP] = 1; want[EAR] = -0.3; want[TAIL_A] = -1.25; want[TAIL_B] = -1.6; want[WAG] = 0.14;
    const floor = -pose.height; [2, 6, 7, 6, 5.4].forEach((r, i) => { want[i * 2] = max(want[i * 2], floor + r); }); for (let i = 0; i < 4; i++) want[FEET + 1 + i * 4] = max(want[FEET + 1 + i * 4], floor); want[TURN] = min(want[TURN], Math.asin(max(-0.2, min(1, (want[8] - floor - 4.5) / 12)))); // while the cat picks it up, it still lies on the floor
    return mode;
  }
  if (mode === 'gnaw') { // teeth in the big piece, front paws on it
    const bite = sin(t * 17); take('stand', 0.3 + bite * 0.1); bend(-1.4, 0.6, -1.4, 0.6, 0.4, 0, 0.4, 1, -0.6 + bite * 0.5, 2.2); front(3.4, 3.4, 13.5, 0.5); want[JAW] = 0.25 + abs(bite) * 0.3; want[TAIL_A] = -0.45; return mode;
  }
  if (mode === 'nibble' || mode === 'wash') { // sits up
    const eats = mode === 'nibble', rest = sin(t * 2.1) > 0.8; take('sit', eats ? (rest ? 0.12 : 0.36 + sin(t * 26) * 0.035) : 0.45); back(5, 0, 3.4); want[TAIL_A] = -0.4; want[TAIL_B] = 0.02; want[WAG] = 0.2;
    const f = want[TURN], y = want[8] + 1.4 - cos(f) * 4.6 - sin(f) * 9.4, z = want[9] + 3 + cos(f) * 9.4 - sin(f) * 4.6; // where its mouth is, so the paws can go there
    if (eats) { want[JAW] = rest ? 0 : abs(sin(t * 26)) * 0.32; front(1.7, y - 1.2 - (rest ? 1.5 : 0), z - 0.6, 0.35); return mode; } // nibbles fast, stops, looks up
    const rub = 0.5 - 0.5 * cos(t * 8.5), lick = sin(t * 1.9) > 0.55; // over the ears and down to the nose, then it licks its paws
    if (lick) { front(1.4, y + sin(t * 22) * 0.5, z - 0.4, 0.2); want[TURN] = 0.35 + sin(t * 22) * 0.05; want[JAW] = 0.2; } else { front(2 + rub * 3.4, y + rub * 8.6, z - rub * 5.6, -0.7 * rub); want[TURN] = 0.28 + rub * 0.42; want[TURN + 2] = sin(t * 4.25) * 0.14; }
    return mode;
  }
  if (mode === 'sniff') { take('stand', -0.2 + sin(t * 11) * 0.035); bend(0, 0, 0, 0, 0, 0, 0.8, 0, 2.4, -0.6); look(0.55); return mode; } // stands still, nose up
  const high = mode === 'rear' || mode === 'proud', r = pose.reach; take(high ? 'rear' : 'up', high ? -0.12 : 0.04); // the rest: up on its back legs
  back(4.7, 0, high ? 3.6 : 1.8); front(2.7, r ? min(r, 31) : 15, r ? mix(8.5, 4, smooth(18, 31, r)) : 7, r > 20 ? -0.9 : 0.7); want[TAIL_A] = -0.3; want[TAIL_B] = 0.16; want[WAG] = 0.16;
  if (high) { look(0.6); want[TURN] += sin(t * 11) * 0.04; }
  if (mode === 'laugh') { const ha = abs(sin(t * 11)); bend(0, 0, 0, 0, ha, 0, ha * 1.5, -0.6, ha * 1.9, -1.4); want[TURN] = -0.3 - ha * 0.12; want[JAW] = 0.25 + ha * 0.35; front(3, 12.5 + ha * 1.2, 7, 0.5); }
  if (mode === 'throw') { bend(0, 0, 0, 1, 0, 3, -2, 5, -4, 8); front(2.6, 15, 18, 0.2); want[TURN] = 0.25; }
  if (mode === 'tiptoe') { steps(dt, 'tip'); want[SWAY] = 0.5; }
  return mode;
}

const V = () => new THREE.Vector3(), A = V(), B = V(), D = V(), K = V(), H = V(), DOWN = new THREE.Vector3(0, -1, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion();
const between = (g, a, b, long) => { D.subVectors(b, a); const l = D.length() || 1; g.position.copy(a); g.quaternion.setFromUnitVectors(DOWN, D.divideScalar(l)); g.scale.y = l / long; };
const side = (u) => sin(beat * TAU + u * 4) * now[SWAY]; // the back swings from side to side
const spine = (i, k) => (i < 0 ? 2 * now[k] - now[2 + k] : i > 4 ? 2 * now[8 + k] - now[6 + k] : now[i * 2 + k]), P = [0, 0, 0, 0];

function shapeBody() {
  for (let r = 0; r < RINGS; r++) { // the back: a smooth line through the five points
    const u = (r / (RINGS - 1)) * 4, i = min(3, u | 0), f = u - i;
    for (let k = 0; k < 2; k++) {
      const a = spine(i - 1, k), b = spine(i, k), c = spine(i + 1, k), d = spine(i + 2, k), e = 2 * a - 5 * b + 4 * c - d, g = 3 * (b - c) + d - a;
      P[k] = b + 0.5 * f * (c - a + f * (e + f * g)); P[k + 2] = c - a + f * (2 * e + 3 * f * g);
    }
    const l = hypot(P[2], P[3]) || 1; const w = THICK[r] * (1 - now[GRIP] * 0.34 * max(0, 1 - ((u - 2) / 0.9) ** 2)); // thinner where the teeth are
    coat.ring(r, side(u / 4), P[0], P[1], P[2] / l, P[3] / l, w * 0.9, w);
  }
  coat.done();

  legs.forEach((leg, i) => {
    const n = FEET + i * 4, p = leg.hind ? 2 : 6, ty = now[p + 2] - now[p - 2], tz = now[p + 3] - now[p - 1], l = hypot(ty, tz) || 1, uy = ty / l, uz = tz / l, drop = leg.hind ? 0.6 : 2, tilt = now[n + 3];
    A.set(leg.s * (leg.hind ? 3.7 : 3.2) + side(leg.hind ? 0.25 : 0.75), now[p] - uz * drop, now[p + 1] + uy * drop); // hip or shoulder
    B.set(now[n], now[n + 1] + sin(tilt) * leg.flat + 0.9, now[n + 2] - cos(tilt) * leg.flat); // ankle: the toes stay down when the heel comes up
    D.subVectors(B, A); const far = D.length() || 1, d = min(far, leg.a + leg.b - 0.1); D.divideScalar(far); B.copy(A).addScaledVector(D, d);
    const along = (d * d + leg.a * leg.a - leg.b * leg.b) / (2 * d), way = leg.hind ? 1 : -1; // the knee goes forward, the elbow back
    H.set(leg.s * 0.45, uy * way, uz * way); H.addScaledVector(D, -H.dot(D)).normalize(); K.copy(A).addScaledVector(D, along).addScaledVector(H, Math.sqrt(max(0, leg.a * leg.a - along * along)));
    between(leg.up, A, K, leg.a); between(leg.low, K, B, leg.b); leg.foot.position.set(B.x, B.y - 0.9, B.z); leg.foot.rotation.x = tilt;
  });
  paws.position.set(0, (now[FEET + 9] + now[FEET + 13]) / 2 + 0.6, (now[FEET + 10] + now[FEET + 14]) / 2);

  const ny = now[8] - now[6], nz = now[9] - now[7], nl = hypot(ny, nz) || 1; // the head on the neck
  head.position.set(side(1), now[8] + (ny / nl) * 1.6 + 0.6, now[9] + (nz / nl) * 1.6 + 1.6); head.rotation.set(now[TURN], now[TURN + 1], now[TURN + 2], 'YXZ'); jaw.rotation.x = now[JAW];
}

function shapeTail(ground) { // it hangs down to the floor and lies there, and a long wave runs through it
  const long = 2.75, fast = 4 + min(9, pose.speed * 0.04), p = now[PITCH], c = cos(p), s = sin(p); let y = now[0] - 0.4, z = now[1] + 0.6, x = side(0);
  for (let i = 0; i < TAIL; i++) {
    const k = i / (TAIL - 1), w = now[WAG] * k, r = mix(1.45, 0.42, k ** 0.8); let a = mix(now[TAIL_A], now[TAIL_B], k) + sin(t * fast - i * 0.55) * w * 0.45;
    const over = 9 - 9 * c + y * c - z * s - ground - 0.8; if (over + sin(a + p) * long < 0) a = Math.asin(max(-1, min(1, -over / long))) - p; // how far it is above the floor
    tail.ring(i, x, y, z, -sin(a), cos(a), r, r); y += sin(a) * long; z -= cos(a) * long; x += sin(t * fast * 0.8 - i * 0.5) * w * 1.7;
  }
  tail.done();
}

function hangIt(dt, dir) { // it hangs straight down whatever the cat's head does, across its mouth, and swings when the cat speeds up
  root.updateWorldMatrix(true, false); root.getWorldPosition(A); root.parent.getWorldQuaternion(Q); D.set(0, 0, 1).applyQuaternion(Q); const cat = atan2(D.x, D.z);
  if (lastX !== null && dt > 0) {
    const v = mix(lastV, (A.x - lastX) / dt, min(1, dt * 14)), push = max(-900, min(900, (v - lastV) / dt)); lastV = v;
    swingV += (-52 * (swing + v * 0.0011) - 6 * swingV - push * 0.026) * dt; swing = max(-0.5, min(0.5, swing + swingV * dt)); // it trails behind a little
  }
  lastX = A.x; hold.quaternion.copy(Q).invert().multiply(Q.setFromAxisAngle(Z, swing)).multiply(Q.setFromAxisAngle(Y, cat)); yaw.position.set(0, 0, 1.6); yaw.rotation.y = across = ease(across, -dir * 1.35, 9, dt);
}

// mode: run and walk (its legs follow pose.speed) | creep | tiptoe | crouch and jump | gnaw (at a big piece) | nibble (a bit in its paws) | wash (its face) | sniff | rear (stands up to look)
//       aim and throw | laugh | caught (in the cat's mouth) | proud (on the pet's head)
export function step(dt, mode, dir, onFloor) {
  const caught = mode === 'caught', jumps = mode === 'jump' || mode === 'crouch', goes = jumps || ['run', 'walk', 'creep'].includes(mode), curious = ['sniff', 'rear', 'proud'].includes(mode) ? 1 : 0.35;
  t += dt; since += dt;
  if (caught && lastX === null) across = -dir * 1.35;
  if (!caught && lastX !== null) { lastX = null; lastV = swing = swingV = 0; hold.quaternion.identity(); yaw.position.set(0, 0, 0); face = dir * 0.9; } // let go
  if (!caught) face = ease(face, mode === 'proud' ? 0.25 : dir * (goes ? 1.28 : mode === 'gnaw' || mode === 'tiptoe' ? 1.12 : mode === 'laugh' ? 0.6 : 0.95), goes ? 17 : 11, dt);
  if (!caught) yaw.rotation.y = face;

  const next = act(dt, mode); if (next !== key) { from.set(now); blend = key ? 0 : 1; key = next; since = 0; }
  blend = min(1, blend + dt / (jumps ? 0.08 : caught ? 0.28 : goes ? 0.11 : 0.2)); const k = smooth(0, 1, blend);
  for (let i = 0; i < N; i++) now[i] = mix(from[i], want[i], k);
  const free = Math.asin(min(1, (max(0, pose.above) + 1.5) / 21)); now[PITCH] = max(-free, min(free, now[PITCH])); // level again when it lands, or its nose would go into the floor
  if (pose.land > 0) { const p = pose.land * pose.land; now[2] -= 1.1 * p; now[4] -= 1.4 * p; now[6] -= 2.8 * p; now[8] -= 2.6 * p; pose.land = max(0, pose.land - dt * 5.5); } // it gives way when it lands

  body.rotation.x = now[PITCH]; body.position.set(0, 9 - 9 * cos(now[PITCH]), -9 * sin(now[PITCH])); // turns around its middle
  shapeBody(); shapeTail(caught ? -pose.height : mode === 'jump' ? -pose.above : onFloor ? 0 : -1e9); if (caught) hangIt(dt, dir);
  nose.position.y = -2.2 + sin(t * 34) * 0.22 * curious;
  whiskers.forEach((w, i) => { w.rotation.set(0, (i ? -1 : 1) * (0.12 + sin(t * 27) * 0.2 * curious), sin(t * 13 + i) * 0.05); });
  ears.forEach((e, i) => { e.rotation.x = -0.12 + now[EAR] + ((t * 0.7 + i * 0.37) % 1.9 < 0.1 ? sin(t * 60) * 0.18 : 0); }); // back when it runs; one flicks now and then
  eyes.scale.y = t % 3.7 < 0.1 && !caught ? 0.15 : 1;
  crumb.visible = mode === 'nibble' && since > 0.12; if (crumb.visible) { const left = 1 - 0.62 * min(1, since / 5); crumb.scale.set(3.6 * left, 3 * left, 2.8 * left); crumb.rotation.set(sin(t * 5) * 0.25, t * 0.7, 0.2); }
  const near = max(0, 1 - pose.height / 95); shadow.visible = !caught && mode !== 'proud' && (onFloor || pose.height > 0) && near > 0.02; shadow.position.y = 0.3 - pose.height; shadow.scale.setScalar(0.55 + near * 0.45); shadow.material.opacity = near;
}
bake(root, coat.mesh, tail.mesh, skull.mesh, nose, crumb);
