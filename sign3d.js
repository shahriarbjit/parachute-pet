// The 3D sign the pet holds up: a mailbox on a glossy board, raised letters, buttons that press in.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import * as fontData from './fonts.js';

// ===== Colours =====
const C = { board: '#3b3fa8', edge: '#ffc93c', title: '#fff6dd', sub: '#e4e6ff' };
const W = 480, H = 430; // everything is laid out in this space, then scaled to the window
const BOARD = { w: 418, h: 220, y: -39 };
const { PI, sin, cos, exp, max, min } = Math;
const $ = (id) => document.getElementById(id);
const calmDown = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
const placed = []; // puts each real button over its 3D one
function fit() {
  const k = window.innerWidth / W;
  renderer.setPixelRatio(max(devicePixelRatio, 2)); renderer.setSize(window.innerWidth, window.innerHeight);
  for (const put of placed) put(k);
}
fit(); window.addEventListener('resize', fit);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
{ const maker = new THREE.PMREMGenerator(renderer); scene.environment = maker.fromScene(new RoomEnvironment(), 0.04).texture; maker.dispose(); }
scene.environmentIntensity = 0.6;
const camera = new THREE.PerspectiveCamera(26, W / H, 50, 3000);
camera.position.z = H / 2 / Math.tan((13 * PI) / 180);
const sun = new THREE.DirectionalLight('#fff1dc', 2.2); sun.position.set(-160, 260, 320);
const rim = new THREE.DirectionalLight('#9fd8ff', 1.1); rim.position.set(220, 80, 120);
scene.add(sun, rim);

const glossy = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2, ...o });
const gold = new THREE.MeshPhysicalMaterial({ color: C.edge, metalness: 0.75, roughness: 0.24, clearcoat: 0.5 });
const mats = { board: glossy(C.board, { roughness: 0.55, clearcoat: 0.25, envMapIntensity: 0.55 }), title: glossy(C.title, { roughness: 0.45, clearcoat: 0.3 }), side: glossy('#e08a00'), sub: new THREE.MeshBasicMaterial({ color: C.sub }) };
const chunky = new Font(fontData.lilita), round = new Font(fontData.fredoka);

const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
function slab(w, h, r, depth, bevel) { // a thick rounded plate with soft edges
  const s = new THREE.Shape(), x = w / 2 - bevel, y = h / 2 - bevel; r -= bevel;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5);
  return new THREE.ExtrudeGeometry(s, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 20 });
}
function write(parent, text, font, size, mat, { x = 0, y = 0, z = 0, depth = 0, bevel = 0, fit = 1e9 } = {}) { // centred text
  const g = new TextGeometry(text, { font, size, depth: depth || 0.5, curveSegments: 8, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.55, bevelSegments: 3 });
  g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x;
  g.translate(-(b.min.x + b.max.x) / 2, 0, 0);
  const m = mesh(parent, g, mat, x, y, z); m.scale.setScalar(min(1, fit / w));
  return m;
}

function paint(text, y) { // flat lettering with the fonts of Windows
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1100; c.height = 170;
  let size = 112; const font = () => { g.font = `700 ${size}px "Segoe UI", "Nirmala UI", sans-serif`; };
  for (font(); g.measureText(text).width > 1050 && size > 30; size -= 4) font();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e08a00'; g.fillText(text, 550, 91); g.fillStyle = C.title; g.fillText(text, 550, 85);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  mesh(words, new THREE.PlaneGeometry(364, 56), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }), 0, y, 2);
}

// ---------- the sign ----------
const all = group(scene, 0, -H / 2);         // turns and grows from the bottom, where the pet holds it
const sway = group(all, 0, H / 2);
mesh(sway, new THREE.CylinderGeometry(5, 5, 96, 20), gold, 0, -171, -10);
mesh(sway, new THREE.SphereGeometry(8.5, 24, 16), gold, 0, -H / 2 + 9, -10);
const board = group(sway, 0, BOARD.y);
mesh(board, slab(BOARD.w + 14, BOARD.h + 14, 40, 8, 4), gold, 0, 0, -10);
mesh(board, slab(BOARD.w, BOARD.h, 34, 9, 5), mats.board, 0, 0, -2);
for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) mesh(board, new THREE.SphereGeometry(5, 20, 14), gold, x * (BOARD.w / 2 - 20), y * (BOARD.h / 2 - 20), 12).scale.z = 0.6;
const FACE = 12.5; // front of the board
const words = group(board, 0, 0, FACE);

// ---------- mailbox: an arched box with a door, a flag and a letter inside ----------
const mailbox = group(sway, 0, BOARD.y + BOARD.h / 2 + 12, 20);
const turn = group(mailbox); turn.rotation.y = -0.5;
const MW = 84, MH = 78, MD = 78, blue = glossy('#3f7bff'), deep = glossy('#2450c4');
const arch = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI); s.lineTo(-r, 0); return s; };
{
  const wall = arch(MW, MH); wall.holes.push(arch(MW - 10, MH - 8)); // hollow, so you can see inside
  mesh(turn, new THREE.ExtrudeGeometry(wall, { depth: MD, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 3, curveSegments: 32 }), blue, 0, 0, -MD / 2);
  mesh(turn, new THREE.ExtrudeGeometry(arch(MW, MH), { depth: 3, bevelEnabled: false, curveSegments: 32 }), deep, 0, 0, -MD / 2 - 1);
  mesh(turn, new THREE.BoxGeometry(MW - 10, 1, MD - 4), glossy('#17306f'), 0, 4.5, 0);
  mesh(turn, new THREE.BoxGeometry(MW + 10, 6, MD + 8), gold, 0, -3, 0);
}
const door = group(turn, 0, 0, MD / 2 + 2);
mesh(door, new THREE.ExtrudeGeometry(arch(MW, MH), { depth: 3, bevelSize: 1.5, bevelThickness: 1.5, bevelSegments: 3, curveSegments: 32 }), blue);
mesh(door, new THREE.SphereGeometry(5, 20, 16), gold, 0, MH - 20, 8);
const flag = group(turn, MW / 2 + 5, 34, 4);
mesh(flag, new THREE.CylinderGeometry(2.4, 2.4, 44, 12), gold, 0, 20); mesh(flag, new THREE.SphereGeometry(4.5, 16, 12), gold);
mesh(flag, slab(5, 18, 2.4, 22, 1), glossy('#ff3b4e'), 0, 36, -22);
const letter = group(turn, 0, 34, 0);
{
  mesh(letter, slab(58, 38, 4, 2, 1), glossy('#fffaf0', { roughness: 0.7, clearcoat: 0 }));
  const flapShape = new THREE.Shape(); flapShape.moveTo(-27, 17); flapShape.lineTo(27, 17); flapShape.lineTo(0, -4); flapShape.closePath();
  mesh(letter, new THREE.ExtrudeGeometry(flapShape, { depth: 1, bevelSize: 0.6, bevelThickness: 0.6, bevelSegments: 2 }), glossy('#ecdcbb', { roughness: 0.7, clearcoat: 0 }), 0, 0, 3);
  mesh(letter, new THREE.SphereGeometry(6, 24, 16), glossy('#e63950'), 0, -2, 5).scale.z = 0.5;
}
const mail = { open: 0 };

// ---------- buttons ----------
const buttons = [
  { id: 'done', w: 150, x: -108, face: '#ffc93c', base: '#b87400', text: '#4a2c00' },
  { id: 'later', w: 200, x: 83, face: '#fff6dd', base: '#b9a878', text: '#0b5f57' },
].map((b) => {
  const g = group(board, b.x, -70, FACE - 2), BH = 46;
  mesh(g, slab(b.w, BH, 22, 4, 2), glossy(b.base), 0, -3, 0);
  const cap = group(g, 0, 0, 5);
  mesh(cap, slab(b.w - 2, BH - 2, 21, 5, 4), glossy(b.face));
  const ink = glossy(b.text, { roughness: 0.6, clearcoat: 0.1 });
  const label = (text) => {
    if (o.words) { cap.remove(o.words); o.words.geometry.dispose(); }
    $(b.id).textContent = text;
    o.words = write(cap, text, chunky, 19, ink, { y: -7, z: 9.5, depth: 1.5, bevel: 0.6, fit: b.w - 28 });
  };
  const o = { ...b, label, g, cap, el: $(b.id), over: 0, down: 0, isOver: false, isDown: false };
  placed.push((k) => { o.el.style.cssText = `width:${b.w * k}px;height:${(BH + 4) * k}px;left:${(W / 2 + b.x - b.w / 2) * k}px;top:${(H / 2 - (BOARD.y - 70) - BH / 2 - 2) * k}px`; });
  placed[placed.length - 1](window.innerWidth / W);
  o.el.onpointerenter = () => { o.isOver = true; }; o.el.onpointerleave = () => { o.isOver = o.isDown = false; };
  o.el.onpointerdown = () => { o.isDown = true; };
  o.el.onclick = () => { if (closing) return; o.isDown = false; o.down = 1; closing = b.id; closeT = 0; };
  return o;
});

// ---------- gold sparkles when it appears ----------
const star = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.4 : 8, a = (i / 10) * PI * 2 + PI / 2; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 2, bevelSize: 0.8, bevelThickness: 1, bevelSegments: 2 }); })();
const stars = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * PI * 2; return { m: mesh(scene, star, gold), a, speed: 150 + (i * 53) % 90, spin: 2 + (i % 4) }; });

// ---------- animation ----------
let t = 0, since = 99, closing = null, closeT = 0, mx = 0, my = 0;
const S = { size: 0, v: 0, rx: 0, ry: 0 };
const ease = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));
window.addEventListener('pointermove', (e) => { touched = performance.now(); mx = (e.clientX / window.innerWidth) * 2 - 1; my = (e.clientY / window.innerHeight) * 2 - 1; });
document.addEventListener('pointerleave', () => { mx = my = 0; });

function step(dt) {
  t += dt; since += dt;
  if (closing) closeT += dt;
  const opening = closing === 'done'; // let the letter come out first
  const want = closing && closeT > (opening ? 1.05 : 0.16) ? 0 : 1;
  S.v += (want - S.size) * 190 * dt - S.v * (want ? 15 : 27) * dt; S.size = max(0.001, S.size + S.v * dt);
  all.scale.setScalar(calmDown ? want || 0.001 : S.size);
  all.rotation.y = calmDown ? 0 : (1 - min(1, S.size)) * -2.4;
  const m = calmDown ? 0 : 1;
  S.ry = ease(S.ry, mx * 0.16, 7, dt); S.rx = ease(S.rx, my * 0.09, 7, dt);
  sway.rotation.set(S.rx + sin(t * 1.3) * 0.03 * m, S.ry + sin(t * 0.9) * 0.09 * m, sin(t * 1.1) * 0.012 * m);

  mail.open = ease(mail.open, opening ? 1 : 0, 9, dt);
  const nudge = since % 3 < 0.7 && !opening ? sin(since * 30) * 0.05 * m : 0; // shakes now and then: "open me!"
  mailbox.rotation.z = nudge; mailbox.position.y = BOARD.y + BOARD.h / 2 + 12 + Math.abs(nudge) * 60;
  door.rotation.x = mail.open * 1.75;
  flag.rotation.x = -1.5 * (1 - min(1, max(0, (since - 0.5) * 3))) + sin(t * 3) * 0.04 * m;
  const k = max(0, min(1, (closeT - 0.25) / 0.7)) * (opening ? 1 : 0);
  letter.position.set(0, 34 + sin(k * PI * 0.7) * 26, k * 125); letter.scale.setScalar(1 + k * 0.55); letter.rotation.y = 0.5 * k;
  for (const b of buttons) {
    b.over = ease(b.over, b.isOver ? 1 : 0, 16, dt); b.down = ease(b.down, b.isDown || closing === b.id ? 1 : 0, 26, dt);
    b.cap.position.z = 5 + b.over * 3 - b.down * 6; b.cap.position.y = -b.down * 2.5; b.g.scale.setScalar(1 + b.over * 0.035);
  }
  for (const s of stars) { // burst out from behind the board
    const k = since / 1.3; s.m.visible = k < 1 && !calmDown;
    const d = 70 + s.speed * (1 - (1 - min(1, k)) ** 3) * 0.85;
    s.m.position.set(cos(s.a) * d * 1.15, sin(s.a) * d * 0.8 + 10, 40); s.m.rotation.set(t * s.spin, t * s.spin * 0.7, t); s.m.scale.setScalar(max(0.001, sin(min(1, k) * PI)));
  }
  if (closing && closeT > (opening ? 1.4 : 0.5)) { const what = closing; closing = null; S.size = 0; S.v = 0; live = false; sign.act(what); }
}
const draw = () => renderer.render(scene, camera);
let live = false, last = 0, saver = false, touched = 0; // on battery it is only drawn while it shakes, or while you use it
function frame(now) {
  requestAnimationFrame(frame);
  if (!live) return;
  let dt = min((now - last) / 1000, 0.1); last = now;
  if (saver && since > 4 && since % 3 >= 0.9 && !closing && now - touched > 1000) { since += dt; return; }
  for (; dt > 0; dt -= 1 / 120) step(min(dt, 1 / 120));
  draw();
}
requestAnimationFrame(frame);

function chime() { // soft bell notes
  const ac = new AudioContext();
  [659, 784, 988].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + 0.05 + i * 0.19;
    o.frequency.value = f; o.connect(g).connect(ac.destination);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.16, at + 0.02); g.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
    o.start(at); o.stop(at + 1);
  });
  setTimeout(() => ac.close(), 2500);
}

sign.onShow((d) => {
  closing = null; mail.open = 0; saver = !!d.saver;
  buttons.forEach((b, i) => b.label(d.buttons[i]));
  for (const m of [...words.children]) { words.remove(m); m.geometry.dispose(); }
  d.title.forEach((line, i) => {
    const small = i === 0, at = { y: small ? 54 : 46 - i * 46, depth: small ? 4 : 7, bevel: small ? 1 : 1.6, fit: BOARD.w - 54 };
    if (/^[\x20-\x7e]*$/.test(line)) write(words, line, chunky, small ? 24 : 36, [mats.title, mats.side], at);
    else paint(line, at.y + 13); // names in other alphabets, such as Bangla
  });
  write(words, d.text, round, 13.5, mats.sub, { y: -31, z: 0.6, fit: BOARD.w - 60 });
  $('words').textContent = `${d.title.join(' ')} ${d.text}`;
  S.size = 0.001; S.v = 0; since = 0; last = performance.now(); live = true;
  step(1 / 120); draw();
  if (d.sound) chime();
  sign.act('ready');
});
sign.act('loaded');
