// The cat's own little laptop. It hops out closed, the cat lifts the lid, the screen lights up, and it types along with the pet's notes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { vinyl, add, group, bake, shadowTex } from './pet3d.js';
const { PI, sin, min, max } = Math;

// ===== Change these to restyle the laptop =====
const C = { shell: '#c4cad5', metal: ['#e4e9ed', '#c2c9d3', '#9aa1b0', '#6f7183'], logo: '#1b2233', frame: '#1b2438', light: '190,222,255' };
const WIDE = 42, DEEP = 24, TALL = 25, LOGO = 15, OPEN = 0.12; // the lid's back faces you, the keyboard reaches towards the cat (-z)

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const apple = canvas(256, 256, (g) => { // the logo on the lid
  g.scale(0.46, 0.46); g.translate(-699, -389); g.fillStyle = C.logo;
  g.fill(new Path2D('M980 551C950 551 926 528 888 528C808 528 754 598 754 690C754 800 830 936 897 936C932 936 946 911 990 911C1032 911 1046 934 1083 934C1140 934 1182 852 1200 790C1154 772 1126 730 1126 680C1126 634 1150 597 1182 576C1158 545 1122 525 1078 525C1036 525 1008 551 980 551ZM975 519C971 452 1016 400 1083 398C1087 464 1036 521 975 519Z'));
});
const metal = canvas(168, 100, (g) => { // light at the top, darker at the bottom, with a soft shine
  const down = g.createLinearGradient(0, 0, 0, 100); C.metal.forEach((c, i) => down.addColorStop(i / (C.metal.length - 1), c));
  g.beginPath(); g.roundRect(1, 1, 166, 98, 6); g.clip(); g.fillStyle = down; g.fillRect(0, 0, 168, 100);
  const shine = g.createRadialGradient(84, 40, 5, 84, 40, 95); shine.addColorStop(0, 'rgba(255,255,255,.28)'); shine.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = shine; g.fillRect(0, 0, 168, 100);
});

export const laptop = new THREE.Group(); laptop.visible = false;
const shade = add(laptop, new THREE.PlaneGeometry(66, 46), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 0, 0.3, -4); shade.rotation.x = -PI / 2;
const squash = group(laptop), base = group(squash), silver = vinyl(C.shell, { metalness: 0.25, roughness: 0.35 });
add(base, new RoundedBoxGeometry(WIDE + 1, 2.6, DEEP, 3, 1.1), silver, 0, 1.4, -DEEP / 2 + 1.4);
const hinge = add(base, new THREE.CylinderGeometry(1.1, 1.1, WIDE - 10, 12), vinyl(C.frame), 0, 2.7, 0.6); hinge.rotation.z = PI / 2;
const lid = group(base, 0, 2.8, 0);
add(lid, new RoundedBoxGeometry(WIDE, TALL, 1.7, 3, 0.8), silver, 0, TALL / 2, 0.2);
add(lid, new RoundedBoxGeometry(WIDE - 1.6, TALL - 1.6, 0.6, 2, 0.3), vinyl(C.frame, { roughness: 0.3 }), 0, TALL / 2, -0.6);
add(lid, new THREE.PlaneGeometry(WIDE, TALL), new THREE.MeshBasicMaterial({ map: metal, transparent: true, toneMapped: false }), 0, TALL / 2, 1.1);
const logo = add(lid, new THREE.PlaneGeometry(LOGO, LOGO), new THREE.MeshBasicMaterial({ map: apple, transparent: true, toneMapped: false }), 0, TALL / 2, 1.2);
const light = add(base, new THREE.PlaneGeometry(76, 58), new THREE.MeshBasicMaterial({ map: (() => { // the screen shines on the cat
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; const w = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  for (const [at, a] of [[0, 1], [0.45, 0.6], [1, 0]]) w.addColorStop(at, `rgba(${C.light},${a})`); g.fillStyle = w; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})(), transparent: true, depthWrite: false, toneMapped: false }), 0, 21, -3);

// ---------- opening and closing ----------
const FLY = 0.5, BOOT = 1.05, READY = 1.75; // seconds: in the air, lid up, started
const S = { on: false, opening: false, p: 0, lid: 0, lidV: 0, sq: 0, sqV: 0, glow: 0 };
export const events = { land() {}, boot() {} }; // set by app.js
export const show = (on) => { S.on = on; };
export const gone = () => { S.p = S.lid = S.lidV = S.glow = 0; laptop.visible = false; }; // away at once
export const busy = () => S.p > 0;
export const ready = () => S.p >= READY;
export const lifting = () => (S.opening && S.p > FLY && S.p < BOOT + 0.1 ? sin(min(1, (S.p - FLY) / (BOOT + 0.1 - FLY)) * PI) : 0); // the paw that opens it
export const out = () => { const k = min(1, S.p / FLY); return k * k * (3 - 2 * k); }; // 0: still with the cat, 1: in its place
export function tap() { if (ready()) { S.glow = 1; S.sqV -= 1.1; } } // it bounces a little with every key
export function step(dt, dir, size, lost) { // lost: not in front of the cat any more, so it closes first and opens again there
  const was = S.p, on = S.opening = S.on && !lost; S.p = on ? min(READY, S.p + dt) : max(0, min(S.p, BOOT + 0.1) - dt * 1.7);
  laptop.visible = S.p > 0; if (!laptop.visible) { S.lid = S.lidV = 0; return; }
  if (on && was < FLY && S.p >= FLY) { S.sqV = -7; events.land(); }
  if (on && was < BOOT && S.p >= BOOT) events.boot();
  const k = out(), up = S.p > (on ? FLY + 0.12 : FLY + 0.25) ? 1 : 0;
  for (let left = dt; left > 0; left -= 0.008) { const h = min(0.008, left); // springs: the lid swings a little too far and settles
    S.lidV += ((up - S.lid) * 150 - S.lidV * (up ? 11 : 24)) * h; S.lid = max(0, S.lid + S.lidV * h); if (S.lid === 0) S.lidV = 0;
    S.sqV += (-S.sq * 420 - S.sqV * 15) * h; S.sq += S.sqV * h; }
  lid.rotation.x = -PI / 2 + S.lid * (PI / 2 + OPEN);
  base.rotation.set((1 - k) * sin(k * PI) * 0.9, (1 - k) * PI * 2 * dir, 0); // one spin through the air
  laptop.scale.setScalar(size * (0.15 + 0.85 * k)); squash.scale.set(1 - S.sq * 0.6, 1 + S.sq, 1 - S.sq * 0.6); shade.material.opacity = k * k * 0.9; shade.visible = size === 1; // no shadow in the air
  const boot = max(0, (S.p - BOOT) / (READY - BOOT)); // the screen flashes on, then shines softly and flickers with every key
  light.visible = boot > 0; light.material.opacity = min(1, boot * 8) * (0.12 + 0.75 * max(0, 1 - boot * 1.3) + S.glow * 0.22);
  logo.scale.setScalar(1 + sin(min(1, boot * 1.6) * PI) * 0.16); // the logo greets you
  S.glow = max(0, S.glow - dt * 6);
}

// The page that flies from the place where you copied something into the pet's hands
export const page = new THREE.Group(); page.visible = false;
add(page, new RoundedBoxGeometry(23, 29, 1.6, 2, 0.7), vinyl('#ffffff', { roughness: 0.8 }), 0, 0, 0);
for (let i = 0; i < 4; i++) add(page, new THREE.PlaneGeometry(i === 3 ? 9 : 16, 2), new THREE.MeshBasicMaterial({ color: i % 2 ? '#f4845f' : '#14857b' }), i === 3 ? -3.5 : 0, 8 - i * 5, 1);
bake(laptop); bake(page);
