// Decides what the pet and its cat do, moves them around the screen and draws them.
// Positions are x from the left edge, y up from the floor, in units of SIZE screen pixels.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as petModel from './pet3d.js';
import * as catModel from './cat3d.js';
import * as mouseModel from './mouse3d.js';
import * as tornModel from './torn3d.js';
import * as gags from './gags3d.js';
import * as work3d from './work3d.js';

// ===== Behaviour knobs =====
const CHANCE = { climb: 3, stroll: 2.4, prowl: 2.6, visit: 2.4, mouse: 2.4, tag: 2, piggyback: 1.6, cuddle: 1.5, nap: 0.8,
  hammer: 1.3, trap: 1.3, hole: 1.3, banana: 1.3, present: 1.3 }; // the last five: cat and mouse tricks
const REVENGE = 0.35; // how often the cat wins in the end
const PRANK = { hit: 0.3, miss: 0.15 }; // share of flights where the mouse bursts the parachute, or throws and misses
const SPEED = { walk: 74, run: 190, climb: 95, fall: 95, drift: 120, catWalk: 66, catStalk: 28, catRun: 270, mouse: 285, mouseWalk: 58, catClimb: 150 }; // pixels per second; the cat's walk and stalk belong to PACE in cat3d.js
const { PIVOT, WALL, saddle } = petModel;
const FLOOR = 4, TILT = 0.13;
const { PI, sin, cos, abs, min, max, sign, hypot } = Math;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => min(max(v, a), b);

// ---------- scene ----------
let SIZE = Number(new URLSearchParams(location.search).get('size')) || 0.7; // how big everyone is; chosen in the right-click menu
let W = window.innerWidth / SIZE, H = window.innerHeight / SIZE;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; // once for each moment, not for each picture
{ // reflections; the tools that make them are thrown away again
  const maker = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = maker.fromScene(room, 0.04).texture; room.dispose(); maker.dispose();
}
scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight('#fff0d6', 2.3); sun.position.set(-120, 260, 220);
const rim = new THREE.DirectionalLight('#8fd0ff', 1.7); rim.position.set(160, 120, -160);
scene.add(new THREE.HemisphereLight('#e8f4ff', '#ffb088', 0.55), sun, rim, petModel.root, catModel.root, mouseModel.root);
const camera = new THREE.OrthographicCamera(); // looks slightly down, so the floor shadows show
// Only the places where something is going on are drawn, in one small picture, or in two or three when they are far apart.
// All pictures have the same size and keep it as long as possible, because big pictures and new sizes are what costs the most memory.
const WIDE = 512, TALL = 256, ROOM = 6 * 256 * 256, MOST = 3, view = { w: 0, h: 0, small: 0, whole: false, at: [] }; // in screen pixels from the top left
const layer = document.createElement('div'); document.body.prepend(layer);
const panes = [{ c: renderer.domElement }]; layer.append(renderer.domElement); // the first picture; the others are copies, made when they are needed
function resize() {
  W = window.innerWidth / SIZE; H = window.innerHeight / SIZE;
  renderer.setPixelRatio(window.devicePixelRatio > 1.2 ? window.devicePixelRatio : 1.5); // on a coarse screen a little finer than the screen, for smooth edges
  Object.assign(camera, { near: 10, far: 6000 });
  camera.position.set(W / 2, (H / 2) * cos(TILT) + 3000 * sin(TILT), 3000 * cos(TILT) - (H / 2) * sin(TILT));
  camera.rotation.x = -TILT;
  view.w = 0;
}
const spots = []; let seen = 0; // the places of this moment: left, top, right, bottom
function see(x, y, wide, up, down = 14) {
  const iw = window.innerWidth, ih = window.innerHeight, l = max(0, (x - wide) * SIZE), r = min(iw, (x + wide) * SIZE), t = max(0, ih - (y + up) * SIZE), b = min(ih, ih - (y - down) * SIZE);
  if (r > l && b > t) { const s = spots[seen] ||= {}; seen++; s.l = l; s.r = r; s.t = t; s.b = b; }
}
const join = (i, j) => { const p = spots[i], q = spots[j]; p.l = min(p.l, q.l); p.t = min(p.t, q.t); p.r = max(p.r, q.r); p.b = max(p.b, q.b); spots[j] = spots[--seen]; spots[seen] = q; };
const apart = (p, q) => max(p.l - q.r, q.l - p.r, p.t - q.b, q.t - p.b);
const wideFor = (long) => min(window.innerWidth, Math.ceil(long / WIDE) * WIDE), tallFor = (long) => min(window.innerHeight, Math.ceil(long / TALL) * TALL);
const together = (p, q) => wideFor(max(p.r, q.r) - min(p.l, q.l)) * tallFor(max(p.b, q.b) - min(p.t, q.t));
function gather(room) { // every picture is work too, so what fits in one of a modest size goes together
  seen = 0; const cloth = petModel.S.open > 0.02 ? 170 : 0;
  see(pet.x, pet.y, max(cloth, 84), cloth ? 255 : 122, 24); see(cat.x, cat.y, 80, 104, cat.wall || cat.riding || cat.leap || cat.mode === 'climb' || cat.mode === 'leap' || fun.spin ? 66 : 22);
  if (torn.on) { const q = tornModel.reach; see((q.l + q.r) / 2, 0, (q.r - q.l) / 2 + 24, q.top + 24, 20 - min(0, q.low)); }
  if (mouse.on) see(mouse.x, mouse.y, 40, 58); if (nut.on) see(nut.x, nut.y, 14, 16);
  gags.each((p) => see(p.x, p.y, 88, 112, 20));
  if (work3d.busy()) see(lap.x, lap.y, 40, 60, 14);
  if (tip.on || tip.queue.length) { see(tip.x, tip.y, 52, 66, 44); see(pet.x, pet.y + 119, 40, 66, 44); }
  for (const p of puffs) { const q = p.size * (pics[p.kind].wide || 1); see(p.x, p.y + p.t * 52, q * 0.7 + 8, p.size * 0.8, p.size * 0.8); }
  if (ripple.t < 1) see(ripple.x, ripple.y, 28, 28, 28); if (page.on) see(page.x, page.y, 32, 34, 34);
  if (view.whole) { seen = 0; see(W / 2, 0, W / 2, H, 0); }
  for (let again = true; again;) { again = false; for (let i = 0; i < seen; i++) for (let j = seen - 1; j > i; j--) if (apart(spots[i], spots[j]) < 40 || together(spots[i], spots[j]) <= room) { join(i, j); again = true; } }
  while (seen > MOST) { let best = 1e9, a = 0, b = 1; for (let i = 0; i < seen; i++) for (let j = i + 1; j < seen; j++) { const d = apart(spots[i], spots[j]); if (d < best) { best = d; a = i; b = j; } } join(a, b); }
}
const within = (v, s) => s.l >= v.x && s.r <= v.x + view.w && s.t >= v.y && s.b <= v.y + view.h, clash = (p, q) => abs(p.x - q.x) < view.w && abs(p.y - q.y) < view.h;
const middle = (from, to, size, all) => Math.round(clamp((from + to - size) / 2, 0, max(0, all - size)) / 4) * 4;
const need = (side) => { let n = 0; for (let i = 0; i < seen; i++) n = max(n, side === 'w' ? wideFor(spots[i].r - spots[i].l) : tallFor(spots[i].b - spots[i].t)); return n; };
function frameUp(dt) {
  gather(ROOM); if (need('w') * need('h') > ROOM) gather(0); // that became too big: keep them apart where possible
  for (;;) { // until every place is in a picture, and no two pictures overlap
    const nw = need('w'), nh = need('h'), big = nw > view.w || nh > view.h; view.small = !big && (nw < view.w || nh < view.h) ? view.small + dt : 0; dt = 0;
    if (big || view.small > 20) { // smaller only after a while, not back and forth
      const slim = !big || !view.w; view.w = slim ? nw : max(view.w, nw); view.h = slim ? nh : max(view.h, nh); view.small = 0; view.at.length = 0;
      renderer.setSize(view.w, view.h);
    }
    for (const v of view.at) v.used = false;
    let all = true; for (let i = 0; i < seen && all; i++) { const v = view.at.find((it) => within(it, spots[i])); if (v) v.used = true; else all = false; }
    if (all) { if (view.at.some((v) => !v.used)) view.at = view.at.filter((v) => v.used); return; } // they stay where they are as long as possible
    view.at = []; for (let i = 0; i < seen; i++) view.at.push({ x: middle(spots[i].l, spots[i].r, view.w, window.innerWidth), y: middle(spots[i].t, spots[i].b, view.h, window.innerHeight), used: true });
    const pair = () => { for (let i = 0; i < seen; i++) for (let j = i + 1; j < seen; j++) if (clash(view.at[i], view.at[j])) return [i, j]; };
    const two = pair(); if (!two) return;
    const [i, j] = spots[two[0]].l < spots[two[1]].l ? two : [two[1], two[0]], p = view.at[i], q = view.at[j]; // pushed apart as far as they can go
    if (spots[i].r <= spots[j].l) { p.x = clamp(Math.ceil(spots[i].r - view.w), 0, p.x); q.x = clamp(Math.floor(spots[j].l), q.x, max(0, window.innerWidth - view.w)); }
    if (!pair()) return;
    join(min(i, j), max(i, j));
  }
}
resize();
// screen position (plus depth) to 3D and back
const place = (o, x, y, z) => o.position.set(x, (y + FLOOR + z * sin(TILT)) / cos(TILT), z);
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
function whereIs(o) {
  o.updateWorldMatrix(true, false);
  o.getWorldPosition(V); E.setFromQuaternion(o.getWorldQuaternion(Q), 'ZYX');
  return { x: V.x, y: V.y * cos(TILT) - V.z * sin(TILT) - FLOOR, z: V.z, r: E.z };
}

// ============================================================
//  The characters
// ============================================================
const CAT_Z = 32;
const pet = { x: 0, y: 0, dir: 1, mode: 'falling' };
const cat = { x: 0, y: 0, z: CAT_Z, vx: 0, vy: 0, dir: 1, roll: 0, wall: 0, riding: false, held: false, leap: null, moving: false, order: { type: 'follow' }, there: false };
const cursor = { x: 0, y: 0 };
let petSees = false; // the pet follows the cat with its eyes
let watch = null; // something more interesting than the mouse, such as the mouse
const setPet = (mode, dir) => { pet.mode = mode; if (dir) pet.dir = dir; petModel.setMode(mode, dir); };
const setCat = (mode, dir) => { cat.mode = mode; if (dir) cat.dir = dir; catModel.setMode(mode, dir); };
const order = (type, o = {}) => { cat.order = { type, ...o }; cat.there = false; };

function leap(to, dur, height, end) { // the cat jumps in an arc to a place that may itself be moving
  cat.wall = 0; cat.moving = false;
  cat.leap = { t: 0, dur, height, end, to, x: cat.x, y: cat.y, z: cat.z, r: cat.roll };
}
function mount(bow = 0) { // bow: swing out around the pet on the way up
  petModel.look.carrying = true;
  leap(() => whereIs(saddle), 0.6, 45, () => {
    saddle.add(catModel.root); catModel.root.position.set(0, 0, 0);
    cat.riding = true; cat.roll = 0; petModel.S.sqV = -3;
    setCat('ride');
  });
  cat.leap.bow = bow;
}
function detach() {
  if (cat.riding) {
    const p = whereIs(catModel.root);
    scene.add(catModel.root);
    Object.assign(cat, { riding: false, x: p.x, y: p.y, z: p.z, roll: p.r, vx: 0, vy: 0 });
  }
  petModel.look.carrying = false;
}
function hopOff() {
  detach();
  const x = pet.x + (pet.x > W - 130 ? -1 : pet.x < 130 ? 1 : Math.random() < 0.5 ? -1 : 1) * 72;
  setCat('leap', sign(x - pet.x));
  leap(() => ({ x, y: 0, z: CAT_Z, r: 0 }), 0.6, 30, () => setCat('sit'));
}

function catRunTo(x, run, dt, stalk) { // true when it has arrived
  const d = x - cat.x, reach = (run ? SPEED.catRun : stalk ? SPEED.catStalk : SPEED.catWalk) * dt;
  if (abs(d) <= reach + 1) { cat.x = x; return true; }
  setCat(run ? 'run' : stalk ? 'stalk' : 'walk', sign(d));
  cat.x += sign(d) * reach;
  return false;
}

function catStep(dt) {
  const o = cat.order;
  if (cat.riding) { const p = whereIs(catModel.root); cat.x = p.x; cat.y = p.y; return; }
  if (cat.held) { cat.roll *= 1 - min(1, dt * 10); return; }
  if (cat.leap) {
    const l = cat.leap, to = l.to(); l.t += dt;
    const k = min(1, l.t / l.dur), e = k * k * (3 - 2 * k);
    cat.x = l.x + (to.x - l.x) * e; cat.z = l.z + (to.z - l.z) * e; cat.roll = l.r + (to.r - l.r) * e;
    cat.y = l.y + (to.y - l.y) * e + sin(k * PI) * l.height; cat.x += sin(k * PI) * (l.bow || 0);
    setCat('leap', l.bow ? -sign(l.bow) : abs(to.x - l.x) > 8 ? sign(to.x - l.x) : 0);
    if (k === 1) { cat.leap = null; cat.vy = 0; l.end?.(); }
    return;
  }
  if (cat.wall) { // climbing just below the pet
    if (o.type !== 'climb') { cat.wall = 0; return; }
    const d = pet.y - 54 - cat.y;
    const reach = SPEED.catClimb * dt * (0.2 + 1.6 * sin((cat.y / 42) * PI) ** 2); // pulls up in bursts, like a real cat
    cat.x = cat.wall > 0 ? W : 0;
    cat.moving = abs(d) > (cat.moving ? reach : 24);
    cat.there = !cat.moving;
    if (cat.moving) cat.y += sign(d) * min(abs(d), reach);
    setCat(cat.moving || pet.mode === 'climbing' ? 'climb' : 'cling', cat.wall);
    return;
  }
  cat.roll *= 1 - min(1, dt * 12);
  if (cat.y > 0) { // falling: cats always land on their feet
    cat.vy = max(cat.vy - 900 * dt, -480); cat.y += cat.vy * dt; cat.x = clamp(cat.x + cat.vx * dt, 30, W - 30); setCat('leap');
    if (cat.y <= 0) { cat.y = 0; cat.vy = cat.vx = 0; setCat('sit'); }
    return;
  }
  cat.z += (CAT_Z - cat.z) * min(1, dt * 8);
  if (o.type === 'follow') {
    const side = ['walking', 'scurrying'].includes(pet.mode) ? -pet.dir : sign(cat.x - pet.x) || 1;
    let goal = pet.x + side * 76;
    if (goal < 30 || goal > W - 30) goal = pet.x - side * 76;
    const d = abs(goal - cat.x);
    if (d > 60) cat.moving = true;
    if (cat.moving && catRunTo(goal, d > 230 || pet.mode === 'scurrying', dt)) cat.moving = false;
    if (!cat.moving) setCat('sit', sign(pet.x - cat.x));
  } else if (o.type === 'goto') {
    if (cat.there || catRunTo(clamp(o.x(), 28, W - 28), o.run, dt, o.stalk)) { cat.there = true; setCat(o.then || 'sit', o.face?.()); }
  } else if (o.type === 'stay') {
    setCat(o.pose, o.dir);
  } else if (o.type === 'climb') {
    const edge = o.dir > 0 ? W : 0;
    if (pet.y < 98) { if (catRunTo(edge - o.dir * 95, true, dt)) setCat('sit', o.dir); } // wait for its turn
    else if (catRunTo(edge - o.dir * 60, true, dt)) {
      setCat('leap', o.dir);
      leap(() => ({ x: edge, y: 38, z: 0, r: o.dir * PI / 2 }), 0.42, 22, () => { cat.wall = o.dir; });
    }
  }
}

// ---------- mouse ----------
const mouse = { on: false, x: 0, y: 0, z: 40, vy: 0, dir: 1, mode: 'run', goal: null, speed: 0, held: false, leap: null, perch: false, hidden: false, gait: null, v: 0, load: false, reach: 0 }; // perch: standing on something, gait: another way of walking, v: speed now, load: with cheese, reach: how high it holds something
function mouseHeldBy(spot, mode) { // in the cat's mouth or on the pet's head
  spot.add(mouseModel.root); mouseModel.root.position.set(0, 0, 0);
  Object.assign(mouse, { held: true, mode, goal: null, leap: null });
}
function mouseFree() {
  if (!mouse.held) return;
  const p = whereIs(mouseModel.root);
  scene.add(mouseModel.root);
  Object.assign(mouse, { held: false, x: p.x, y: mouse.mode === 'caught' ? max(0, p.y - 14) : p.y, z: p.z, vy: 0, v: 0 }); // it hung down from there
}
function mouseEscapes() { // scampers off the nearest side of the screen
  mouseFree(); Object.assign(mouse, { perch: false, hidden: false, gait: null });
  if (mouse.on) Object.assign(mouse, { goal: mouse.x < W / 2 ? -40 : W + 40, speed: SPEED.mouse, leap: null });
}
function mouseStep(dt) {
  mouseModel.root.visible = mouse.on && !mouse.hidden; catModel.pose.hold = mouse.on && mouse.held && mouse.mode === 'caught' ? 1 : 0;
  if (!mouse.on) return;
  const { pose } = mouseModel, x = mouse.x, y = mouse.y; let mode = mouse.mode; pose.carry = mouse.load; pose.reach = mouse.reach;
  if (mouse.held) {
    const p = whereIs(mouseModel.root); mouse.x = p.x; mouse.y = p.y;
    Object.assign(pose, { speed: 0, rise: 0, height: p.y }); mouseModel.step(dt, mode, cat.dir, false);
    return;
  }
  let from = 0; // what it jumps from or lands on
  if (mouse.leap) {
    const l = mouse.leap, to = l.to(); l.t += dt / 0.55;
    const k = clamp(l.t, 0, 1); mode = l.t < 0 ? 'crouch' : 'jump'; // it crouches first
    mouse.x = l.x + (to.x - l.x) * k; mouse.z = l.z + (to.z - l.z) * k; mouse.y = l.y + (to.y - l.y) * k + 4 * k * (1 - k) * (l.high ?? 40);
    from = mouse.y > y ? l.y : to.y;
    if (k === 1) { mouse.leap = null; pose.land = 1; l.end(); return; }
  } else if (mouse.perch) { mouse.vy = 0; } else if (mouse.y > 0) {
    mouse.vy -= 900 * dt; mouse.y = max(0, mouse.y + mouse.vy * dt); mode = 'jump'; if (mouse.y === 0) pose.land = 1;
  } else {
    mouse.vy = 0; mouse.z += (40 - mouse.z) * min(1, dt * 8);
    if (mouse.goal !== null) {
      const d = mouse.goal - mouse.x, way = sign(d) || mouse.dir, out = mouse.goal < 0 || mouse.goal > W;
      if (way !== mouse.dir) { mouse.dir = way; mouse.v *= 0.25; } // a sharp turn
      mouse.v = min(mouse.speed, mouse.v + 1600 * dt, out ? 1e9 : 26 + Math.sqrt(3200 * abs(d))); // off like a shot, and it brakes just before it is there
      mode = mouse.mode = mouse.gait || 'run'; mouse.x += way * min(abs(d), mouse.v * dt);
      if (abs(d) < 1) { mouse.goal = null; mouse.mode = 'sniff'; if (mouse.x < 0 || mouse.x > W) mouse.on = mouseModel.root.visible = false; }
    } else mouse.v = 0;
  }
  Object.assign(pose, { speed: dt > 0 ? abs(mouse.x - x) / dt : 0, rise: dt > 0 ? (mouse.y - y) / dt : 0, height: mouse.perch ? 0 : mouse.y, above: mouse.y - from });
  mouseModel.step(dt, mode, mouse.dir, mouse.perch || mouse.y < 2);
  place(mouseModel.root, mouse.x, mouse.y, mouse.z);
}
const slice = (x, s, y) => Object.assign(gags.cheese, { on: true, at: null, x, y, z: 37, rot: 0, big: 1.4, grow: 0, bites: 0, flip: s }); // its thick end to the side the mouse comes from
function takeCheese() { // it goes along between its teeth, or in its paws while it stands up
  const { cheese } = gags; mouse.load = true; cheese.grow = 0.85;
  cheese.at = () => {
    const up = mouse.mode === 'laugh' && !mouse.leap, p = whereIs(up ? mouseModel.paws : mouseModel.teeth), way = mouse.dir;
    return { x: p.x + way * (gags.EDGE[cheese.bites] * cheese.big - (up ? 3 : 1.6)), y: p.y - (up ? 4 : 2.6) * cheese.big, z: p.z + (up ? 3 : 0), flip: -way, rot: way * (up ? 0.25 : 0.12) };
  };
}

// ---------- acorn, torn parachute and dizzy stars ----------
const nut = { on: false, free: false, x: 0, y: 0, z: 45, vx: 0, vy: 0, t: 0 };
const nutMesh = new THREE.Group(); scene.add(nutMesh);
{
  const shell = new THREE.Mesh(petModel.sphere, petModel.vinyl('#b5702d')), cap = new THREE.Mesh(petModel.sphere, petModel.vinyl('#6b3f1d', { roughness: 0.8 })), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 4, 8), cap.material);
  shell.scale.set(5.5, 7, 5.5); cap.scale.set(6.4, 3.6, 6.4); cap.position.y = 4.2; stem.position.y = 9; nutMesh.add(shell, cap, stem);
}
const { torn } = tornModel, dizzy = { on: false, t: 0, cat: false }; // cat: the stars circle the cat instead of the pet
scene.add(tornModel.model, gags.model, work3d.laptop);
const starPic = picture((g) => { g.fillStyle = '#ffc93c'; g.strokeStyle = '#8a5a00'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 12 : 28, a = (i / 10) * PI * 2 - PI / 2; g.lineTo(32 + cos(a) * q, 32 + sin(a) * q); } g.closePath(); g.fill(); g.stroke(); });
const dizzyStars = [0, 1, 2, 3].map(() => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: starPic, transparent: true, toneMapped: false })); m.scale.setScalar(15); scene.add(m); return m; });
function prankStep(dt) {
  if (nut.on && nut.free) {
    nut.t += dt; nut.vy -= 900 * dt; nut.x += nut.vx * dt; nut.y += nut.vy * dt;
    if (nut.y < 6) { nut.y = 6; nut.vy = nut.vy < -90 ? -nut.vy * 0.4 : 0; nut.vx *= 0.8; }
    if (nut.t > 3.5 || nut.x < -20 || nut.x > W + 20) nut.on = false;
  }
  nutMesh.visible = nut.on; nutMesh.scale.setScalar(nut.free ? clamp((3.5 - nut.t) * 3, 0.01, 1) : 1);
  if (nut.on) { place(nutMesh, nut.x, nut.y, nut.z); nutMesh.rotation.z = nut.y > 7 ? nut.x * 0.05 : 1.2; }
  if (torn.on) tornModel.step(dt, FLOOR / cos(TILT), { x: pet.x, y: (pet.y + FLOOR) / cos(TILT) + PIVOT }, pet.y === 0);
  dizzy.t += dt;
  dizzyStars.forEach((m, i) => { m.visible = dizzy.on; const a = dizzy.t * 4 + (i / 4) * PI * 2; if (dizzy.on && dizzy.cat) place(m, cat.x + cos(a) * 23, cat.y + 50 + sin(a) * 3, cat.z + sin(a) * 20); else if (dizzy.on) place(m, pet.x + cos(a) * 36, pet.y + 84 + sin(a) * 4, sin(a) * 32); });
  catModel.pose.dizzy = dizzy.on && dizzy.cat;
  gags.step(dt, place);
}

// ---------- hearts and z's ----------
function picture(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const pics = {
  heart: picture((g) => { g.fillStyle = '#ff4d6d'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(-6, 28, 12, 2, 32, 20); g.bezierCurveTo(52, 2, 70, 28, 32, 56); g.stroke(); g.fill(); }),
  z: picture((g) => { g.font = '900 50px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.fillStyle = '#4361ee'; g.strokeText('z', 32, 46); g.fillText('z', 32, 46); }),
};
// comic words, and little clouds of dust
function comic(text, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 320; c.height = 128;
  g.translate(160, 66); g.rotate(-0.07); g.font = 'italic 900 82px "Segoe UI Black", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = '#0b4f48'; g.lineWidth = 26; g.strokeText(text, 0, 0, 280); g.strokeStyle = '#fff'; g.lineWidth = 13; g.strokeText(text, 0, 0, 280); g.fillStyle = color; g.fillText(text, 0, 0, 280);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wide = 2.5; return t;
}
for (const [name, text, color] of [['bonk', 'BONK!', '#f4845f'], ['snap', 'SNAP!', '#e02b3c'], ['splat', 'SPLAT!', '#f4845f'], ['whoops', 'WHOOPS!', '#e0a010'], ['pow', 'POW!', '#e02b3c'], ['what', '!', '#e02b3c'], ['copied', 'COPIED!', '#14857b'], ['huh', '?', '#14857b'], ['haha', 'HA HA!', '#14857b'], ['eek', 'EEK!', '#e0408a']]) pics[name] = comic(text, color);
pics.dust = picture((g) => { for (const [x, y, r] of [[19, 40, 18], [44, 41, 19], [32, 24, 20]]) { const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.7, 'rgba(226,230,240,.8)'); q.addColorStop(1, 'rgba(200,206,220,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill(); } });
pics.key = picture((g) => { g.fillStyle = '#0b4f48'; g.beginPath(); g.roundRect(6, 8, 52, 50, 12); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(11, 10, 42, 38, 9); g.fill(); g.fillStyle = '#f4845f'; for (const x of [21, 32, 43]) { g.beginPath(); g.arc(x, 29, 4, 0, PI * 2); g.fill(); } });
pics.sweat = picture((g) => { g.fillStyle = '#5cc8ff'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(38, 20, 52, 30, 52, 42); g.arc(32, 42, 20, 0, PI); g.bezierCurveTo(12, 30, 26, 20, 32, 6); g.closePath(); g.stroke(); g.fill(); g.fillStyle = '#ffffffc0'; g.beginPath(); g.ellipse(25, 44, 4, 8, 0.4, 0, 7); g.fill(); });
pics.spark = picture((g) => { g.fillStyle = '#ffd23d'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 - PI / 2, d = i % 2 ? 11 : 26; g[i ? 'lineTo' : 'moveTo'](32 + cos(a) * d, 33 + sin(a) * d); } g.closePath(); g.stroke(); g.fill(); });
pics.ring = picture((g) => { g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); g.arc(32, 32, 25, 0, 7); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#f4845f'; g.stroke(); });
pics.click = picture((g) => { g.strokeStyle = '#f4845f'; g.lineWidth = 5; g.lineCap = 'round'; for (const a of [-2.7, -1.95, -1.2]) { g.beginPath(); g.moveTo(24 + cos(a) * 11, 26 + sin(a) * 11); g.lineTo(24 + cos(a) * 21, 26 + sin(a) * 21); g.stroke(); } g.fillStyle = '#fff'; g.strokeStyle = '#0b4f48'; g.lineJoin = 'round'; g.beginPath(); for (const [x, y] of [[24, 24], [24, 56], [32, 48], [38, 60], [45, 57], [39, 45], [50, 44]]) g.lineTo(x, y); g.closePath(); g.stroke(); g.fill(); });
const say = (word, x, y, size = 34) => puff(word, x, y, size);
const dust = (x, y = 8, n = 4) => { for (let i = 0; i < n; i++) puff('dust', x + rand(-26, 26), y + rand(-4, 14), rand(24, 38)); };
const puffs = [];
function puff(kind, x, y, size = 18) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pics[kind], transparent: true, depthTest: false, toneMapped: false }));
  scene.add(s); puffs.push({ s, kind, x, y, size, t: 0, sway: rand(0, 6) });
}
const hearts = (x, y, n = 3) => { for (let i = 0; i < n; i++) puff('heart', x + rand(-22, 22), y + rand(-6, 16), rand(13, 20)); };
function puffStep(dt) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i]; p.t += dt / 1.9;
    if (p.t >= 1) { scene.remove(p.s); p.s.material.dispose(); puffs.splice(i, 1); continue; }
    place(p.s, p.x + sin(p.sway + p.t * 6) * 7, p.y + p.t * 52, 80);
    { const q = p.size * min(1, p.t * 7) * (pics[p.kind].wide ? 1 + 0.35 * max(0, 1 - p.t * 6) : 1); p.s.scale.set(q * (pics[p.kind].wide || 1), q, 1); } p.s.material.opacity = min(1, (1 - p.t) * 2.5);
  }
}

// ---------- the letter you type, one at a time in a bubble above its head ----------
const INK = ['#e0408a', '#4361ee', '#14857b', '#f4845f', '#8a4fd0', '#d99000'];
const tip = { on: 0, v: 0, x: 0, y: 0, lean: 0, squash: 0, sv: 0, shake: 0, rest: 9, queue: [], at: -99, n: 0, one: null, old: [] };
const glyphs = new Map(); // pictures of letters, made once
function glyph(key, ink) {
  const id = key + ink; if (glyphs.has(id)) return glyphs.get(id);
  if (glyphs.size > 150) { for (const t of glyphs.values()) t.dispose(); glyphs.clear(); }
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128;
  g.lineJoin = g.lineCap = 'round'; g.strokeStyle = g.fillStyle = ink; g.lineWidth = 11; g.beginPath();
  if (key === '') { g.arc(64, 64, 17, 0, 7); g.fill(); } // hidden
  else if (key === 'space') { g.moveTo(26, 62); g.lineTo(26, 84); g.lineTo(102, 84); g.lineTo(102, 62); g.stroke(); }
  else if (key === 'enter') { g.moveTo(98, 34); g.lineTo(98, 74); g.lineTo(32, 74); g.moveTo(52, 52); g.lineTo(30, 74); g.lineTo(52, 96); g.stroke(); }
  else if (key === 'back') { g.moveTo(46, 32); g.lineTo(108, 32); g.lineTo(108, 96); g.lineTo(46, 96); g.lineTo(18, 64); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(62, 50); g.lineTo(88, 78); g.moveTo(88, 50); g.lineTo(62, 78); g.stroke(); }
  else { g.font = '900 98px "Segoe UI Black", "Segoe UI", "Nirmala UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText(key), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent; g.fillText(key, 64, 64 + (up - down) / 2, 112); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; glyphs.set(id, t); return t;
}
const sprite = (map, order) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, toneMapped: false })); o.renderOrder = order; o.visible = false; scene.add(o); return o; };
const bubble = sprite((() => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 256;
  const path = (d) => { g.beginPath(); g.roundRect(30 - d, 18 - d, 196 + d * 2, 172 + d * 2, 56 + d); g.moveTo(100 - d, 186); g.quadraticCurveTo(122, 206, 128, 240 + d); g.quadraticCurveTo(134, 206, 156 + d, 186); g.closePath(); };
  g.fillStyle = '#0b4f48'; path(9); g.fill(); const w = g.createLinearGradient(0, 18, 0, 200); w.addColorStop(0, '#ffffff'); w.addColorStop(1, '#dff6f1'); g.fillStyle = w; path(0); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(72, 46, 20, 9, -0.5, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})(), 20);
function letter(key) { // comes in one by one, in the order you typed
  if (saver || drag || board.up) return;
  tip.at = work.t; tip.queue.push(key); if (tip.queue.length > 14) tip.queue.shift();
}
function tipNext() {
  const key = tip.queue.shift(); tip.n++;
  if (tip.one) { tip.one.out = 0.001; tip.old.push(tip.one); }
  tip.one = { s: sprite(glyph(key, INK[tip.n % INK.length]), 21), key, t: 0, out: 0, side: tip.n % 2 ? 1 : -1 };
  tip.rest = 0; tip.sv += key === 'enter' ? 11 : 6; petModel.S.antV += tip.one.side * 5; // the antenna bobs along
  if (key === 'back') tip.shake = 1; if (key === 'enter') for (let i = 0; i < 4; i++) puff('spark', tip.x + rand(-30, 30), tip.y + rand(-8, 26), rand(11, 17));
}
function tipStep(dt) {
  tip.rest += dt; if (tip.queue.length && (saver || drag || board.up)) tip.queue.length = 0;
  if (tip.queue.length && (!tip.one || tip.one.t > max(0.07, 0.24 / tip.queue.length))) tipNext(); // hurries when you type fast
  if (tip.one && !tip.queue.length && tip.one.t > 0.75) { tip.one.out = 0.001; tip.old.push(tip.one); tip.one = null; }
  const want = tip.one || tip.queue.length || tip.rest < 1.15 ? 1 : 0;
  if (!want && tip.on < 0.02 && !tip.old.length) { tip.on = tip.v = 0; bubble.visible = false; return; }
  for (let left = dt; left > 0; left -= 0.01) { const h = min(0.01, left); tip.v += ((want - tip.on) * 420 - tip.v * (want ? 22 : 40)) * h; tip.on = max(0, tip.on + tip.v * h); tip.sv += (-tip.squash * 520 - tip.sv * 17) * h; tip.squash += tip.sv * h; }
  tip.shake = max(0, tip.shake - dt * 3.4);
  // above the head; beside it when the cat, the wall or the parachute is in the way
  const beside = cat.riding || pet.y > 20 || speaking(), way = pet.y > 20 && hang.wall && hang.on ? -pet.dir : pet.x > W - 130 ? -1 : 1, gx = pet.x + (beside ? way * 68 : 0), gy = min(H - 34, pet.y + (beside ? 92 : 119));
  const k = tip.on < 0.1 ? 1 : 1 - Math.exp(-dt * 13); tip.x += (gx - tip.x) * k; tip.y += (gy - tip.y) * k; tip.lean += ((beside ? way * -0.5 : clamp((tip.x - gx) * 0.012, -0.3, 0.3)) - tip.lean) * k;
  const wob = sin(tip.shake * 26) * tip.shake * 5, float = sin(work.t * 3) * 1.6, size = 58 * tip.on, q = clamp(tip.squash, -0.3, 0.3);
  bubble.visible = tip.on > 0.02; bubble.scale.set(size * (1 + q), size * (1 - q), 1); bubble.material.rotation = tip.lean + sin(work.t * 2.1) * 0.035; place(bubble, tip.x + wob, tip.y + float, 90);
  for (const o of tip.one ? [...tip.old, tip.one] : tip.old) {
    o.t += dt; if (o.out) o.out += dt;
    const e = min(1, o.t / 0.16), pop = o.out ? 1 + o.out * 3 : 1 + 0.45 * sin(e * PI) * (1 - e * 0.4), gone = min(1, o.out / 0.13);
    o.s.visible = tip.on > 0.1; o.s.scale.setScalar(34 * tip.on * min(1, 0.25 + e) * pop); o.s.material.opacity = 1 - gone; o.s.material.rotation = o.side * (0.7 * (1 - e) ** 2 - gone * 0.6) + tip.lean * 0.3;
    place(o.s, tip.x + wob + o.side * (gone * 9 + (1 - e) * -8), tip.y + float + 6 - (1 - e) ** 2 * 26 + gone * 24, 91);
  }
  tip.old = tip.old.filter((o) => { if (o.out < 0.13) return true; scene.remove(o.s); o.s.material.dispose(); return false; });
}

// ============================================================
//  What they do. Each activity is a little script that runs a bit every frame.
// ============================================================
function* wait(s) { while (s > 0) s -= yield; }
function* until(test, limit = 6) { while (!test() && limit > 0) limit -= yield; }
function* go(x, mode = 'walking', speed = SPEED.walk) {
  x = clamp(x, 45, W - 45);
  while (abs(x - pet.x) > 1) {
    const d = x - pet.x; setPet(mode, sign(d));
    pet.x += sign(d) * min(abs(d), speed * (yield));
  }
}
// somewhere else on the ground: anywhere from edge to edge, but never just next door
function farSpot(least = 0.3) {
  const a = 60, b = W - 60, gap = (b - a) * least, left = max(0, pet.x - gap - a), right = max(0, b - pet.x - gap);
  const r = rand(0, left + right);
  return left + right === 0 ? rand(a, b) : r < left ? a + r : pet.x + gap + (r - left);
}

function* land() {
  pet.y = 0; setPet('landing'); yield* wait(0.55);
  setPet('idle');
  if (cat.riding) { yield* wait(0.3); hopOff(); yield* until(() => !cat.leap, 2); }
}
// The mouse sneaks up while they fly and throws an acorn at the parachute
function* ambush(plan) {
  const side = pet.x < W / 2 ? -1 : 1;
  Object.assign(mouse, { on: true, x: side < 0 ? -30 : W + 30, y: 0, z: 40, speed: SPEED.mouse, held: false, leap: null, load: false, reach: 19 });
  for (;;) {
    mouse.goal = clamp(pet.x + side * 150, 60, W - 60);
    yield;
    if (abs(mouse.x - clamp(pet.x + side * 150, 60, W - 60)) < 14 || pet.y < 300) break;
  }
  Object.assign(mouse, { goal: null, mode: 'aim', dir: -side }); watch = mouse;
  Object.assign(nut, { on: true, free: false, t: 0, z: 45 });
  for (let t = 0; t < 0.6; t += yield) { nut.x = mouse.x - side * 12; nut.y = 18; }
  mouse.mode = 'throw';
  const x0 = nut.x, y0 = nut.y, to = () => (plan === 'hit' ? [pet.x + side * 20, pet.y + 160] : [pet.x - side * 130, pet.y + 235]);
  for (let t = 0; t < 0.7; t += yield) { const k = t / 0.7, [x, y] = to(); nut.x = x0 + (x - x0) * k; nut.y = y0 + (y - y0) * k + sin(k * PI) * 50; if (k > 0.4) mouse.mode = plan === 'hit' ? 'laugh' : 'sniff'; }
  Object.assign(nut, plan === 'hit' ? { free: true, vx: -side * 40, vy: 60, z: -20 } : { free: true, vx: -side * 220, vy: 120 }); // a hit goes right through the cloth
  if (plan === 'hit') return true;
  yield* wait(0.9); watch = null; mouseEscapes(); // missed: better run!
  return false;
}
function* crash() { // no parachute any more: both tumble down
  tornModel.start(mouse.x < pet.x ? -1 : 1); // the hole opens and the rips spread
  petModel.S.open = petModel.S.openV = 0; petModel.look.lean = 0; setPet('dragging');
  let v = SPEED.fall;
  for (let s = 0; s < 0.42 && pet.y > 0;) { const dt = yield; s += dt; v += 260 * dt; pet.y = max(0, pet.y - v * dt); } // "uh-oh": it still holds a little air
  const side = pet.x < W / 2 ? 1 : -1;
  detach(); cat.vy = 170; cat.vx = (mouse.x > pet.x ? -1 : 1) * 80; order('follow');
  if (pet.x < 140 || pet.x > W - 140) cat.vx = side * 80;
  while (pet.y > 0) { const dt = yield; v = min(v + 850 * dt, 640); pet.y -= v * dt; }
  pet.y = 0; setPet('landing'); petModel.S.sqV = -11; yield* wait(0.45);
  setPet('dizzy'); dizzy.on = true; order('stay', { pose: 'sit', dir: sign(mouse.x - cat.x) }); yield* wait(1.9); dizzy.on = false;
  const to = sign(mouse.x - pet.x) || 1; // "get it!"
  setPet('patting', to); order('stay', { pose: 'crouch', dir: sign(mouse.x - cat.x) }); yield* wait(0.9);
  now = 'revenge'; yield* hunt();
}
function* fall(target, force) { // a big drop opens the parachute; a tiny drop just plops down
  if (pet.y > 60) {
    setPet('falling');
    // glide towards a random part of the ground, so they land somewhere new each time
    const time = pet.y / SPEED.fall, goal = clamp(target ?? farSpot(0.2), 90, W - 90);
    const drift = clamp((goal - pet.x) / time, -SPEED.drift, SPEED.drift);
    const luck = Math.random(), plan = force || (luck < PRANK.hit ? 'hit' : luck < PRANK.hit + PRANK.miss ? 'miss' : null);
    const trick = plan && target === undefined && cat.riding && !mouse.on && pet.y > 480 ? ambush(plan) : null;
    trick?.next();
    let v = 0, t = 0;
    while (pet.y > 0) {
      const dt = yield; t += dt;
      v += (drift - v) * min(1, dt * 1.2);
      petModel.look.lean = v / SPEED.drift;
      pet.x = clamp(pet.x + (v + cos(t * 2) * 32) * dt, 80, W - 80); pet.y -= SPEED.fall * dt;
      if (trick?.next(dt).value === true) { yield* crash(); return; }
    }
    petModel.look.lean = 0;
    if (trick && mouse.on) { watch = null; if (!nut.free) nut.on = false; mouseEscapes(); }
  } else {
    let v = 0; setPet('dropping');
    while (pet.y > 0) { const dt = yield; v += 2600 * dt; pet.y -= v * dt; }
  }
  yield* land();
}

// The cat always catches the mouse and brings it to the pet
function* hunt() {
  // the chase: a few dashes with sharp turns, then the mouse gets tired
  const chase = () => { order('goto', { x: () => { cat.there = false; return mouse.x - (sign(mouse.x - cat.x) || 1) * 30; }, run: true }); };
  chase(); mouse.speed = SPEED.mouse;
  for (let n = 0, dashes = 2 + Math.floor(rand(0, 2)); n < dashes; n++) {
    const away = n === 0 ? sign(mouse.x - cat.x) || 1 : mouse.x < W / 2 ? 1 : -1;
    const room = away > 0 ? W - 70 - mouse.x : mouse.x - 70;
    mouse.goal = mouse.x + away * room * rand(0.65, 1);
    let missed = false;
    for (let t = 0; mouse.goal !== null && t < 9;) {
      t += yield;
      const d = mouse.x - cat.x;
      if (!missed && !cat.leap && abs(d) < 75 && sign(d) !== mouse.dir) { // it slips right under the cat
        missed = true; const x = clamp(cat.x + sign(d) * 95, 30, W - 30);
        leap(() => ({ x, y: 0, z: CAT_Z, r: 0 }), 0.45, 55);
      }
    }
  }
  mouse.goal = clamp(mouse.x + (mouse.x < W / 2 ? 1 : -1) * W * 0.5, 60, W - 60); mouse.speed = 95;
  yield* until(() => !cat.leap && abs(mouse.x - cat.x) < 85, 14);
  order('stay', { pose: 'crouch' });
  let caught = false;
  leap(() => ({ x: clamp(mouse.x - cat.dir * 24, 20, W - 20), y: 0, z: CAT_Z, r: 0 }), 0.42, 38, () => { mouseHeldBy(catModel.mouth, 'caught'); setCat('crouch'); caught = true; });
  mouse.goal = null; mouse.mode = 'sniff'; yield* wait(0.24); fun.dip = 1; // head down, teeth first
  yield* until(() => caught, 2); yield* wait(0.3); fun.dip = 0; order('stay', { pose: 'sit' }); // picks it up by the neck, and lifts its head
  setPet('happy'); yield* wait(0.9);

  // they meet, and the cat hands it over
  const side = sign(cat.x - pet.x) || 1, clear = clamp(pet.x, 90, W - 90);
  order('goto', { x: () => pet.x + side * 62, run: abs(cat.x - pet.x) > 420, then: 'sit', face: () => -side });
  if (abs(cat.x - pet.x) > 320) yield* go((cat.x + pet.x) / 2); else if (clear !== pet.x) yield* go(clear);
  setPet('idle', side); cat.there = false; yield* until(() => cat.there, 14);
  yield* wait(0.5);
  mouseFree(); petModel.look.carrying = true;
  let given = false;
  mouse.leap = { t: 0, x: mouse.x, y: mouse.y, z: mouse.z, to: () => whereIs(saddle), end: () => { mouseHeldBy(saddle, 'proud'); given = true; } };
  setPet('holding'); yield* until(() => given, 2);
  order('stay', { pose: 'happy', dir: -side }); hearts(pet.x, 110); yield* wait(1.4);
  hearts(cat.x, 50, 2); yield* wait(1.1);

  // no harm done: it hops down and runs home
  mouseFree(); petModel.look.carrying = false;
  const x = clamp(pet.x - side * 60, 30, W - 30);
  mouse.leap = { t: 0, x: mouse.x, y: mouse.y, z: mouse.z, to: () => ({ x, y: 0, z: 40 }), end: mouseEscapes };
  setPet('patting', side); hearts(cat.x, 50, 2); yield* wait(1.8);
  watch = null;
}

// ---------- cat and mouse tricks ----------
const fun = catModel.pose; // flat, splat and spin bend the cat like in a cartoon
function calm() { fun.worry = fun.dip = 0; mouse.load = false; gags.clear(); work3d.show(false); petSees = false; Object.assign(fun, { flat: 0, splat: 0, spin: 0 }); dizzy.on = dizzy.cat = false; }
function* tween(dur, f) { for (let t = 0; t < dur;) { t += yield; f(min(1, t / dur)); } }
function* boing(how, hold) { // squashed for a moment, then it wobbles back into shape
  fun[how] = 1; yield* wait(hold);
  yield* tween(0.75, (k) => { fun[how] = cos(k * 15) * (1 - k) ** 2; }); fun[how] = 0;
}
function* stage() { // the side with the most room, a little away from the pet
  setPet('idle'); order('follow'); yield* until(() => !mouse.on && !cat.leap, 8);
  const s = pet.x < W / 2 ? 1 : -1;
  return [s, clamp(pet.x + s * 250, 150, W - 150)];
}
function mouseIn(side) { Object.assign(mouse, { on: true, x: side > 0 ? W + 30 : -30, y: 0, z: 40, vy: 0, v: 0, goal: null, held: false, leap: null, perch: false, hidden: false, gait: null, load: false, reach: 0, mode: 'run' }); watch = mouse; }
function* mouseTo(x, speed = SPEED.mouse, gait = null) { Object.assign(mouse, { goal: x, speed, gait }); yield* until(() => mouse.goal === null, 30); mouse.gait = null; }
function* catTo(x, run, then, face) { order('goto', { x: () => x, run, then, face: () => face }); yield* until(() => cat.there, 30); }
function* stars(s) { dizzy.on = dizzy.cat = true; order('stay', { pose: 'sit' }); yield* wait(s); dizzy.on = dizzy.cat = false; }
function mouseHop(x, y, z, end, high) { Object.assign(mouse, { goal: null, perch: false }); mouse.leap = { t: -0.24, x: mouse.x, y: mouse.y, z: mouse.z, to: () => ({ x, y, z }), end, high }; }

function* payback() { // the mouse runs for it; sometimes the cat gets it after all
  const to = sign(mouse.x - cat.x) || 1;
  order('stay', { pose: 'crouch', dir: to }); say('what', cat.x, 62, 30); mouse.mode = 'sniff'; yield* wait(0.7);
  if (Math.random() < REVENGE) { gags.clear(); mouse.load = false; yield* hunt(); return; }
  Object.assign(mouse, { goal: to > 0 ? W + 40 : -40, speed: SPEED.mouse, gait: null });
  order('goto', { x: () => clamp(mouse.x - to * 45, 40, W - 40), run: true, then: 'run', face: () => to });
  for (let t = 0; mouse.on && t < 14;) { cat.there = false; t += yield; }
  watch = null; order('stay', { pose: 'swipe', dir: to }); yield* wait(0.8);
  yield* comfort();
}
function* comfort() { // poor cat: back to the pet for a cuddle
  gags.clear(); watch = null;
  const s = pet.x > W - 120 ? -1 : pet.x < 120 ? 1 : sign(cat.x - pet.x) || 1;
  yield* catTo(pet.x + s * 56, abs(cat.x - pet.x) > 500, 'happy', -s);
  setPet('patting', s); for (let i = 0; i < 3; i++) { hearts(cat.x, 48, 1); yield* wait(0.6); }
}
const laugh = () => { mouse.mode = 'laugh'; say('haha', mouse.x, mouse.y + 54, 26); };

// ---------- watching you work ----------
const work = { t: 0, last: -99, rest: 0, badge: -99, n: 0, reacts: true, moved: -99, typed: -99, clicked: -99, quiet: 0, spot: null, x: 0, y: 0 };
const page = { on: false, t: 0, x: 0, y: 0, x0: 0, y0: 0 }; scene.add(work3d.page);
// You typed or clicked: everything stops at once. On the floor they come to attention; high up they hang there and carry on later.
const hang = { on: false, t: 0, x: 0, y: 0, mode: '', wall: false };
const wantsNotes = () => work.t - work.typed < 0.5 && work.t > work.rest, wantsLens = () => work.t - work.clicked < 0.5;
let chosen = false; // picked from the menu: never cancelled, but high up they still pause and hang there
function react() {
  if ((chosen && (pet.y === 0 || work.t < work.quiet)) || hang.on || drag || board.up || now === 'sign' || !(wantsNotes() || wantsLens())) return;
  const kind = wantsNotes() ? 'work' : 'track';
  if (pet.y === 0) {
    if (now === 'work' || now === 'think' || now === kind) return;
    const quick = ['idle', 'stroll', 'track'].includes(now) && !cat.riding;
    if (cat.leap) { cat.leap = null; cat.vy = cat.vx = 0; petModel.look.carrying = false; }
    start((function* () { if (!quick) { setPet('alert'); if (!cat.riding) order('stay', { pose: 'crouch', dir: sign(pet.x - cat.x) }); say('what', pet.x, 92, 32); yield* wait(0.3); } yield* life(kind); })());
    now = kind; return;
  }
  const wall = ['climbing', 'perched'].includes(pet.mode) && pet.y > 20;
  if (!wall && !(pet.mode === 'falling' && pet.y > 150 && petModel.S.open > 0.7 && !(nut.on && !nut.free))) return;
  Object.assign(hang, { on: true, t: 0, x: pet.x, y: pet.y, mode: pet.mode, wall });
  petModel.look.tool = kind === 'work' ? 'notes' : 'lens'; petModel.look.alert = 1; setPet(wall ? 'hanging' : 'hovering', pet.dir); say('what', pet.x + (wall ? -pet.dir * 26 : 52), pet.y + (wall ? 88 : 48), 32);
}
function hangStep(dt) {
  hang.t += dt; const soft = min(1, hang.t);
  if (hang.wall) pet.y = max(1, hang.y - 6 * (1 - Math.exp(-hang.t * 7))); // the grip slips a little, then holds
  else { pet.y = hang.y + sin(hang.t * 1.7) * 6 * soft; pet.x = clamp(hang.x + sin(hang.t * 1.1) * 9 * soft, 80, W - 80); } // a warm wind holds them up
  if (hang.wall && hang.t > 0.25 && !cat.riding && !cat.leap && !cat.held && (cat.wall ? pet.y - cat.y < 150 : cat.y === 0 && pet.y < 170 && abs(cat.x - pet.x) < 170)) mount(-pet.dir * 46); // the cat hops onto its head to watch too
  if (wantsNotes()) petModel.look.tool = 'notes'; else if (work.t - work.typed > 3 && wantsLens()) petModel.look.tool = 'lens';
  const notes = petModel.look.tool === 'notes', long = notes && hang.t > 90;
  if (!long && (notes ? work.t - work.last < 3.2 : work.t - work.clicked < 2.5)) return;
  if (long) work.rest = work.t + rand(12, 18);
  hang.on = false; setPet(hang.mode, pet.dir); // on with the climb or the flight, right where they stopped
}
// Rub them with your mouse and they enjoy it; wiggle it near the cat and it wants to play. Neither stops what they are doing, except the game.
const rub = { pet: 0, cat: 0, heart: 0 }, tease = { way: 0, turns: [], at: -99, rest: 0 };
function touch(dx, d) {
  const on = under();
  if (on === 'pet' || on === 'cat') {
    rub[on] = min(160, rub[on] + d);
    if (rub[on] > 90) {
      if (on === 'cat') fun.purr = 1; else petModel.look.tickle = 1;
      if (work.t > rub.heart) { rub.heart = work.t + 0.55; const [x, y] = on === 'cat' ? catMiddle() : [pet.x, pet.y + 60]; hearts(x, y + 24, 1); }
    }
    return;
  }
  if (abs(dx) < 5 || cursor.y > 190 || abs(cursor.x - cat.x) > 260 || cat.y > 90) return;
  if (sign(dx) !== tease.way) { tease.way = sign(dx); tease.turns = tease.turns.filter((q) => work.t - q < 1.3).concat(work.t); }
  if (tease.turns.length < 4) return; // to and fro, not just passing by
  tease.at = work.t;
  if (work.reacts && work.t > tease.rest && !chosen && !hang.on && !board.up && pet.y === 0 && cat.y === 0 && !cat.riding && !cat.leap && !cat.held && !mouse.on && !drag && ['idle', 'stroll', 'prowl'].includes(now)) { start(life('play')); }
}
const ripple = { t: 1, x: 0, y: 0, s: null }; // a ring where you clicked
// What deserves their eyes now: a flying page, the place you type, or your moving mouse
function focus() {
  if (page.on) return page;
  if (work.spot && work.t - work.typed < 3 && work.typed >= work.moved - 0.4) return (now === 'work' || hang.on) && work.t % 3.4 < 0.45 ? { x: pet.x + 6, y: pet.y + 12 } : work.spot; // now and then a look at the notes
  return work.reacts && work.t - work.moved < 1.5 ? cursor : null;
}
function focusStep(dt) {
  const dx = cursor.x - work.x, d = hypot(dx, cursor.y - work.y); work.x = cursor.x; work.y = cursor.y;
  if (d > 1.5 && !drag) { work.moved = work.t; touch(dx, d); }
  rub.pet *= 1 - min(1, dt * 0.9); rub.cat *= 1 - min(1, dt * 0.9);
  react();
  if (!ripple.s) { ripple.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pics.ring, transparent: true, depthTest: false, toneMapped: false })); scene.add(ripple.s); }
  ripple.t = min(1, ripple.t + dt / 0.5); ripple.s.visible = ripple.t < 1; ripple.s.scale.setScalar(14 + 34 * (1 - (1 - ripple.t) ** 3)); ripple.s.material.opacity = 0.9 * (1 - ripple.t); place(ripple.s, ripple.x, ripple.y, 80);
  if (!page.on) return;
  page.t += dt / 0.95; const k = min(1, page.t), e = k * k * (3 - 2 * k);
  page.x = page.x0 + (pet.x + 4 - page.x0) * e; page.y = page.y0 + (pet.y + 22 - page.y0) * e + sin(k * PI) * 46;
  place(work3d.page, page.x, page.y, 70); work3d.page.rotation.set(0, sin(k * PI * 2) * 0.7, (1 - e) * sin(k * 9) * 0.35); work3d.page.scale.setScalar(max(0.01, min(1, k * 7) * (1 - 0.45 * e)));
  if (k === 1) { page.on = false; petModel.look.jot = 1; petModel.look.alert = 1; petModel.S.pop = 1; petModel.S.sqV = -3; puff('copied', pet.x, pet.y + 86, 30); }
  work3d.page.visible = page.on;
}
function copied() { // only that something was copied, never what
  const from = work.spot || cursor;
  Object.assign(page, { on: true, t: 0, x0: clamp(from.x, 20, W - 20), y0: clamp(from.y, 20, H - 30) }); page.x = page.x0; page.y = page.y0;
}
const working = () => work.t - work.last < 4 && work.t > work.rest;
function noticed(kind) { // you pressed a key or a mouse button, or copied something
  if (speech?.isDay() && speech.age() > 700 && (kind !== 'click' || !over)) speech.close(null); // back to work
  if (saver) return;
  if (kind === 'click' && (over || drag || work.t < work.quiet)) return; // that click was for the pets themselves, or for their menu
  work.n++;
  if (kind === 'click') { work.moved = work.clicked = work.t; Object.assign(ripple, { t: 0, x: cursor.x, y: cursor.y }); if (now === 'work' || hang.on) work.last = work.t; } else work.last = work.typed = work.t;
  if (kind === 'copy') copied();
  if (kind !== 'click') { petModel.look.jot = 1; if (work3d.ready() && !lap.owed) catTypes(); else { lap.owed = min(8, lap.owed + 1); if (!work3d.busy()) fun.tap[work.n % 2] = 1; } } else petModel.look.alert = 1;
  if (kind !== 'copy' && work.t - work.badge > 1.1 && !(kind === 'type' && work.t - tip.at < 3)) { work.badge = work.t; puff(kind === 'type' ? 'key' : 'click', cat.riding || hang.wall && hang.on ? pet.x + rand(56, 66) * (hang.on && hang.wall ? -pet.dir : 1) : pet.x + rand(24, 44) * (cat.x > pet.x ? -1 : 1), pet.y + (cat.riding ? 58 : 84), 21); }
  react();
}
// The cat's laptop stands in front of the cat. On the wall or under the parachute it is a small one on the pet's head.
const LAP = 80, lap = { x: 0, y: 0, z: 0, dir: 1, size: 1, owed: 0, next: 0 };
function catTypes() { fun.tap[lap.next = 1 - lap.next] = 1; work3d.tap(); }
work3d.events.land = () => { if (lap.size === 1) for (const s of [-1, 1]) puff('dust', lap.x + s * 27, 5, rand(10, 14)); };
work3d.events.boot = () => { for (let i = 0; i < 4; i++) puff('spark', lap.x + rand(-20, 20), lap.y + 26 * lap.size + rand(-6, 14), rand(8, 13)); };
function lapStep(dt) {
  if (hang.on) work3d.show(cat.riding && petModel.look.tool === 'notes' && hang.t > 0.5); else if (cat.riding) work3d.show(false); // put away before they climb or fly on
  const off = cat.riding ? 0 : max(abs(lap.x - cat.x), lap.y); if (off > 160) work3d.gone(); // they are somewhere else now, for example on another screen
  if (!work3d.busy() || cat.riding) { // where it goes; once it stands on the floor it stays there
    const up = cat.riding, c = up ? whereIs(saddle) : cat;
    Object.assign(lap, { dir: cat.dir, size: up ? 0.6 : 1, x: c.x + (up ? sin(petModel.S.yaw) * 20 : 0), y: up ? c.y - 2 : 0, z: c.z + (up ? 27 : 28) });
  }
  if (!work3d.busy() && now !== 'work' && !hang.on) lap.owed = 0;
  if (lap.owed && work3d.ready() && (lap.wait = (lap.wait || 0) - dt) < 0) { lap.owed--; lap.wait = 0.05; catTypes(); } // catches up with what the pet wrote while the laptop was starting
  work3d.step(dt, lap.dir, lap.size, off > 8); fun.open = work3d.lifting(); fun.lap = cat.riding && work3d.busy();
  if (work3d.busy()) { const k = work3d.out(), [cx, cy] = catMiddle(); place(work3d.laptop, cx + (lap.x - cx) * k, cy * (1 - k) + lap.y * k + sin(k * PI) * 34 * lap.size, lap.z + (1 - k) * 12); }
}
let lastWall = 0;
const acts = {
  *work() { // the pet takes notes and the cat types along, for as long as you are busy
    if (work.t - work.last > 4) work.last = work.t;
    const s = pet.x > W - LAP - 55 ? -1 : pet.x < LAP + 55 ? 1 : sign(cat.x - pet.x) || 1;
    setPet('noting'); order('goto', { x: () => pet.x + s * LAP, run: true, then: 'type', face: () => -s });
    yield* until(() => cat.there, 12); work3d.show(true);
    const from = work.t;
    while (work.t - work.last < 5 && work.t - from < 90) yield;
    if (work.t - from >= 90) work.rest = work.t + rand(12, 18); // now and then they need to play too
    work3d.show(false); setPet('happy'); order('stay', { pose: 'happy' }); yield* wait(0.9);
  },

  *think() { // reading your day together with Claude
    const s = pet.x > W / 2 ? -1 : 1; setPet('noting'); order('goto', { x: () => pet.x + s * LAP, then: 'type', face: () => -s });
    for (let t = 0, i = 0; work.thinking && t < 200; t += 0.16, i++) { petModel.look.jot = 1; if (cat.there) { work3d.show(true); if (work3d.ready() && i % 9 < 7) catTypes(); } if (i % 14 === 6) puff('huh', pet.x + 30, 84, 24); yield* wait(0.16); }
    work3d.show(false); setPet('happy'); order('stay', { pose: 'happy' }); yield* wait(0.9);
  },

  *track() { // you clicked: for a moment the pet follows it with a magnifying glass and the cat stalks it along the floor
    const gap = 75, side = () => sign(cursor.x - cat.x) || 1; let goal = cat.x;
    order('goto', { x: () => goal, run: true, then: 'crouch', face: side });
    while (work.t - work.clicked < 2.5) {
      const far = cursor.x - pet.x, off = abs(cursor.x - cat.x), close = pet.mode === 'walking' ? 230 : 380;
      if (cat.there && (off > 190 || (off < 45 && cursor.y < 120))) { goal = clamp(cursor.x - side() * gap, 40, W - 40); if (abs(goal - cat.x) > 12) cat.there = false; } // never sits right under your mouse
      cat.order.then = off < 150 && cursor.y < 260 ? 'swipe' : 'crouch';
      if (abs(far) > close && pet.x + sign(far) * 60 > 60 && pet.x + sign(far) * 60 < W - 60) { setPet('walking', sign(far)); pet.x += sign(far) * SPEED.walk * (yield); } else { setPet('tracking'); yield; }
    }
    order('stay', { pose: 'sit' }); setPet('idle'); yield* wait(0.4);
  },

  *stroll() {
    order('follow');
    yield* go(farSpot());
    setPet('idle'); yield* wait(rand(0.8, 2.2));
  },

  *climb() {
    // usually the other wall than last time
    const dir = lastWall ? (Math.random() < 0.75 ? -lastWall : lastWall) : Math.random() < 0.5 ? -1 : 1;
    lastWall = dir;
    const wallX = dir > 0 ? W - WALL : WALL, top = H - 118; // leaves room for the cat on its head
    order('follow');
    while (abs(wallX - pet.x) > 1) { setPet('scurrying', dir); pet.x += sign(wallX - pet.x) * min(abs(wallX - pet.x), SPEED.run * (yield)); }
    order('climb', { dir });
    setPet('climbing', dir);
    while (pet.y < top) pet.y = min(top, pet.y + SPEED.climb * (0.3 + 1.4 * sin((pet.y / 23 + 0.1) * PI) ** 2) * (yield)); // each pull lifts it, then it reaches
    setPet('perched', dir);
    yield* until(() => cat.riding || (cat.wall && cat.there), 12); // wait for the cat, then it jumps on
    yield* wait(0.5);
    if (cat.wall) { mount(-dir * 46); yield* until(() => cat.riding, 2); yield* wait(0.6); }
    setPet('jumping', dir);
    const vx = -dir * rand(150, 240); let vy = 60;
    for (let t = 0; vy > -130 || t < 0.55;) { // leap away with a flip, then pop the parachute
      const dt = yield; t += dt; vy -= 620 * dt; pet.x += vx * dt; pet.y += vy * dt;
      if (pet.y < 40) break;
    }
    order('follow');
    yield* fall();
  },

  *prowl() { // the cat goes for a walk on its own and the pet watches
    setPet('idle'); order('follow'); yield* until(() => !cat.leap && cat.y === 0 && !mouse.on, 8); petSees = true;
    const does = ['groom', 'stretch', 'belly', 'sit'].sort(() => Math.random() - 0.5);
    for (let n = 0; n < 3; n++) {
      let to = cat.x + (Math.random() < 0.5 ? -1 : 1) * rand(150, 300);
      if (to < 60 || to > W - 60) to = 2 * cat.x - to;
      if (abs(to - pet.x) < 80) to = pet.x + sign(to - pet.x || 1) * 95;
      to = clamp(to, 60, W - 60); order('goto', { x: () => to, then: 'sit' }); yield* until(() => cat.there, 20); yield* wait(0.5);
      if (does[n] === 'belly') { // rolls over and kicks its paws in the air
        order('stay', { pose: 'belly' }); const way = cat.dir; yield* tween(0.55, (k) => { fun.spin = way * PI * k * k * (3 - 2 * k); });
        yield* wait(2.4); yield* tween(0.45, (k) => { fun.spin = way * PI * (1 + k * k * (3 - 2 * k)); }); fun.spin = 0;
      } else { order('stay', { pose: does[n] }); yield* wait({ groom: 3, stretch: 1.7, sit: 1.4 }[does[n]]); }
    }
    petSees = false; order('follow'); yield* until(() => !cat.moving, 9);
  },

  *visit() { // the mouse walks in for some cheese while the cat creeps closer, step by step
    const [s, x] = yield* stage(), { cheese } = gags;
    yield* catTo(pet.x + s * 68, true, 'sit', s);
    slice(x, s, 1); dust(x, 6, 2);
    mouseIn(s); if ((W - x) * s > 330 || s < 0 && x > 330) yield* mouseTo(x + s * 270);
    mouse.mode = 'sniff'; yield* wait(0.8); mouse.mode = 'rear'; yield* wait(1.1); yield* mouseTo(x + s * 135, SPEED.mouseWalk, 'walk'); mouse.mode = 'wash'; yield* wait(2.1);
    yield* mouseTo(x + s * 62, SPEED.mouseWalk, 'walk'); yield* wait(0.6); yield* mouseTo(x + s * 30, 42, 'creep'); hearts(mouse.x, 34, 1);
    const bite = function* () { mouse.mode = 'gnaw'; yield* wait(0.8); cheese.bites = min(3, cheese.bites + 1); mouse.mode = 'nibble'; }; // tears off a bit, and eats it sitting up
    order('stay', { pose: 'crouch', dir: s }); say('what', cat.x, 62, 30); yield* bite(); yield* wait(0.8);
    for (let n = 0; n < 3; n++) { // it only moves while the mouse is eating
      const to = cat.x + (x - s * 70 - cat.x) * [0.4, 0.55, 1][n]; order('goto', { x: () => to, stalk: true, then: 'crouch', face: () => s });
      yield* until(() => cat.there, 7); if (n === 2) break;
      mouse.mode = 'rear'; say('huh', mouse.x, 50, 24); order('stay', { pose: 'sit', dir: -s }); yield* wait(1.3); // "who, me?"
      order('stay', { pose: 'crouch', dir: s }); yield* bite();
    }
    yield* wait(0.7); let down = false;
    takeCheese();
    leap(() => ({ x: x + s * 6, y: 0, z: CAT_Z, r: 0 }), 0.45, 42); mouseHop(clamp(x + s * 120, 40, W - 40), 0, 40, () => { down = true; }, 62);
    yield* until(() => !cat.leap && down, 3); dust(cat.x, 8, 3); mouse.dir = -s; laugh(); setPet('happy'); yield* wait(1.2); setPet('idle');
    yield* payback();
  },

  *play() { // you wiggled your mouse near the cat: it hunts the pointer
    setPet('idle'); petSees = true; const until9 = work.t + 9;
    while (work.t < until9 && work.t - tease.at < 1.8) {
      const side = () => sign(cursor.x - cat.x) || 1;
      if (abs(cursor.x - cat.x) > 150) { const to = cursor.x - side() * 95; order('goto', { x: () => to, run: true, then: 'crouch' }); yield* until(() => cat.there, 2); }
      order('stay', { pose: 'crouch', dir: side() }); yield* wait(0.4);
      const way = side(), x = clamp(cursor.x - way * 26, 40, W - 40); // lands beside the pointer, never under it
      leap(() => ({ x, y: 0, z: CAT_Z, r: 0 }), 0.42, clamp(cursor.y * 0.6, 18, 95)); yield* until(() => !cat.leap, 1);
      order('stay', { pose: 'swipe', dir: way }); yield* wait(0.65);
    }
    tease.rest = work.t + 5; petSees = false; order('stay', { pose: 'happy' }); setPet('happy'); hearts(cat.x, 50, 2); yield* wait(0.9);
  },

  *mouse() { // the cat always catches it, and brings it to the pet
    setPet('idle'); order('follow');
    yield* until(() => !mouse.on, 8);
    const from = pet.x < W / 2 ? 1 : -1; // it sneaks in from the far side
    Object.assign(mouse, { on: true, x: from > 0 ? W + 30 : -30, y: 0, z: 40, goal: clamp(pet.x + from * W * 0.32, 80, W - 80), speed: 120, held: false, leap: null, load: false, reach: 0 });
    watch = mouse;
    yield* until(() => mouse.goal === null, 12);
    order('stay', { pose: 'crouch', dir: from }); setPet('patting', from); // the pet points at it
    yield* wait(1.3); setPet('idle');
    yield* hunt();
  },

  *tag() {
    const catRuns = Math.random() < 0.5;
    let side = pet.x < W / 2 ? 1 : -1;
    setPet('idle'); order('goto', { x: () => pet.x + side * 60, run: true }); yield* until(() => cat.there, 6);
    if (catRuns) { // the pet chases the cat from end to end
      order('stay', { pose: 'swipe', dir: -side }); yield* wait(0.7); // "you're it!"
      for (let n = 0; n < 3; n++, side *= -1) {
        const end = side > 0 ? W - 60 : 60, gap = () => abs(end - cat.x);
        order('goto', { x: () => end, run: true, then: 'crouch', face: () => -side });
        while (gap() > 5 || abs(cat.x - pet.x) > 120) {
          const d = cat.x - pet.x, dt = yield;
          if (abs(d) > 100) { setPet('scurrying', sign(d)); pet.x += sign(d) * SPEED.run * dt; } else setPet('idle');
        }
        if (n < 2) { // caught in the corner? it jumps right over the pet
          setPet('happy'); yield* wait(0.3);
          leap(() => ({ x: clamp(pet.x - side * 90, 30, W - 30), y: 0, z: CAT_Z, r: 0 }), 0.65, 105);
          yield* until(() => !cat.leap, 1.5);
        }
      }
      order('stay', { pose: 'happy' }); setPet('happy'); hearts((cat.x + pet.x) / 2, 70); yield* wait(1.2);
    } else { // the cat chases the pet and ends up on its head
      setPet('happy'); yield* wait(0.6);
      side *= -1;
      for (let n = 0; n < 2; n++, side *= -1) {
        const end = side > 0 ? W - 90 : 90;
        order('goto', { x: () => pet.x - side * 80, run: true, then: 'run', face: () => side });
        const s = side; cat.order.x = () => { cat.there = false; return pet.x - s * 80; };
        yield* go(end, 'scurrying', SPEED.run);
      }
      setPet('idle'); order('stay', { pose: 'crouch', dir: sign(pet.x - cat.x) }); yield* wait(0.6);
      mount(); yield* until(() => cat.riding, 2);
      setPet('happy'); hearts(pet.x, 110); yield* wait(0.9);
      yield* go(farSpot(0.15)); setPet('idle'); hopOff(); yield* until(() => !cat.leap, 2);
    }
  },

  *piggyback() {
    setPet('idle'); order('follow'); yield* until(() => abs(cat.x - pet.x) < 90 && !cat.moving, 9);
    order('stay', { pose: 'crouch', dir: sign(pet.x - cat.x) }); yield* wait(0.6);
    mount(); yield* until(() => cat.riding, 2); hearts(pet.x, 110, 2); yield* wait(0.5);
    yield* go(farSpot(0.4)); setPet('idle'); yield* wait(0.6);
    order('follow'); hopOff(); yield* until(() => !cat.leap, 2);
  },

  *cuddle() {
    const s = pet.x > W - 120 ? -1 : pet.x < 120 ? 1 : sign(cat.x - pet.x) || 1;
    setPet('idle'); order('goto', { x: () => pet.x + s * 54, then: 'happy', face: () => -s }); yield* until(() => cat.there, 14);
    setPet('patting', s);
    for (let i = 0; i < 5; i++) { hearts(cat.x, 48, 1); yield* wait(0.75); }
    setPet('happy'); yield* wait(0.9);
  },

  *rest() { // the battery saver: asleep until you plug in or want something
    const s = pet.x > W - 130 ? -1 : pet.x < 130 ? 1 : sign(cat.x - pet.x) || 1;
    setPet('idle'); order('goto', { x: () => pet.x + s * 62, then: 'sleep', face: () => s }); yield* until(() => cat.there, 14);
    setPet('sleeping'); puff('z', pet.x + 22, 74, 20); yield* wait(1.1); puff('z', cat.x + 12, 38, 14);
    while (saver) settle(yield);
  },
  *nap() {
    const s = pet.x > W - 130 ? -1 : pet.x < 130 ? 1 : sign(cat.x - pet.x) || 1;
    setPet('idle'); order('goto', { x: () => pet.x + s * 62, then: 'sleep', face: () => s }); yield* until(() => cat.there, 14);
    setPet('sleeping');
    for (let t = rand(9, 15), i = 0; t > 0; t -= 1.1, i++) { i % 2 ? puff('z', cat.x + 12, 38, 14) : puff('z', pet.x + 22, 74, 20); yield* wait(1.1); }
    setPet('happy'); order('stay', { pose: 'sit' }); yield* wait(0.9);
  },

  *hammer() { // the mouse sneaks up on the sleeping cat with a mallet
    const [s, x] = yield* stage(), { mallet } = gags;
    yield* catTo(x, false, 'sleep', -s);
    for (let i = 0; i < 2; i++) { puff('z', cat.x - s * 14, 40, 15); yield* wait(0.9); }
    mouseIn(s); let swing = -0.75;
    Object.assign(mallet, { on: true, at: () => ({ x: mouse.x - s * 5, y: mouse.y + 13, z: 47, rot: s * swing }) });
    yield* mouseTo(x + s * 190); puff('z', cat.x - s * 14, 40, 15);
    yield* mouseTo(x + s * 38, 62, 'tiptoe');
    Object.assign(mouse, { mode: 'aim', dir: -s }); puff('z', cat.x - s * 14, 40, 15); yield* wait(0.7);
    yield* tween(0.35, (k) => { swing = -0.75 - 0.45 * k; }); yield* tween(0.12, (k) => { swing = -1.2 + 2.55 * k; });
    say('bonk', x, 66); dust(x); yield* boing('flat', 0.7);
    mallet.on = false; mallet.at = null; laugh(); setPet('happy');
    yield* stars(1.7); setPet('idle'); yield* payback();
  },

  *trap() { // the cat's own mousetrap turns against it
    const [s, x] = yield* stage(), { trap, cheese } = gags;
    yield* catTo(x - s * 48, true, 'crouch', s);
    Object.assign(trap, { on: true, shut: false, at: null, x, y: 0, z: 36, rot: 0 }); slice(x, s, 4); dust(x, 6, 2);
    yield* wait(0.6); order('stay', { pose: 'happy' }); yield* wait(0.8);
    yield* catTo(pet.x + s * 68, true, 'crouch', s); // waits next to the pet
    mouseIn(s); yield* mouseTo(x + s * 150); yield* wait(0.4); yield* mouseTo(x + s * 30, 50, 'creep');
    puff('heart', mouse.x, 34, 14); yield* wait(0.8);
    mouse.mode = 'gnaw'; yield* wait(0.5);
    takeCheese(); // got it, and the trap did not notice
    yield* wait(0.5); yield* mouseTo(x + s * 105); mouse.dir = -s; laugh(); setPet('happy'); yield* wait(1.1);
    setPet('idle'); yield* catTo(x - s * 34, true, 'sit', s); say('huh', cat.x, 62, 30); yield* wait(0.9);
    order('stay', { pose: 'swipe', dir: s }); yield* wait(0.75);
    trap.shut = true; say('snap', x, 60); // ouch!
    leap(() => ({ x: x - s * 60, y: 0, z: CAT_Z, r: 0 }), 1.05, 170); trap.at = () => ({ x: cat.x + s * 20, y: cat.y + 6, z: 46, rot: sin(cat.y * 0.12) * 0.7 });
    yield* until(() => !cat.leap, 3); trap.at = null; trap.y = 0; trap.rot = 0; dust(cat.x); laugh(); setPet('happy');
    yield* stars(1.4); setPet('idle'); trap.on = false;
    Object.assign(mouse, { goal: s > 0 ? W + 40 : -40, speed: SPEED.mouse }); // home, with the cheese
    yield* until(() => !mouse.on, 14); cheese.on = false; cheese.at = null; yield* comfort();
  },

  *hole() { // a mouse fits through the hole, a cat does not
    const [s, x] = yield* stage(), { box } = gags, hx = clamp(x + s * 60, 200, W - 200);
    Object.assign(box, { on: true, at: null, x: hx, y: 0, rot: 0 }); dust(hx, 8, 3);
    yield* catTo(pet.x + s * 68, true, 'sit', s); yield* wait(0.4);
    mouseIn(-s); mouse.z = 48; Object.assign(mouse, { goal: hx, speed: SPEED.mouse, gait: null }); // right past the cat's nose
    yield* until(() => (mouse.x - cat.x) * s > 40 || !mouse.on, 14); say('what', cat.x, 62, 30);
    order('goto', { x: () => hx - s * 50, run: true, then: 'leap', face: () => s });
    yield* until(() => mouse.goal === null, 12);
    mouseHop(hx, 0, 22, () => { mouse.hidden = true; mouse.perch = true; }, 3);
    yield* until(() => cat.there, 12);
    say('splat', hx - s * 40, 70); dust(cat.x + s * 14, 20); order('stay', { pose: 'leap', dir: s });
    const from = box.x; yield* tween(0.12, (k) => { cat.x = hx - s * (50 - 9 * k); box.x = from + s * 3 * k; box.rot = -s * 0.07 * k; fun.splat = k; }); // the box shakes too
    yield* wait(0.55); yield* tween(0.2, (k) => { box.rot = -s * 0.07 * (1 - k); fun.splat = 1 - k; });
    leap(() => ({ x: hx - s * 105, y: 0, z: CAT_Z, r: 0 }), 0.4, 16); yield* until(() => !cat.leap, 2);
    dizzy.on = dizzy.cat = true; order('stay', { pose: 'sit' });
    Object.assign(mouse, { hidden: false, x: box.x, y: gags.BOX.h - 12, z: 20 }); mouse.dir = -s; // and there it is, on the roof
    let up = false; mouseHop(box.x, gags.BOX.h, 24, () => { mouse.perch = true; up = true; }); yield* until(() => up, 2);
    mouse.dir = -s; laugh(); setPet('happy'); yield* wait(1.7);
    dizzy.on = dizzy.cat = false; setPet('idle'); order('stay', { pose: 'crouch', dir: s }); yield* wait(0.6);
    let down = false; mouseHop(clamp(box.x + s * 80, 40, W - 40), 0, 40, () => { down = true; });
    leap(() => ({ x: box.x, y: gags.BOX.h, z: 26, r: 0 }), 0.5, 40, () => { leap(() => ({ x: box.x - s * 70, y: 0, z: CAT_Z, r: 0 }), 0.45, 24); }); // too late!
    yield* until(() => down && !cat.leap, 3); yield* wait(0.2); box.on = false; dust(box.x, 18, 5); yield* payback();
  },

  *banana() { // never run after a mouse with a banana
    const [s, x] = yield* stage(), { peel } = gags;
    yield* catTo(pet.x + s * 68, true, 'sit', s);
    mouseIn(s); yield* mouseTo(x + s * 30); mouse.dir = -s; mouse.mode = 'aim'; mouse.reach = 18;
    Object.assign(peel, { on: true, at: null, x: mouse.x - s * 11, y: 6, z: 46, rot: 0 }); yield* wait(0.5);
    mouse.mode = 'throw'; yield* tween(0.4, (k) => { peel.x = x + s * 19 * (1 - k); peel.y = 6 * (1 - k) + sin(k * PI) * 32; peel.rot = k * PI * 2; }); peel.z = 36; peel.rot = 0; peel.y = 0;
    yield* mouseTo(x + s * 85); mouse.dir = -s; laugh(); yield* wait(0.9);
    order('stay', { pose: 'crouch', dir: s }); say('what', cat.x, 62, 30); yield* wait(0.5);
    yield* catTo(x - s * 6, true, 'leap', s);
    say('whoops', x, 78, 36); const end = clamp(x + s * 200, 60, W - 60);
    leap(() => ({ x: end, y: 0, z: CAT_Z, r: 0 }), 0.95, 105);
    yield* tween(0.95, (k) => { fun.spin = -s * k * PI * 4; peel.x = x - s * 90 * k; peel.y = sin(k * PI) * 70; peel.rot = s * k * 9; }); // right over the mouse
    fun.spin = 0; peel.y = 0; peel.rot = 0; yield* until(() => !cat.leap, 1);
    dust(end, 8, 5); order('stay', { pose: 'sleep', dir: s }); mouse.dir = s; laugh(); setPet('happy');
    yield* boing('flat', 0.45); yield* stars(1.5); setPet('idle'); peel.on = false; yield* payback();
  },

  *present() { // a present for the cat, how kind... or is it?
    const [s, x] = yield* stage(), { gift } = gags;
    yield* catTo(pet.x + s * 68, true, 'sit', s);
    Object.assign(gift, { on: true, open: false, lid: 0, out: 0, punch: 0, dir: -s, rot: 0, y: 0, at: () => ({ x: mouse.x - s * 34 }) });
    mouseIn(s); yield* mouseTo(x + s * 34, 150); gift.at = null; gift.x = x; // pushes it along
    mouse.dir = -s; hearts(x, 50, 2); yield* wait(0.8); yield* mouseTo(x + s * 120, 70, 'creep'); mouse.dir = -s;
    say('huh', cat.x, 62, 30); yield* wait(0.5); yield* catTo(x - s * 52, false, 'sit', s);
    order('stay', { pose: 'happy' }); hearts(cat.x, 50, 2); yield* wait(1.1);
    order('stay', { pose: 'swipe', dir: s }); yield* wait(0.7);
    gift.open = true; yield* wait(0.28); gift.punch = 1; yield* wait(0.07);
    say('pow', x - s * 60, 74, 38); dust(cat.x, 24, 3); const to = clamp(x - s * 190, 60, W - 60);
    leap(() => ({ x: to, y: 0, z: CAT_Z + 14, r: 0 }), 0.8, 80); // tumbles back past the pet's feet
    yield* tween(0.8, (k) => { fun.spin = s * k * PI * 2; fun.splat = max(0, 1 - k * 4); }); fun.spin = fun.splat = 0;
    yield* until(() => !cat.leap, 1); dust(to); laugh(); setPet('happy'); yield* stars(1.8);
    gift.punch = 0; yield* wait(0.3); gift.on = false; dust(x, 14, 3); setPet('idle'); yield* payback();
  },

  *prank() { // from the menu: this time the mouse always hits
    order('follow'); yield* until(() => !mouse.on, 8); if (!cat.riding) { mount(); yield* until(() => cat.riding, 2); } pet.y = H - 90; yield* fall(undefined, 'hit');
  },

  *drop() { order('follow'); if (!cat.riding) { mount(); yield* until(() => cat.riding, 2); } pet.y = H - 90; yield* fall(); },
};

// ---------- it speaks to you: the time, your day or a warning ----------
let speech = null, tellAt = -1e9, remarkAt = -1e9, spoken = -1, callIn = 90; // speech.js comes in the first time it is needed
const speaking = () => !!speech?.isOn(), hush = () => speech?.close(null), bigness = () => clamp(SIZE / 0.7, 0.9, 1.35); // hush: something else comes first
async function speak(d) {
  speech ||= await import('./speech.js');
  const remark = d.kind === 'remark', warns = !['hour', 'day', 'remark'].includes(d.kind), asked = d.kind === 'day'; if (remark && speaking()) return;
  if (board.up || drag?.lifted || !asked && speech.isDay()) { if (warns) window.pet.told(null); return; }
  stir(); if (asked) work.quiet = max(work.quiet, work.t + 0.7); // the click that asked for it is no reason to stop
  speech.open(d, bigness(), (ok) => {
    if (ok) { hearts(pet.x, pet.y + 85, 4); bounce = 1; } else if (ok === false) for (let i = 0; i < 4; i++) puff('spark', pet.x + rand(-44, 44), pet.y + rand(120, 155), rand(9, 15));
    if (warns) window.pet.told(ok);
  }); speechStep(0);
  if (remark) { if (pet.y === 0 && pet.mode === 'walking') petModel.look.salute = 1; return; } // it never stops for a remark
  const stop = asked ? now !== 'tell' : warns ? !['work', 'track', 'tell'].includes(now) : now === 'idle' && !working(); // otherwise they carry on, and it comes along
  if (stop && pet.y === 0 && !drag && !cat.riding) start((function* () { now = 'tell'; if (warns) { setPet('alert'); yield* wait(0.4); } yield* tell(); yield* life(); })());
}
function* tell() { // stands still and speaks to you, with a look at the words now and then; at a warning the cat worries
  now = 'tell'; setPet('idle'); petModel.look.salute = 1; order('goto', { x: () => pet.x + (pet.x > W / 2 ? -76 : 76), then: 'sit', face: () => sign(pet.x - cat.x) || 1 });
  const hold = function* (s) { for (let t = 0; t < s && speaking();) t += yield; };
  while (speaking()) {
    fun.worry = speech?.isWarning() ? 1 : 0; if (fun.worry && !cat.moving) puff('sweat', cat.x + (cat.x > pet.x ? 17 : -17), 47, 15);
    watch = null; yield* hold(2.6); watch = { x: pet.x, y: pet.y + 260 }; yield* hold(1.1);
  }
  watch = null; fun.worry = 0;
}
const QUIET = ['start', 'idle', 'tell', 'sign', 'work', 'track', 'think', 'nap', 'rest']; // no remarks now; it waits until they walk, climb, fly or play
const lively = () => !QUIET.includes(now) && !hang.on && !drag && !board.up && !saver && !away && !speaking() && !speech?.isMeow() && work.t - work.typed > 4;
function speechStep(dt) {
  if (performance.now() - remarkAt < 300000 && lively()) { remarkAt = -1e9; window.pet.ask('remark'); }
  if (performance.now() - tellAt < 300000 && !speaking() && !board.up && !drag && work.t - work.typed > 3) { tellAt = -1e9; window.pet.ask('hour'); } // the hour: it waits until you stop typing
  const flying = pet.mode === 'falling' || hang.on && !hang.wall && pet.y > 20; // beside its face then, or the parachute seems to be talking
  if (speaking()) speech.place(pet.x * SIZE, window.innerHeight - (pet.y + (flying ? 78 : cat.riding ? 148 : 104)) * SIZE, (flying ? 62 : 84) * SIZE, dt, flying);
  const w = speech?.word(); petModel.look.talk = w ? w.open : 0; // the mouth moves and the antenna bobs with every word
  if (w && w.n !== spoken) petModel.S.antV += w.n % 2 ? 3 : -3; spoken = w ? w.n : -1;
}

// The cat calls: when you click it or pick it up, and by itself every few minutes. main.js knows if it may be heard.
async function meow(sound) {
  speech ||= await import('./speech.js');
  if (board.up || cat.riding && speaking()) return;
  stir(); if (!drag && ['sit', 'ride'].includes(cat.mode)) fun.purr = max(fun.purr, 0.2);
  speech.meow(bigness() * 0.95, sound);
}
function meowStep(dt) {
  if ((callIn -= dt) < 0) { const may = !saver && !away && !drag && !board.up && !speaking() && ['sit', 'walk', 'ride'].includes(cat.mode) && work.t - work.typed > 8; callIn = may ? rand(180, 420) : 15; if (may) window.pet.ask('meow'); }
  fun.meow = speech?.mouth() || 0;
  if (speech?.isMeow()) { const [x, y] = catMiddle(); speech.placeMeow(x * SIZE, window.innerHeight - (y + 32) * SIZE, 34 * SIZE, dt); }
}

// ---------- holding up the sign ----------
const board = { up: false, x: 0 };
function* bringSign() { // fly down in the middle of the screen, then hold up the sign
  now = 'sign';
  order('follow'); yield* wait(0.4); // the layer may just have moved to another monitor
  petModel.look.carrying = true;
  if (!cat.riding) { cat.leap = null; cat.wall = 0; mount(); yield* until(() => cat.riding, 2); }
  pet.x = clamp(W / 2 + rand(-150, 150), 100, W - 100); pet.y = min(H - 90, 620);
  yield* fall(W / 2);
  board.up = true; board.x = pet.x; window.pet.signAt(pet.x * SIZE);
}
function* holdSign() { // until you answer
  if (cat.riding) { hopOff(); yield* until(() => !cat.leap, 2); }
  yield* go(board.x, 'scurrying', SPEED.run);
  petModel.look.carrying = true; // bends the antenna away from the pole
  while (board.up) {
    setPet('holding');
    order('goto', { x: () => board.x + 82, then: 'sit', face: () => -1 });
    for (let t = 0; board.up && (t < 2 || saver);) { const dt = yield; t += dt; settle(dt); }
  }
  petModel.look.carrying = false;
}
function* celebrate() {
  petModel.look.carrying = false;
  for (let i = 0; i < 3; i++) { setPet('idle'); yield; setPet('happy'); order('stay', { pose: 'happy' }); hearts(pet.x, 90, 3); hearts(cat.x, 50, 2); yield* wait(0.9); }
  yield* life();
}

let now = 'start', previous = '';
function pick() {
  const names = Object.keys(CHANCE).filter((n) => n !== previous);
  let r = rand(0, names.reduce((s, n) => s + CHANCE[n], 0));
  return names.find((n) => (r -= CHANCE[n]) <= 0) || names[0];
}
function* life(first) {
  if (pet.y > 0) { now = 'fall'; yield* fall(); }
  if (cat.riding && first !== 'drop' && first !== 'prank') { hopOff(); yield* until(() => !cat.leap, 2); }
  for (let next = first; ; next = null) {
    if (board.up) { now = 'sign'; yield* holdSign(); continue; }
    if (!next) { chosen = false; now = 'idle'; order('follow'); setPet('idle'); yield* wait(rand(0.8, 2.2)); if (Math.random() < 0.4 && cat.y === 0 && !cat.moving && !cat.leap && !working() && !saver) { order('stay', { pose: Math.random() < 0.6 ? 'groom' : 'stretch' }); yield* wait(rand(1.5, 2.4)); } }
    if (saver && next === 'nap') next = 'rest';
    now = previous = next || (work.thinking ? 'think' : saver ? 'rest' : working() ? 'work' : pick());
    yield* acts[now]();
  }
}
// On battery they lie down and nothing is drawn any more, until you need them
let saver = false, still = false, calmFor = 0;
function stir() { calmFor = 0; if (still) { still = false; last = performance.now(); wake(); } }
function settle(dt) { calmFor += dt; if (saver && calmFor > 2.5 && !busy() && !puffs.length && ripple.t >= 1) still = true; }
let script = null;
function start(gen) { // drop whatever was going on and do this instead
  stir(); hang.on = chosen = false; calm(); if (!nut.free) nut.on = false;
  mouseEscapes(); if (!cat.riding) petModel.look.carrying = !!cat.leap && petModel.look.carrying && !mouse.on;
  watch = null; petModel.look.lean = 0; order('follow'); cat.moving = false;
  script = gen; script.next();
}

// ============================================================
//  Mouse
// ============================================================
let shape = '', drag = null, over = false, toldAt = 0, near = null, nearAt = -1e9, bounce = 0;
const catMiddle = () => { const r = cat.riding ? whereIs(catModel.root).r : cat.roll; return [cat.x - sin(r) * 18, cat.y + cos(r) * 18]; };
function under() {
  if (speaking() && speech.hit(cursor.x * SIZE, (H - cursor.y) * SIZE)) return 'speech';
  const [cx, cy] = catMiddle();
  if (mouse.on && !mouse.held && !mouse.hidden && hypot(cursor.x - mouse.x, cursor.y - mouse.y - 11) < 16 + 3 / SIZE) return 'mouse';
  if (hypot(cursor.x - cx, cursor.y - cy) < 24 + 3 / SIZE) return 'cat';
  if (hypot(cursor.x - pet.x, cursor.y - pet.y - PIVOT) < 40 + 3 / SIZE) return 'pet';
  return null;
}
function checkHover() {
  const t = performance.now(), on = under();
  if (on) { near = on; nearAt = t; }
  const is = !!drag || !!on;
  if (is !== over || t - toldAt > 400) { over = is; toldAt = t; window.pet.hover(is); } // repeated, in case one got lost
  const c = drag ? 'grabbing' : on === 'speech' ? 'pointer' : 'grab'; if (c !== shape) document.body.style.cursor = shape = c;
}
// Pressing changes nothing yet: it is a click until the mouse really moves, then it is a drag.
function grab(who) {
  if (!who) return;
  stir(); drag = { who, x: cursor.x, y: cursor.y, far: false, lifted: false };
  window.pet.drag(true);
}
function lift() {
  const { who } = drag, it = who === 'cat' ? cat : pet;
  if (who === 'cat') { if (cat.riding) { const [x, y] = catMiddle(); detach(); cat.x = x; cat.y = max(0, y - 18); } cat.leap = null; cat.wall = 0; cat.held = true; cat.z = CAT_Z; setCat('leap'); window.pet.ask('meow'); }
  hush(); Object.assign(drag, { lifted: true, dx: it.x - drag.x, dy: it.y - drag.y });
  if (who === 'pet') { start((function* () { for (;;) { setPet('dragging'); yield; } })()); } else if (pet.y === 0) start((function* () { setPet('idle'); for (;;) yield; })());
}
function release() {
  if (!drag) return;
  const d = drag; drag = null; window.pet.drag(false);
  if (!d.lifted) { clicked(d.who); return; }
  cat.held = false; cat.vy = 0;
  if (d.who === 'pet' || pet.y === 0) start(life());
}
// Every click gets an answer, wherever they are. One click on the pet closes what it says, two quick clicks ask for your day
let petClick = -1e9;
function clicked(who) {
  stir();
  if (who === 'speech') { speech.tap(); return; }
  if (who === 'mouse') { // it jumps with fright and hurries on
    if (!mouse.on || mouse.held || mouse.hidden) return;
    say('eek', mouse.x, mouse.y + 68, 24); if (!mouse.leap && !mouse.perch && mouse.y === 0) { mouse.y = 1; mouse.vy = 250; }
    return;
  }
  bounce = 1; let asks = false;
  if (who === 'cat') { const [x, y] = catMiddle(); hearts(x, y + 27, 4); window.pet.ask('meow'); } else {
    const at = performance.now(), whole = speaking() && (speech.isDay() || speech.isAsking()); hearts(pet.x, pet.y + 85, 4);
    asks = at - petClick < 500 && !whole && !board.up; petClick = asks || whole ? -1e9 : at; // the click that closes your day does not open it again
    if (speaking()) speech.close(true); if (asks) window.pet.ask('day');
  }
  if (pet.y > 0 || cat.riding || cat.leap || cat.wall || cat.y > 0 || board.up) return; // busy climbing, flying or holding the sign: carry on
  if (who === 'cat') start((function* () { order('stay', { pose: 'happy' }); setPet('idle'); yield* wait(1.6); yield* life(); })());
  else start((function* () { now = 'tell'; setPet('happy'); order('stay', { pose: 'happy' }); yield* wait(0.95); if (asks) yield* tell(); yield* life(); })());
}
function dragStep() {
  if (!drag) return;
  if (hypot(cursor.x - drag.x, cursor.y - drag.y) > 10 / SIZE) drag.far = true;
  if (!drag.far || !['pet', 'cat'].includes(drag.who)) return;
  if (!drag.lifted) lift();
  const it = drag.who === 'cat' ? cat : pet;
  it.x = clamp(cursor.x + drag.dx, 40, W - 40); it.y = clamp(cursor.y + drag.dy, 0, H - 70);
}
// A press only reaches this window when the mouse is on a character, so trust that even if it just moved on
let pressedAt = -1e9;
window.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  pressedAt = performance.now();
  if (drag) release();
  let who = under();
  if (!who) { cursor.x = e.clientX / SIZE; cursor.y = H - e.clientY / SIZE; who = under(); }
  grab(who || (performance.now() - nearAt < 600 ? near : null));
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) release(); });
window.addEventListener('mousemove', (e) => { if (drag && !(e.buttons & 1)) release(); }); // let go while we could not see it
window.pet.onReset(() => { stir(); release(); toldAt = 0; });
window.addEventListener('contextmenu', (e) => { e.preventDefault(); window.pet.menu(); });
window.pet.onCursor((x, y) => { cursor.x = x / SIZE; cursor.y = y / SIZE; checkHover(); if (over) stir(); });
setInterval(() => { if (still && over) checkHover(); }, 400); // so a click on them always arrives
renderer.domElement.addEventListener('webglcontextrestored', stir);
window.pet.onDo((what, arg) => {
  if (what === 'paused') { paused = arg; if (!arg) { still = false; calmFor = 0; last = performance.now(); wake(); } return; }
  if (what === 'saver') { if (saver !== arg) { saver = arg; stir(); if (!drag && !board.up && !chosen) start(life()); } return; }
  if (what === 'away') { away = arg; return; }
  if (what === 'input') { noticed(arg); return; }
  if (what === 'letter') { letter(arg); return; }
  if (what === 'hour') { tellAt = performance.now(); stir(); return; }
  if (what === 'speak') { speak(arg); return; }
  if (what === 'remark') { remarkAt = performance.now(); if (!arg) return; if (QUIET.includes(now) && pet.y === 0 && !drag && !board.up) start(life('stroll')); } // arg: a test from the menu, so it goes for a walk at once
  if (what === 'meow') { meow(arg); return; }
  if (what === 'spot') { work.spot = { x: arg.x / SIZE, y: arg.y / SIZE }; return; }
  if (what === 'thinking') { work.thinking = arg; if (arg && pet.y === 0 && !drag && !board.up && now !== 'think') start(life('think')); return; }
  stir(); work.quiet = work.t + 1.5; // chosen from the menu: the click on the menu is no reason to stop
  if (what === 'reacts') { work.reacts = arg; return; }
  if (what === 'watching') { petModel.look.glasses = arg; return; }
  if (what === 'arrive') { arrive(arg); return; }
  if (what === 'pressed') { // give the normal click a moment to arrive first
    if (performance.now() - nearAt > 200) return; // the mouse has already left, so it was a click on something else
    setTimeout(() => {
      if (drag || performance.now() - pressedAt < 1500) return;
      clicked(near); // the window missed it
    }, 250);
    return;
  }
  if (what === 'bring') { hush(); if (!drag) start((function* () { yield* bringSign(); yield* life(); })()); return; }
  if (what === 'mail') { // stop where they are and hold up the mailbox
    hush(); if (!drag) start((function* () {
      now = 'sign'; if (pet.y > 0) yield* fall(pet.x);
      setPet('idle'); board.up = true; board.x = clamp(pet.x, min((245 * max(SIZE, 0.55)) / SIZE, W / 2), max(W - (245 * max(SIZE, 0.55)) / SIZE, W / 2)); window.pet.signAt(board.x * SIZE); yield* life();
    })());
    return;
  }
  if (what === 'size') { // everyone stays where they are, only bigger or smaller
    const k = SIZE / arg; SIZE = arg;
    for (const o of [pet, cat, mouse, board, cursor]) o.x *= k; work.spot = null;
    if (pet.y > 0) { pet.y *= k; cat.y *= k; }
    window.dispatchEvent(new Event('resize'));
    if ((pet.y > 0 || gags.busy()) && !drag) start(life());
    return;
  }
  if (what === 'signed') { const was = board.up; board.up = false; if (arg === 'happy' && was && !drag && pet.y === 0) start(celebrate()); return; }
  if (board.up) return; // busy holding the sign
  if (acts[what] && !drag) { start(life(what)); chosen = true; } });
// The mouse went to another screen: wait until the window is there, then stand on its floor
let arriving = 0;
function arrive(x) {
  if (drag || board.up) return;
  hush(); layer.style.visibility = 'hidden'; clearTimeout(arriving);
  arriving = setTimeout(() => {
    resize(); tornModel.stop(); detach(); mouse.on = false; nut.on = false; page.on = work3d.page.visible = false; work3d.gone(); work.spot = null; for (const p of puffs) p.t = 1;
    pet.x = clamp(x / SIZE, 100, W - 100); pet.y = 0; petModel.S.open = petModel.S.openV = petModel.S.roll = petModel.S.swing = 0; setPet('idle');
    Object.assign(cat, { leap: null, wall: 0, held: false, roll: 0, x: pet.x + (pet.x < W / 2 ? 76 : -76), y: 0, z: CAT_Z, vx: 0, vy: 0 }); petModel.look.carrying = false; setCat('sit');
    start(life()); layer.style.visibility = '';
  }, 300);
}
window.pet.onMoved(() => { stir(); if (drag) drag.far = true; if (!cat.riding && !cat.held) { Object.assign(cat, { leap: null, wall: 0, y: 0, roll: 0, x: cursor.x < W / 2 ? -40 : W + 40 }); petModel.look.carrying = false; } });
window.addEventListener('resize', () => { stir(); hush(); tornModel.stop(); resize(); pet.x = clamp(pet.x, 38, W - 38); pet.y = min(pet.y, H - 70); if (gags.busy() && !drag) start(life()); });

// ============================================================
//  Main loop
// ============================================================
function look(l, x, y, reach, first) { const at = first || (!hang.on && watch) || focus() || cursor, dx = at.x - x, dy = at.y - y, far = max(reach, hypot(dx, dy)); l.x = dx / far; l.y = dy / far; } // straight at it, however far away
function step(dt) {
  work.t += dt; dragStep();
  if (hang.on) hangStep(dt); else script.next(dt);
  focusStep(dt);
  look(petModel.look, pet.x, pet.y + 45, 350, petSees && !hang.on && !focus() ? { x: cat.x, y: cat.y + 25 } : null);
  petModel.look.focus = (hang.on || !watch) && focus() ? 1 : 0; petModel.look.turn = watch || petSees || (petModel.look.focus && (hang.on || ['idle', 'work', 'track'].includes(now))) ? 0.9 : 0.4;
  petModel.look.height = pet.y;
  petModel.step(dt);
  place(petModel.root, pet.x, pet.y, 0);
  catStep(dt);
  look(catModel.look, cat.x, cat.y + 25, 260, cat.order.type === 'climb' && !hang.on && !cat.riding ? { x: pet.x, y: pet.y + 45 } : null); // it watches the pet go first
  catModel.pose.roll = cat.riding ? 0 : cat.roll;
  catModel.pose.height = cat.y;
  catModel.pose.onFloor = !cat.riding && !cat.wall && cat.y < 3;
  catModel.step(dt);
  if (!cat.riding) place(catModel.root, cat.x, cat.y, cat.z);
  bounce = max(0, bounce - dt * 2); petModel.root.scale.setScalar(1 + sin((1 - bounce) * PI * 3) * bounce * 0.13); // a happy little bounce
  lapStep(dt);
  mouseStep(dt); prankStep(dt); puffStep(dt); tipStep(dt); speechStep(dt); meowStep(dt);
}
let fastest = 0, brisk = 0; // how far any part moved since the last picture, and for how long the pictures stay at full speed
function placeAll(o) { // where everything is in the world, skipping what is hidden
  if (!o.visible) return;
  const e = o.matrixWorld.elements, a = e[0], b = e[1], c = e[4], d = e[5], x = e[12], y = e[13];
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.parent === scene) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
  const r = o.geometry?.boundingSphere?.radius || 0;
  if (r * hypot(e[0], e[1], e[2]) * SIZE > 2.5) fastest = max(fastest, hypot(e[12] - x, e[13] - y) + r * max(abs(e[0] - a), abs(e[1] - b), abs(e[4] - c), abs(e[5] - d))); // toes and whiskers are too small to matter
  for (const child of o.children) placeAll(child);
}
function draw(dt = 0) {
  fastest = 0; frameUp(dt); for (const o of scene.children) placeAll(o);
  brisk = dt && fastest * SIZE / dt > 150 ? 0.25 : max(0, brisk - dt); // more than 150 pixels a second
  for (let i = panes.length - 1; i >= view.at.length; i--) if (i) { panes[i].c.width = 0; panes.pop().c.remove(); } // no longer needed
  if (!view.at.length) renderer.clear(); // everybody is off the screen
  for (let i = view.at.length - 1; i >= 0; i--) {
    const v = view.at[i], from = renderer.domElement;
    camera.left = v.x / SIZE - W / 2; camera.right = camera.left + view.w / SIZE; camera.top = H / 2 - v.y / SIZE; camera.bottom = camera.top - view.h / SIZE; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const p = panes[i] ||= { c: layer.appendChild(document.createElement('canvas')) }, css = p.c.style;
    if (i) { // drawn on the first one, then copied
      if (p.c.width !== from.width || p.c.height !== from.height) { p.c.width = from.width; p.c.height = from.height; css.width = `${view.w}px`; css.height = `${view.h}px`; }
      const g = p.g ||= p.c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(from, 0, 0);
    }
    if (p.x !== v.x || p.y !== v.y) { p.x = v.x; p.y = v.y; css.left = `${v.x}px`; css.top = `${v.y}px`; }
  }
}

// Begin in the sky, flying down together
pet.x = W * 0.7; pet.y = H - 90;
petModel.look.carrying = true;
saddle.add(catModel.root); cat.riding = true; setCat('ride');
start(life());

// Smooth while something moves fast, calmer while they walk slowly or rest, slow while you are away and nothing at all while the PC is locked
// Showing a picture costs the same whatever is in it, so the number of pictures is what counts.
const CALM = ['idle', 'patting', 'perched', 'holding', 'sleeping'], CATCALM = ['sit', 'sleep', 'cling', 'ride'];
let last = performance.now(), paused = false, away = false, timer = 0, booked = 0;
const busy = () => !CALM.includes(pet.mode) || !CATCALM.includes(cat.mode) || cat.leap || mouse.on || gags.busy() || torn.on || nut.on || page.on || fun.spin || fun.flat || fun.purr || bounce || work3d.busy() || tip.on || tip.queue.length || petModel.look.tickle || petModel.look.talk || petModel.look.salute || speech?.isMeow();
function pace() { // milliseconds between two pictures
  if (drag) return 0;
  if (away) return 48; // 20 a second
  if (brisk || torn.on || ['falling', 'dropping', 'jumping'].includes(pet.mode)) return 15; // running, jumping, flying and playing: 60
  return pet.mode === 'sleeping' && cat.mode === 'sleep' ? 48 : 32; // walking slowly or resting: 30, asleep: 20
}
function wake() { clearTimeout(timer); if (!booked) booked = requestAnimationFrame(frame); }
function frame(t) {
  booked = 0;
  if (paused || still) return;
  const gap = pace(), past = t - last;
  if (past < gap - 3) { wake(); return; } // a fast monitor: 60 pictures a second are enough
  checkHover();
  const dt = min(max(past, 0) / 1000, 0.1), n = Math.ceil(dt / 0.0175); last = t; // small steps keep the springs steady
  for (let i = 0; i < n; i++) step(dt / n);
  draw(dt);
  if (gap > 20) timer = setTimeout(wake, gap - 14); else wake();
}
wake();

// for tests: run time by hand
window.petTest = { speech: () => speech, meow, callIn: (s) => { callIn = s; }, lap, tip, letter, still: () => still, saver: (on) => { saver = on; start(life()); }, scene: () => scene, view, crop: (on) => { view.whole = !on; view.w = 0; }, tease, rub, pace, hang, ripple, page, focus, look: petModel.look, glasses: () => { petModel.look.glasses = true; }, work, noticed, arrive, work3d, gags, fun, dizzy, puffs, step, draw, pet, cat, mouse, cursor, board, nut, torn, start: (n) => start(life(n)), clicked: () => bounce, grab, release, pause: (v) => { paused = v; if (!v) wake(); }, state: () => ({ now, W, H, SIZE, over }), rnd: renderer };
