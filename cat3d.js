// Biscuit the 3D cat: model and animation. app.js decides where it goes and what it does.
// Its origin is between its paws, so it can stand on the floor, a wall or the pet's head.
import * as THREE from 'three';
import { vinyl, sphere, add, group, ease, shadowTex, bake } from './pet3d.js';

// ===== Colours: change these to restyle the cat =====
const C = { fur: '#fb9c43', stripe: '#cf5f1b', cream: '#fff4e2', ear: '#ff8fa8', eye: '#55e08a', pupil: '#1a1a2a', collar: '#12b8ac', bell: '#ffcb3d' };
const { PI, sin, cos, abs, min, max } = Math;

export const root = new THREE.Group();
const roll = group(root), yaw = group(roll), squash = group(yaw), body = group(squash);
const soft = (c) => vinyl(c, { roughness: 0.62, clearcoat: 0, sheen: 0.7, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ffd9a8') }); // velvety
const fur = soft(C.fur), cream = soft(C.cream), stripe = soft(C.stripe), dark = vinyl(C.pupil, { roughness: 0.1, clearcoat: 1 });

// torso turns around the hips, so it can sit up
const torso = group(body, 0, 15, -9);
add(torso, sphere, fur, 0, 1, 8, 11.5, 11, 18);
add(torso, sphere, cream, 0, -3.5, 11, 9, 7.8, 14);
for (const z of [-2, 5, 12]) { const s = add(torso, new THREE.TorusGeometry(10.6, 1.5, 8, 24, PI * 0.8), stripe, 0, 1.4, z); s.rotation.z = PI * 0.1; s.scale.set(z === 5 ? 1.05 : 0.98, 1.0, 1); }

const head = group(torso, 0, 13, 23);
add(head, sphere, fur, 0, 0, 0, 14.5, 12.6, 12.5);
const ears = [-1, 1].map((s) => {
  const ear = group(head, s * 9, 9, -1); ear.rotation.z = -s * 0.32;
  add(ear, new THREE.ConeGeometry(5.6, 11, 20), fur, 0, 3.5).scale.z = 0.6;
  add(ear, new THREE.ConeGeometry(3.4, 7.5, 16), vinyl(C.ear, { roughness: 0.8, clearcoat: 0 }), 0, 2.8, 1.9).scale.z = 0.5;
  add(head, sphere, cream, s * 3.2, -4.6, 10.4, 4.6, 3.7, 3.6);
  return ear;
});
for (const x of [-3.6, 0, 3.6]) add(head, sphere, stripe, x, 9.4 - abs(x) * 0.22, 8, 1.05, 3.2, 1.6).rotation.x = -0.65;
add(head, sphere, vinyl('#e8637c'), 0, -2.3, 13.6, 1.9, 1.4, 1.2);
const open = add(head, sphere, vinyl('#8e2f45', { roughness: 0.5 }), 0, -7, 11.6, 0.01, 0.01, 0.01); // the open mouth, when it calls
const fangs = [-1, 1].map((s) => { const f = add(head, new THREE.ConeGeometry(0.8, 3, 10), vinyl('#fffdf4', { roughness: 0.25 }), s * 2.2, -6.7, 13.6); f.rotation.x = PI; return f; }); // only seen while its mouth is open
export const mouth = group(head, 0, -7.6, 13.4); // the neck of the mouse goes here, between its teeth
const eyes = [-6, 6].map((x) => {
  const g = group(head, x, 1.6, 10.2); g.rotation.y = x * 0.055;
  add(g, sphere, vinyl(C.eye, { roughness: 0.15, clearcoat: 1 }), 0, 0, 0, 4.1, 4.6, 2);
  const p = group(g, 0, 0, 1.5);
  add(p, sphere, dark, 0, 0, 0, 2.7, 3.7, 1);
  add(p, sphere, new THREE.MeshBasicMaterial({ color: '#fff' }), -0.9, 1.4, 0.8, 0.95);
  return { g, p };
});
const whisker = new THREE.MeshBasicMaterial({ color: '#fffaf0' });
for (const s of [-1, 1]) for (const a of [-0.12, 0.16]) { const w = add(head, new THREE.CylinderGeometry(0.28, 0.28, 11, 4), whisker, s * 12.5, -3.6 - a * 7, 9); w.rotation.z = PI / 2 - s * a; }
const collar = add(torso, new THREE.TorusGeometry(8.4, 1.7, 10, 28), vinyl(C.collar), 0, 6.3, 18.5); collar.rotation.x = -0.75;
const bell = add(torso, sphere, vinyl(C.bell, { metalness: 0.5, roughness: 0.25 }), 0, 0, 26, 2.7);

// legs: front pair hangs from the torso, back pair from the hips
const legGeo = new THREE.CapsuleGeometry(3.7, 7, 6, 14);
function leg(parent, x, y, z) { const g = group(parent, x, y, z); add(g, legGeo, fur, 0, -5.5); add(g, sphere, cream, 0, -11, 1.4, 4.5, 3, 5.6); return g; }
const front = [-1, 1].map((s) => leg(torso, s * 6, -1.5, 18)), back = [-1, 1].map((s) => leg(body, s * 6.5, 13.5, -10));
const tail = []; { let p = group(torso, 0, 4, -9); for (let i = 0; i < 8; i++) { tail.push(p); add(p, sphere, i > 5 ? cream : i % 2 ? stripe : fur, 0, 0, -2.4, 3.3 - i * 0.12, 3.3 - i * 0.12, 4); p = group(p, 0, 0, -4.7); } }
const shadow = add(root, new THREE.PlaneGeometry(58, 58), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 0, 0.3, 2); shadow.rotation.x = -PI / 2;

// ============================================================
export const look = { x: 0, y: 0 };
export const pose = { tap: [0, 0], roll: 0, onFloor: true, height: 0, flat: 0, splat: 0, spin: 0, purr: 0, worry: 0, meow: 0, hold: 0, dip: 0, dizzy: false, lap: false, open: 0 };  // set by app.js
const PACE = { walk: 66 / 23, stalk: 28 / 19 }; // steps per second: the speed in app.js divided by the length of a step, so paws never slide
const CLIMB = 42; // height gained per bound
let mode = 'sit', dir = 1, t = 3, stride = 0, blinkAt = 4;
const S = { yaw: 0, sit: 1, low: 0, sq: 1, sqV: 0, lx: 0, ly: 0, curl: 0, shade: 1, st: 0, beat: 0, twitch: 3, wo: 0, me: 0, hd: 0, dp: 0 };
export function setMode(m, d) {
  if (d) dir = d;
  if (m === mode) return;
  if (mode === 'leap' && m !== 'ride') S.sqV = -5;
  mode = m;
}

export function step(dt) {
  t += dt;
  const wall = mode === 'climb' || mode === 'cling';
  const steps = mode === 'walk' || mode === 'stalk', go = steps || mode === 'run', groom = mode === 'groom', belly = mode === 'belly', sit = mode === 'sit' || mode === 'happy' || mode === 'type' || groom, asleep = mode === 'sleep';
  stride += dt * 21; S.beat += dt * (PACE[mode] || 0); S.st = ease(S.st, mode === 'stretch' ? 1 : 0, 6, dt); pose.purr = max(0, pose.purr - dt * 0.8); const purr = min(1, pose.purr * 2);
  S.wo = ease(S.wo, pose.worry, 6, dt); // worried: ears down, big eyes, head to one side
  S.hd = ease(S.hd, pose.hold, 14, dt); S.dp = ease(S.dp, pose.dip, 16, dt); // something in its mouth: head up. dip: head down to pick it up
  S.lx = ease(S.lx, look.x, 8, dt); S.ly = ease(S.ly, look.y, 8, dt);
  const yawTo = wall ? dir * 1.42 : go || mode === 'leap' || mode === 'crouch' || mode === 'stretch' ? dir * 1.2 : groom ? -0.45 : belly ? dir * 0.55 : mode === 'swipe' ? dir * 0.85 : asleep ? dir * 1.0 : mode === 'type' || pose.lap ? S.lx * 0.12 : mode === 'ride' ? 0 : S.lx * 0.75;
  S.yaw = ease(S.yaw, yawTo, 10, dt);
  S.sit = ease(S.sit, sit ? 1 : mode === 'swipe' ? 1.25 : mode === 'leap' ? 0.35 : 0, 11, dt);
  S.low = ease(S.low, asleep ? 7.4 : mode === 'ride' ? 7.5 : mode === 'crouch' ? 5 : mode === 'stalk' ? 5.5 : belly ? 4 : wall ? 3.5 : 0, 11, dt);
  S.sqV += (1 - S.sq) * 260 * dt - S.sqV * 14 * dt; S.sq = min(1.2, max(0.75, S.sq + S.sqV * dt));
  const sy = S.sq + (asleep ? sin(t * 1.8) * 0.04 : 0) + sin(t * 42) * 0.008 * purr;
  squash.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));

  const s = go ? sin(stride) : 0, wig = mode === 'crouch' ? sin(t * 26) * 0.1 : 0;
  body.position.y = -S.low + (mode === 'run' ? abs(cos(stride)) * 3.6 : steps ? abs(sin(S.beat * PI * 2)) * 0.9 : 0) + (mode === 'happy' ? abs(sin(t * 7)) * 2 : 0);
  body.rotation.y = wig + (steps ? sin(S.beat * PI * 2) * 0.07 : 0); body.rotation.z = steps ? cos(S.beat * PI * 2) * 0.05 : 0; // hips and shoulders sway
  torso.rotation.x = -S.sit * 0.62 + (mode === 'run' ? sin(stride) * 0.15 : 0) + S.st * 0.42 + S.dp * 0.22;
  const fold = S.low / 8.5;
  front.forEach((l, i) => {
    const x = mode === 'run' ? sin(stride - i * 0.4) * 1.1 : steps ? 0 : belly ? -0.7 + sin(t * 8 + i * 2.2) * 0.5 : groom && i ? -2.35 + sin(t * 6.5) * 0.3 : mode === 'stretch' ? -1.62 : mode === 'leap' ? -1.2 : mode === 'type' ? -1.3 - pose.tap[i] * 1.5 - (i ? pose.open : 0) : mode === 'swipe' ? (i ? -1.5 + sin(t * 17) * 0.75 : 0.5) : -fold * 1.35 - (mode === 'ride' ? pose.tap[i] * 0.75 + (pose.lap ? 0.35 + (i ? pose.open * 0.9 : 0) : 0) : 0);
    l.rotation.x = ease(l.rotation.x, x + S.sit * 0.62 * ((mode === 'swipe' || groom) && i ? 0 : 1), 24, dt);
  });
  back.forEach((l, i) => { l.rotation.x = ease(l.rotation.x, mode === 'run' ? -sin(stride + 0.5 - i * 0.4) * 1.1 : steps ? 0 : belly ? 0.5 + sin(t * 7 + i * 2.6) * 0.45 : mode === 'leap' ? 1.1 : sit || mode === 'swipe' ? -0.95 : -fold * 1.3, 24, dt); });

  if (wall) { // belly to the wall: front paws reach and hook on, then the back legs push
    const beat = pose.height / CLIMB, h = 11.5, lift = 5;
    [[front, 19, 0], [back, 9, 0.5]].forEach(([pair, top, phase]) => pair.forEach((l, i) => {
      const p = ((beat + phase + i * 0.13) % 1 + 1) % 1, k = max(0, (p - 0.55) / 0.45), e = k * k * (3 - 2 * k);
      const along = k ? top - 0.55 * CLIMB * (1 - e) : top - p * CLIMB, down = h - sin(k * PI) * lift; // a hooked paw stays put on the wall
      l.rotation.x = -Math.atan2(along, down) - torso.rotation.x * (pair === front ? 1 : 0);
      l.scale.y = min(1.75, max(0.8, Math.hypot(along, down) / 13));
      l.rotation.z = (i ? 1 : -1) * 0.2;
    }));
    torso.rotation.x = -0.1 + sin(beat * PI * 2) * 0.09; // the back arches and stretches
    torso.scale.z = 1 + sin(beat * PI * 2 + 0.9) * 0.07;
  } else {
    for (const l of [...front, ...back]) { l.scale.y = 1; l.rotation.z = 0; }
    torso.scale.z = mode === 'run' ? 1 + s * 0.07 : 1; // long and short, like a real gallop
    if (steps) for (const [pair, late] of [[back, 0], [front, 0.25]]) pair.forEach((l, i) => { // four separate steps: back paw, front paw, then the other side
      const p = (S.beat + late + i * 0.5) % 1, A = mode === 'walk' ? 0.62 : 0.55;
      const k = p < 0.6 ? 0 : (p - 0.6) / 0.4, e = k * k * (3 - 2 * k), lift = sin(k * PI);
      l.rotation.x = (k ? A - 2 * A * e : -A + 2 * A * (p / 0.6)) - lift * 0.25; l.scale.y = (mode === 'stalk' ? 0.64 : 1) * (1 - lift * 0.34); // bent legs while it creeps
    });
  }

  // tail: high while strolling, wrapped round when asleep, always swishing
  S.curl = ease(S.curl, asleep ? -1 : wall ? 0.22 : purr > 0.3 || mode === 'stretch' ? 1 : mode === 'stalk' ? 0.12 : mode === 'run' || mode === 'crouch' || mode === 'leap' ? 0.15 : sit ? 0.45 : 1, 6, dt);
  if (t > S.twitch) S.twitch = t + 2.5 + Math.random() * 5;
  ears.forEach((e, i) => { e.rotation.x = ease(e.rotation.x, mode === 'run' || mode === 'leap' ? -0.5 : mode === 'stalk' || mode === 'crouch' ? 0.18 : -0.55 * S.wo, 9, dt); e.rotation.z = (i ? -1 : 1) * (0.32 + 0.75 * S.wo); e.rotation.y = S.twitch - t < 0.22 && i === (S.twitch * 10 | 0) % 2 ? sin(t * 45) * 0.4 : 0; }); // an ear flicks now and then
  tail.forEach((g, i) => {
    g.rotation.x = S.curl > 0 ? S.curl * (i ? 0.2 : 0.75) - (i ? 0 : torso.rotation.x * 0.5) : 0;
    g.rotation.y = sin(t * (mode === 'crouch' || mode === 'stalk' ? 9 : 3) - i * 0.55) * (steps ? 0.19 : 0.14) + (S.curl < 0 ? 0.36 * -S.curl : 0);
  });

  // head stays level and looks around
  head.rotation.x = ease(head.rotation.x, S.sit * 0.62 + (asleep ? 0.55 : wall ? -0.22 : mode === 'type' ? 0.06 + max(...pose.tap) * 0.16 : groom ? 0.35 + sin(t * 6.5) * 0.17 : -S.ly * 0.35) - S.st * 0.75 - purr * 0.2 - S.hd * 0.26 + S.dp * 0.75 + (steps ? sin(S.beat * PI * 4) * 0.05 : 0), 12, dt);
  head.rotation.y = ease(head.rotation.y, go || wall || asleep ? 0 : groom ? 0.3 : mode === 'type' || pose.lap ? S.lx * 0.15 : S.lx * 0.45, 9, dt);
  head.rotation.z = ease(head.rotation.z, mode === 'happy' ? sin(t * 6) * 0.2 : groom ? -0.15 : purr * (S.lx < 0 ? 0.3 : -0.3) + S.wo * (0.2 + sin(t * 2.2) * 0.07), 9, dt);
  head.rotation.x -= (S.me = ease(S.me, pose.meow, 26, dt)) * 0.06; const gape = max(S.me, S.hd * 0.5); open.visible = gape > 0.06; open.scale.set(2.6 + gape * 0.9, 0.4 + gape * 3.6, 2.4); for (const f of fangs) f.visible = gape > 0.25; // head up and mouth open
  bell.position.x = sin(t * 12) * (go ? 0.8 : 0);
  if (t > blinkAt + 0.15) blinkAt = t + 2 + Math.random() * 4;
  const lid = asleep || mode === 'happy' || purr > 0.3 || mode === 'stretch' ? 0.1 : groom ? 0.35 : t > blinkAt ? 0.12 : 1 + S.wo * 0.14;
  for (const { g, p } of eyes) {
    g.scale.y = ease(g.scale.y, lid, 40, dt);
    p.position.x = ease(p.position.x, S.lx * 1.1, 14, dt); p.position.y = ease(p.position.y, S.ly * 0.8, 14, dt);
    p.scale.x = ease(p.scale.x, mode === 'crouch' || mode === 'leap' || mode === 'stalk' || belly ? 1.25 : 0.85 + S.wo * 0.35, 10, dt);
  }
  for (const i of [0, 1]) pose.tap[i] = max(0, pose.tap[i] - dt * 7);
  if (pose.dizzy) for (const { p } of eyes) { p.position.x = cos(t * 11) * 1.3; p.position.y = sin(t * 11) * 1.4; }
  // cartoon bumps: flat as a pancake, squashed against something, or tumbling around its middle
  roll.scale.set(1 + pose.flat * 0.4 - pose.splat * 0.62, max(0.12, 1 - pose.flat * 0.78 + pose.splat * 0.22), 1 + pose.flat * 0.35 + pose.splat * 0.2);
  roll.rotation.z = pose.roll + pose.spin; roll.position.set(sin(pose.spin) * 18, (1 - cos(pose.spin)) * 18, 0); yaw.rotation.y = S.yaw;
  S.shade = ease(S.shade, pose.onFloor ? 1 : 0, 16, dt); shadow.material.opacity = S.shade; shadow.visible = S.shade > 0.03;
}
bake(root, bell, open, ...fangs);
