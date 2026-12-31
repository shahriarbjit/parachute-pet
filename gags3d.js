// Things the cat and the mouse play tricks with. app.js decides when they appear and where.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { vinyl, sphere, add, group, ease, bake } from './pet3d.js';

// ===== Colours =====
const C = { wood: '#c98a4b', woodDark: '#8a5527', metal: '#aab4c4', cheese: '#ffc93c', cheeseHole: '#e0a010', peel: '#ffd93b', peelInside: '#fff3b8', card: '#d9a566', cardDark: '#b98243', main: '#14857b', ribbon: '#ffd166', band: '#f4845f', glove: '#e02b3c' };
const { PI, sin, max } = Math;
const matt = (c, o = {}) => vinyl(c, { roughness: 0.65, clearcoat: 0.15, ...o });

export const model = new THREE.Group();
// on: shown (it pops up and shrinks away). at: follow something, such as the mouse's paws. rot: tilt.
const prop = (o = {}) => { const g = group(model); g.visible = false; const p = { g, on: false, size: 0, big: 1, x: 0, y: 0, z: 40, rot: 0, at: null, ...o }; all.push(p); return p; };
const all = [];

// a big wooden mallet, held at the end of its handle
export const mallet = prop();
add(mallet.g, new THREE.CylinderGeometry(1.7, 2, 36, 14), matt(C.wood), 0, 16);
add(mallet.g, new THREE.CylinderGeometry(9, 9, 26, 28), matt(C.wood), 0, 38).rotation.z = PI / 2;
for (const x of [-10, 10]) add(mallet.g, new THREE.CylinderGeometry(9.7, 9.7, 3.4, 28), matt(C.band), x, 38).rotation.z = PI / 2;

export const cheese = prop({ big: 1.4, bites: 0, flip: 1, grow: 0 }); // bites: how much is gone from the thick end, which points to the side `flip`. grow: the size it goes to
export const EDGE = [9, 7.4, 4.6, 2.2]; // where the thick end is after each bite
const SLICES = [
  [(p) => p.lineTo(9, 0).lineTo(9, 10), [[4, 5.4, 2], [-1, 2.8, 1.4], [6.6, 2.4, 1.2]]],
  [(p) => p.lineTo(9, 0).lineTo(9, 3).quadraticCurveTo(5.6, 3.4, 6, 5.4).quadraticCurveTo(3, 5, 3.2, 6.8), [[-1, 2.8, 1.4], [6.4, 1.6, 1], [1.8, 4.3, 1.2]]],
  [(p) => p.lineTo(6.4, 0).quadraticCurveTo(4.2, 1.4, 5, 3.2).quadraticCurveTo(1.8, 2.8, 1, 5.5), [[-1, 2.8, 1.3], [2.8, 1.2, 0.9]]],
  [(p) => p.lineTo(3.6, 0).quadraticCurveTo(1.4, 1, 2.4, 2.4).quadraticCurveTo(-0.6, 2, -1.2, 4.3), [[-2.4, 1.8, 1]]],
].map(([outline, holes]) => {
  const g = group(cheese.g), s = new THREE.Shape(); s.moveTo(-9, 0); outline({ lineTo(...a) { s.lineTo(...a); return this; }, quadraticCurveTo(...a) { s.quadraticCurveTo(...a); return this; } }); s.closePath();
  add(g, new THREE.ExtrudeGeometry(s, { depth: 8, bevelSize: 0.8, bevelThickness: 0.8, bevelSegments: 3 }), matt(C.cheese), 0, 0.8, -4);
  for (const [x, y, r] of holes) add(g, sphere, matt(C.cheeseHole), x, y + 0.6, 4.6, r, r, 0.7);
  return g;
});

export const trap = prop({ big: 1.35, jaw: 0, shut: false });
add(trap.g, new RoundedBoxGeometry(40, 3, 20, 3, 1), matt(C.wood), 0, 1.6);
add(trap.g, new THREE.CylinderGeometry(2, 2, 16, 12), vinyl(C.metal, { metalness: 0.7, roughness: 0.3 }), 0, 4).rotation.x = PI / 2;
const jaw = group(trap.g, 0, 4);
{
  const m = vinyl(C.metal, { metalness: 0.7, roughness: 0.3 });
  for (const z of [-7.5, 7.5]) add(jaw, new THREE.CylinderGeometry(0.9, 0.9, 16, 8), m, 8, 0, z).rotation.z = PI / 2;
  add(jaw, new THREE.CylinderGeometry(0.9, 0.9, 16, 8), m, 16, 0, 0).rotation.x = PI / 2;
}

export const peel = prop({ big: 1.25 });
for (let i = 0; i < 4; i++) {
  const g = group(peel.g, 0, 6); g.rotation.y = (i / 4) * PI * 2 + 0.5;
  add(g, sphere, matt(C.peel), 7, -2.6, 0, 8.5, 1.5, 3.6).rotation.z = -0.5;
  add(g, sphere, matt(C.peelInside), 7, -1.9, 0, 7.4, 1.2, 2.8).rotation.z = -0.5;
}
add(peel.g, new THREE.CylinderGeometry(1.2, 2.4, 6, 10), matt(C.woodDark), 0, 8);

// a delivery box with a mouse hole
export const BOX = { w: 70, h: 52 };
export const box = prop({ z: 20 });
add(box.g, new RoundedBoxGeometry(BOX.w, BOX.h, 38, 4, 2), matt(C.card, { clearcoat: 0 }), 0, BOX.h / 2);
add(box.g, new THREE.BoxGeometry(12, 0.6, 38.4), matt(C.band), 0, BOX.h); add(box.g, new THREE.BoxGeometry(12, 9, 0.6), matt(C.band), 0, BOX.h - 4.4, 19);
add(box.g, new RoundedBoxGeometry(50, 11, 1, 3, 0.4), matt('#fff6dd'), 0, 37.5, 19.4);
for (const [x, y, r] of [[0, -1.4, 2.6], [-3.4, 1.2, 1.3], [-1.2, 2.9, 1.3], [1.2, 2.9, 1.3], [3.4, 1.2, 1.3]]) for (const side of [-14, 0, 14]) add(box.g, sphere, matt(C.band), side + x, 37.3 + y, 20, r, r * 0.9, 0.5);
{
  const arch = (r, h) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h); s.absarc(0, h, r, 0, PI); s.lineTo(-r, 0); return new THREE.ShapeGeometry(s, 24); };
  add(box.g, arch(13.5, 11), new THREE.MeshBasicMaterial({ color: C.cardDark }), 0, 0.6, 19.3);
  add(box.g, arch(11.5, 11), new THREE.MeshBasicMaterial({ color: '#1a1020' }), 0, 0.6, 19.6);
}

// a present with a boxing glove on a spring inside; dir: which way it punches
export const gift = prop({ z: 34, open: false, lid: 0, out: 0, punch: 0, dir: 1 });
add(gift.g, new RoundedBoxGeometry(34, 26, 28, 4, 2), matt(C.main), 0, 13);
add(gift.g, new THREE.BoxGeometry(6, 26.4, 28.6), matt(C.ribbon), 0, 13);
const lid = group(gift.g, 0, 26);
add(lid, new RoundedBoxGeometry(37, 6, 31, 4, 2), matt(C.main), 0, 2); add(lid, new THREE.BoxGeometry(6, 6.4, 31.4), matt(C.ribbon), 0, 2);
for (const s of [-1, 1]) add(lid, new THREE.TorusGeometry(4.4, 1.7, 10, 24), matt(C.ribbon), s * 5, 8.6).rotation.z = s * 0.4;
const arm = group(gift.g, 0, 22), glove = group(arm), coil = [];
for (let i = 0; i < 9; i++) coil.push(add(arm, new THREE.TorusGeometry(4.6, 1, 8, 20), vinyl(C.metal, { metalness: 0.7, roughness: 0.3 })));
for (const c of coil) c.rotation.y = PI / 2;
add(glove, sphere, vinyl(C.glove), 7, 0, 0, 10.5, 9.5, 9.5); add(glove, sphere, vinyl(C.glove), 4, 6.5, 5, 6, 4, 4);
add(glove, new THREE.CylinderGeometry(6, 6, 5, 20), matt('#ffffff'), -4, 0, 0).rotation.z = PI / 2;

export function clear() { for (const p of all) p.on = false; }
export const each = (f) => { for (const p of all) if (p.on || p.g.visible) f(p); };
export const busy = () => all.some((p) => p.on);
export function step(dt, place) {
  for (const p of all) {
    p.size = ease(p.size, p.on ? 1 : 0, p.on ? 13 : 18, dt);
    p.g.visible = p.size > 0.03;
    if (!p.g.visible) continue;
    if (p.at) Object.assign(p, p.at());
    if (p.grow) p.big = ease(p.big, p.grow, 11, dt);
    p.g.scale.setScalar(p.size * p.big); if (p.flip) p.g.scale.x *= p.flip; p.g.rotation.z = p.rot;
    place(p.g, p.x, p.y, p.z);
  }
  SLICES.forEach((g, i) => { g.visible = i === cheese.bites; });
  trap.jaw = ease(trap.jaw, trap.shut ? 1 : 0, 45, dt); jaw.rotation.z = trap.jaw * PI * 0.97;
  gift.lid = ease(gift.lid, gift.open ? 1 : 0, 10, dt); gift.out = ease(gift.out, gift.punch, gift.punch ? 32 : 5, dt);
  lid.position.set(-gift.dir * gift.lid * 22, 26 + sin(gift.lid * PI) * 26 - gift.lid * 12, -gift.lid * 12); lid.rotation.z = gift.dir * gift.lid * 1.9;
  arm.visible = gift.lid > 0.25; arm.rotation.y = gift.dir > 0 ? 0 : PI; arm.rotation.z = 0.25;
  const long = 4 + gift.out * 52; glove.position.x = long; glove.scale.setScalar(max(0.6, gift.out));
  coil.forEach((c, i) => { c.position.x = ((i + 0.5) / coil.length) * (long - 6); });
}
bake(model, ...coil);
