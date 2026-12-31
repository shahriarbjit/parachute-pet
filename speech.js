// What the pet says to you: short sentences in the same kind of bubble as the letters you type. The words come one by one, as it speaks them. The cat has a small bubble of its own.
// Your day is one sentence after the other: click the bubble for the next one. Leave it and it goes away by itself. It is loaded the first time it is needed.
import { CALLS, play } from './meow.js';

// ===== What it says. Words between * * are the important ones; it never uses the same line twice in a row =====
const DAY = {
  time: (t, h) => [`Boss, it's already *${t}*`, `It's *${t}* now, Boss`, h < 5 || h > 21 ? `Boss, it's *${t}*. Getting late!` : `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, Boss! It's *${t}*`],
  date: (d) => [`Today is *${d}*, Boss`, `Boss, it's *${d}* today`],
  holiday: (h) => {
    const date = h.from === h.to ? long(h.from) : `${h.from.slice(5, 7) === h.to.slice(5, 7) ? Number(h.from.slice(8)) : brief(h.from)} to ${brief(h.to)}`, moon = h.moon && h.away ? '. The moon may change it' : '';
    if (!h.away) return [`Boss, it's a holiday today: *${h.name}*`, `Today is *${h.name}*, Boss. It's a *holiday*`];
    if (h.away === 1) return [`Boss, tomorrow is *${h.name}*, *${date}*. A holiday!${moon.slice(1)}`];
    return [`Boss, next holiday is *${h.name}* on *${date}*${moon}`, `*${h.name}* is *${h.away} days* away, Boss: *${date}*${moon}`];
  },
  work: (w) => ({ // where you are in your work day
    before: () => [`*Lunch* is at *${clock(w.hour)}*, Boss, in *${short(w.left)}*`, `Boss, *${short(w.left)}* until *lunch*`],
    lunch: () => [`It's your *lunch* break, Boss, until *${clock(w.hour)}*`],
    after: () => [`You leave at *${clock(w.hour)}*, Boss, in *${short(w.left)}*`, `Boss, *${short(w.left)}* until you *go home*`],
    over: () => ['Your work day is *over*, Boss. Time to *go home*!'],
    off: () => ["It's your *day off*, Boss. Relax!", 'No work today, Boss. Enjoy your *day off*!'],
  })[w.at](),
  ahead: (a) => { // the days off that start tomorrow
    if (a.weekend) return [`Boss, your *weekend* starts tomorrow${a.name ? `, with *${a.name}*` : ''}!`, `*Weekend* tomorrow, Boss! Back on *${back(a)}*`];
    if (a.days === 1) return [`Boss, tomorrow is a holiday: *${a.name}*${a.moon ? '. The moon may change it' : ''}`, `No work tomorrow, Boss. It's *${a.name}*${a.moon ? ', if the moon agrees' : ''}`];
    return [`Boss, *${a.days} days off* from tomorrow, with *${a.name}*${a.moon ? '. The moon may change it' : ''}`, `*${a.days} days off* start tomorrow, Boss: *${a.name}*. Back on *${back(a)}*${a.moon ? ', if the moon agrees' : ''}`];
  },
  screen: (d, secs) => secs < 7200 ? [`Only *${d}* on screen so far, Boss. Nice!`, `Boss, just *${d}* of screen time today`]
    : secs < 25200 ? [`Boss, you've been on screen for *${d}*`, `That's *${d}* of screen time, Boss`] : [`Boss, *${d}* on screen. That's a lot!`, `Already *${d}* on screen, Boss. Take it easy!`],
  clicks: (d) => [`You've clicked *${d} times* today, Boss`, `Boss, *${d} clicks* today. Busy hands!`],
  code: (d) => [`You spent *${d}* in *VS Code*, Boss. Good work!`, `Boss, you've been in *VS Code* for *${d}*`],
  chrome: (d) => [`Boss, *Chrome* kept you busy for *${d}*`, `And *${d}* in *Chrome*, Boss`, `*${d}* in *Chrome* today, Boss`],
  youtube: (d) => [`Boss, you've been on *YouTube* for *${d}* today`, `And *${d}* of *YouTube* today, Boss`, `Boss, *${d}* of *YouTube* so far`],
  stretch: (d) => [`Boss, *${d}* without a break so far`, `*${d}* nonstop, Boss. A little *stretch* soon?`], // only as a remark
  off: () => ["Boss, I'm not *counting* right now"],
};
const clicks = (d, before, after = '') => (d.clicks > 0 ? `${before} *${many(d.clicks)} clicks*${after}` : ''); // left out when there are none
const WARN = { // always with your numbers of this moment
  rest: (d) => [`Boss, *${short(d.stretch)}* without a break${clicks(d, ' and', ' today')}. Shall we *rest*?`, `*${short(d.stretch)}* nonstop, Boss${clicks(d, ', and', ' today')}. Time for a *break*?`],
  screen: (d) => [`Boss, you're at *${short(d.screen)}* on screen${clicks(d, ' and')} today. Time to *rest*!`, `Already *${short(d.screen)}* on screen${clicks(d, ' and')}, Boss. Please *rest* your eyes`],
  tube: (d) => [`Boss, *${short(d.youtube)}* of *YouTube* today. How about a little *walk*?`, `You've watched *YouTube* for *${short(d.youtube)}*, Boss. Let's *stretch* our legs!`],
  late: (d, now) => d.screen < 60 ? [`Boss, it's *${time(now)}*. Time for *bed*?`] : [`Boss, it's *${time(now)}*, and you're at *${short(d.screen)}* on screen. Time for *bed*?`, `It's *${time(now)}*, Boss, after *${short(d.screen)}* on screen. Let's *sleep* soon!`],
};
const onScreen = (d, before, after = '') => (d.screen >= 60 ? `${before} *${short(d.screen)}* on screen${after}` : '');
const PLAN = { // your work day; these wait for your click too, but nothing is wrong
  lunch: (d, now) => [`Boss, it's *${time(now)}*. *Lunch* time${onScreen(d, ', after')}!`, `*Lunch* time, Boss! It's *${time(now)}*${onScreen(d, ', and you did', ' already')}`],
  back: (d, now) => [`Boss, it's *${time(now)}*. Lunch is over, *back to work*!`, d.work?.at === 'after' ? `*Back to work*, Boss! It's *${time(now)}*, *${short(d.work.left)}* until you go home` : `*Back to work*, Boss! It's *${time(now)}*`],
  leave: (d, now) => [`Boss, it's *${time(now)}*. Time to *go home*!${onScreen(d, '', `${clicks(d, ' and')} today`)}`, `It's *${time(now)}*, Boss${onScreen(d, ', after')}. Time to *go home*, see you ${d.ahead ? `on *${back(d.ahead)}*` : '*tomorrow*'}!`],
  eve: (d) => DAY.ahead(d.ahead),
};

// ===== Colours and timing =====
const LOOK = { calm: { line: '#0b4f48', low: '#dff6f1' }, warn: { line: '#b8431a', low: '#ffeadd' }, cat: { line: '#8a3d10', low: '#ffefd6' } };
const INK = ['#c2255c', '#3451d1', '#8a3ec9', '#c2410c', '#0f7d3e']; // each word flashes in one of these; the important ones keep changing
const WIDE = 162, WORD = 130, READ = 2000, STAY = 20000; // longest line, and milliseconds: for each word, to read it, and how long a warning or reminder waits for you
const { min, max, sin, PI } = Math;

const css = document.createElement('style');
css.textContent = `
.speech { position: absolute; left: 0; top: 0; visibility: hidden; cursor: pointer; font: 600 12.6px/1.28 "Segoe UI Variable Text", "Segoe UI", "Nirmala UI", sans-serif; color: var(--line); }
.speech.up { visibility: visible; }
.speech .move { position: absolute; left: 0; top: 0; }
.speech .bub { position: relative; box-sizing: border-box; border: 2px solid var(--line); border-radius: 16px; background: linear-gradient(#fff 25%, var(--low)); transform-origin: var(--tail) calc(100% + 10px); }
.speech .say { position: absolute; left: 50%; top: 50%; width: ${WIDE}px; transform: translate(-50%, -50%); text-align: center; text-wrap: balance; }
.speech .keep { white-space: nowrap; }
.speech .word { display: inline-block; }
.speech .key { font-weight: 800; color: var(--c); }
.speech.cat .say { font: 900 14.5px/1.2 "Segoe UI Black", "Segoe UI", sans-serif; }
.speech .tail { position: absolute; left: var(--tail); top: 100%; margin: -1px 0 0 -9px; overflow: visible; }
.speech .tail path { fill: var(--low); stroke: var(--line); stroke-width: 2; stroke-linejoin: round; }
.speech .right .bub { transform-origin: -10px var(--tail); } .speech .left .bub { transform-origin: calc(100% + 10px) var(--tail); }
.speech .right .tail, .speech .left .tail { top: var(--tail); margin: -6px 0 0; }
.speech .right .tail { left: -14px; transform: rotate(90deg); } .speech .left .tail { left: calc(100% - 4px); transform: rotate(-90deg); }
@media (prefers-reduced-motion: no-preference) {
  .speech .bub { transition: width .26s cubic-bezier(.3, 1.6, .5, 1), height .26s cubic-bezier(.3, 1.6, .5, 1); }
  .speech.up .bob { animation: speech-float 2.2s ease-in-out infinite; }
  .speech.up .bub { animation: speech-in .46s cubic-bezier(.3, 1.8, .5, 1) both; }
  .speech.up .bub.next { animation: speech-next .4s ease-out; }
  .speech .word { animation: speech-word .44s ease-out both; animation-delay: calc(var(--from) + var(--n) * ${WORD}ms); }
  .speech .key { animation: speech-word .44s ease-out both, speech-shine 2.4s ease-in-out infinite; animation-delay: calc(var(--from) + var(--n) * ${WORD}ms), calc(var(--from) + var(--n) * ${WORD}ms + .5s); }
  .speech.up.out .bub { animation: speech-out .2s ease-in both; }
}
@keyframes speech-in { from { transform: scale(0) rotate(-8deg); } to { transform: none; } }
@keyframes speech-next { 25% { transform: scale(.92, .86); } 60% { transform: scale(1.04, 1.07); } }
@keyframes speech-out { 30% { transform: scale(1.06); opacity: 1; } to { transform: scale(.1); opacity: 0; } }
@keyframes speech-float { 50% { transform: translateY(-2px); } }
@keyframes speech-word { 0% { opacity: 0; transform: translateY(9px) scale(.3) rotate(-12deg); color: var(--c); } 45% { opacity: 1; transform: translateY(-3px) scale(1.2) rotate(3deg); color: var(--c); } 72% { transform: scale(.95); color: var(--c); } 100% { transform: none; } }
@keyframes speech-shine { 0%, 100% { color: var(--c); transform: none; } 12% { transform: translateY(-2.5px); } 24% { transform: none; } 50% { color: var(--c2); } }
`;
document.head.append(css);

// ---------- a bubble: above a head, or beside it when there is no room ----------
const PARTS = '<div class="move"><div class="bob"><div class="bub"><svg class="tail" width="18" height="12" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 0Q7 3 9 11Q11 3 17 0"/></svg><div class="say"></div></div></div></div>';
function bubble(name) {
  const box = document.createElement('div'); box.className = name; box.setAttribute('role', 'status'); document.body.append(box);
  const b = { box, k: 1, w: 0, h: 0, at: null, show(k, look) {
    b.k = k; b.at = null; box.className = name; box.style.zoom = k; box.style.setProperty('--line', look.line); box.style.setProperty('--low', look.low);
    box.innerHTML = PARTS; b.move = box.querySelector('.move'); b.bub = box.querySelector('.bub'); b.say = box.querySelector('.say');
  }, word(text, home, n, ink, key) {
    const s = document.createElement('span'); s.className = key ? 'word key' : 'word'; s.textContent = text;
    s.style.setProperty('--n', n); s.style.setProperty('--c', INK[ink % INK.length]); s.style.setProperty('--c2', INK[(ink + 2) % INK.length]); home.append(s);
  }, fit(text) { // the bubble takes the size of the words
    const words = [...b.say.querySelectorAll('.word')], left = min(...words.map((w) => w.offsetLeft)), right = max(...words.map((w) => w.offsetLeft + w.offsetWidth));
    b.w = max(58, right - left + 26); b.h = b.say.offsetHeight + 15; b.bub.style.width = `${b.w}px`; b.bub.style.height = `${b.h}px`; box.setAttribute('aria-label', text);
  }, up() { void box.offsetWidth; box.classList.add('up'); }, hide() { box.className = name; box.innerHTML = ''; },
  place(x, y, side, dt, flying) { // x, y: the top of the head; side: how far to go sideways when there is no room above. flying: always sideways, because the parachute is above. In screen pixels, y from the top. It trails a little behind.
    const { k } = b, w = b.w * k, h = b.h * k, beside = flying || y - 12 * k - h < 4, right = flying ? x - side - w < 6 : x + side + w < innerWidth - 6; // the letters you type are on the right
    const gx = beside ? (right ? x + side : x - side - w) : min(max(x - w * 0.5, 6), innerWidth - w - 6), gy = beside ? min(max(y - h * 0.3, 6), innerHeight - h - 6) : y - 12 * k - h;
    const at = b.at ||= { x: gx, y: gy }, e = 1 - Math.exp(-dt * 11); at.x += (gx - at.x) * e; at.y += (gy - at.y) * e;
    at.x = min(max(at.x, 2), innerWidth - w - 2); at.y = min(max(at.y, 2), innerHeight - h - 2);
    const where = beside ? (at.x + w / 2 > x ? 'right' : 'left') : 'above', tail = beside ? min(max((y + 16 * k - at.y) / k, 17), b.h - 17) : min(max((x - at.x) / k, 22), b.w - 22);
    const now = `${where} ${(at.x / k).toFixed(1)} ${(at.y / k).toFixed(1)} ${tail.toFixed(1)}`; if (b.move.dataset.at === now) return;
    b.move.dataset.at = now; b.move.className = `move ${where}`; b.move.style.transform = `translate(${(at.x / k).toFixed(1)}px, ${(at.y / k).toFixed(1)}px)`; b.bub.style.setProperty('--tail', `${tail.toFixed(1)}px`);
  } };
  return b;
}
const pet = bubble('speech'), cat = bubble('speech cat');

// ---------- what it says ----------
const time = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, ' ').replace(':00', '');
const short = (s) => { const m = Math.floor(s / 60), h = Math.floor(m / 60); return !h ? `${m} min` : m % 60 ? `${h}h ${m % 60}m` : h > 1 ? `${h} hours` : '1 hour'; };
const dated = (key, how) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...how }).replace(/^([A-Z]\w+),? /, '$1, ');
const long = (key) => dated(key, { weekday: 'short' }), brief = (key) => dated(key);
const back = (a) => dated(a.back, a.days > 5 ? { weekday: 'short' } : { weekday: 'long', day: undefined, month: undefined }); // the day you work again
const clock = (h) => time(new Date(2000, 0, 1, Math.floor(h), (h % 1) * 60));
const many = (n) => Math.round(n).toLocaleString('en-US');
const said = {}, lately = []; // the last line of each kind, and what the last remarks were about
function pick(kind, lines, alone) { const fresh = lines.filter((l, i) => i !== said[kind] && !(alone && l.startsWith('And '))), line = fresh[Math.floor(Math.random() * fresh.length)] || lines[0]; said[kind] = lines.indexOf(line); return line; }
function sentences(d, now) {
  const one = WARN[d.kind] || PLAN[d.kind]; if (one) return [pick(d.kind, one(d, now))];
  const list = [], remark = d.kind === 'remark', whole = remark || d.kind === 'day', add = (kind, ...facts) => list.push([kind, facts]), spent = (kind) => { if (d[kind] >= 60) add(kind, short(d[kind]), d[kind]); };
  add('time', time(now), now.getHours());
  if (whole) add('date', now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }).replace(/^(\w+),? /, '$1, '));
  if (whole) { if (d.work && !(d.work.at === 'off' && d.holiday?.away === 0)) add('work', d.work); if (d.ahead) add('ahead', d.ahead); }
  if (d.holiday && (!whole || !d.ahead || d.ahead.weekend)) add('holiday', d.holiday); // or it was just said
  if (!remark || !d.off) {
    spent('screen');
    if (d.clicks > 0) add('clicks', many(d.clicks));
    if (whole) { spent('code'); spent('chrome'); spent('youtube'); }
  }
  if (remark) { // only one of them, and something else than the last times
    if (d.stretch >= 1200) add('stretch', short(d.stretch));
    let fresh = list.filter(([kind]) => !lately.includes(kind)); if (!fresh.length) { lately.splice(0, lately.length - 1); fresh = list.filter(([kind]) => kind !== lately[0]); }
    const [kind, facts] = fresh[Math.floor(Math.random() * fresh.length)] || list[0]; lately.push(kind); return [pick(kind, DAY[kind](...facts), true)];
  }
  if (whole && d.off) add('off');
  return list.map(([kind, facts]) => pick(kind, DAY[kind](...facts)));
}

// ---------- up and down ----------
let on = false, over = false, timer = 0, end = null, warning = false, asks = false, day = false, aside = false, list = [], openedAt = 0;
let tone = 0, count = 0, spokeAt = 0; // the next colour, how many words, and when it began to speak
export const isOn = () => on, isWarning = () => on && warning, isAsking = () => on && asks, isDay = () => on && day, age = () => performance.now() - openedAt;
export function open(d, scale, done) { // d.kind: 'hour', 'day', 'remark' (one short thing while it walks or plays), what to warn about, or a part of your work day
  close(null); clearTimeout(timer);
  on = true; over = false; end = done; warning = !!WARN[d.kind]; asks = warning || !!PLAN[d.kind]; day = d.kind === 'day'; aside = d.kind === 'remark'; openedAt = performance.now(); list = sentences(d, new Date());
  pet.show(scale, LOOK[warning ? 'warn' : 'calm']); say(list.shift(), 260); pet.up();
}
function say(text, from) { // the words hop in as they are spoken
  const el = pet.say; count = 0; el.style.setProperty('--from', `${from}ms`); el.replaceChildren();
  text.replace(/\*([^*]+)\*([.,!?]+)/g, '*$1$2*').split('*').forEach((part, i) => { // a comma or full stop stays with its word
    const key = i % 2 === 1, home = key ? Object.assign(document.createElement('span'), { className: 'keep' }) : el, ink = tone;
    if (key) { tone++; el.append(home); }
    for (const w of part.split(/( )/)) {
      const boss = /^Boss/.test(w); if (w === ' ') home.append(' '); else if (w) pet.word(w, home, count++, key ? ink : boss ? 3 : count + tone, key || boss);
    }
  });
  pet.fit(text.replaceAll('*', '')); spokeAt = performance.now() + from; wait(asks ? STAY : from + count * WORD + READ + (aside ? 1500 : 0)); // a remark comes unasked, so you get more time to see it
}
function next() { // the next sentence, or the end
  if (!list.length) { close(false); return; }
  pet.bub.classList.remove('next'); void pet.bub.offsetWidth; pet.bub.classList.add('next'); say(list.shift(), 60);
}
function wait(ms, more = 8000) { clearTimeout(timer); timer = setTimeout(() => { if (over && more > 0) wait(600, more - 600); else next(); }, ms); } // it stays a little longer while the mouse is on it
export function word() { // the word it is speaking now, and how far its mouth is open (0..1)
  const p = (performance.now() - spokeAt) / WORD, n = Math.floor(p); return on && p >= 0 && p < count ? { n, open: sin((p - n) * PI) } : null;
}
export function tap() { if (day && list.length) next(); else close(true); } // you clicked it
export function close(answer) { // true: you clicked it, false: nobody did, null: something else came first
  if (!on) return;
  on = over = false; clearTimeout(timer); pet.box.classList.add('out'); timer = setTimeout(pet.hide, 210);
  const f = end; end = null; f?.(answer);
}
export function place(x, y, side, dt, flying) { if (on) pet.place(x, y, side, dt, flying); }
export function hit(x, y) { const { at, w, h, k } = pet; return over = on && !!at && x >= at.x && x <= at.x + w * k && y >= at.y && y <= at.y + (h + 6) * k; } // is the mouse on it?

// ---------- the cat calls ----------
let call = null, calledAt = 0, callEnd = 0, before = '';
export const isMeow = () => !!call;
export const mouth = () => { const p = call ? (performance.now() - calledAt - 60) / call.secs / 1000 : 2; return p > 0 && p < 1 ? sin(p ** 0.8 * PI) : 0; }; // how far the cat's mouth is open
export function meow(scale, sound) {
  const names = Object.keys(CALLS).filter((n) => n !== before); before = names[Math.floor(Math.random() * names.length)];
  clearTimeout(callEnd); call = CALLS[before]; calledAt = performance.now(); if (sound) play(call);
  cat.show(scale, LOOK.cat); cat.say.style.setProperty('--from', '90ms'); [...call.word].forEach((c, i) => cat.word(c, cat.say, i * 0.5, i + tone, true)); tone++; cat.fit(call.word); cat.up();
  callEnd = setTimeout(() => { call = null; cat.box.classList.add('out'); callEnd = setTimeout(cat.hide, 210); }, 1900);
}
export function placeMeow(x, y, side, dt) { if (call) cat.place(x, y, side, dt); }
