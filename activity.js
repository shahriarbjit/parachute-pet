// The diary of your day: which app, file, page or chat was in front, and for how long.
// No windows here, so it can be tested on its own. Everything stays in the "activity" folder.
const fs = require('fs');
const path = require('path');
const { dayKey } = require('./settings');

const AWAY = 180, KEEP = 14; // seconds without any input before you count as away; days a log is kept
const PRIVATE = /\b(bank|banking|bkash|nagad|password|passcode|otp|sign ?in|log ?in|wallet|payment|checkout|salary|payslip|medical|doctor)\b/i; // pages whose title is never written down
const NAMES = { dbeaver: 'DBeaver', postman: 'Postman', explorer: 'File Explorer', claude: 'Claude', windowsterminal: 'Terminal', powershell: 'PowerShell', notepad: 'Notepad', excel: 'Excel', winword: 'Word', powerpnt: 'PowerPoint', 'docker desktop': 'Docker Desktop' };
const tidy = (s) => s.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '').replace(/\s+/g, ' ').trim();

// a window title -> { app, what, detail }, or null when it should not be written down
function classify(app, title) {
  const a = String(app || '').toLowerCase(), t = tidy(String(title || ''));
  if (!a || /^(lockapp|logonui|electron|shellexperiencehost|searchhost|startmenuexperiencehost|textinputhost|applicationframehost)$/.test(a)) return null;
  if (a === 'code') {
    const s = t.replace(/ ?-? ?Visual Studio Code.*$/, '').replace(/^[●•] ?/, '').replace(/ \[[^\]]*\]/g, ''), i = s.lastIndexOf(' - ');
    return i < 0 ? { app: 'VS Code', what: s || 'no project', detail: '' } : { app: 'VS Code', what: s.slice(i + 3), detail: s.slice(0, i) };
  }
  if (a === 'ms-teams' || a === 'teams') {
    const p = t.replace(/^\(\d+\) ?/, '').split(' | ');
    return p[0] === 'Chat' && p.length > 2 ? { app: 'Teams chat', what: p[1], detail: '' } : { app: 'Teams', what: 'not a chat', detail: '' }; // meetings are not named
  }
  if (a === 'chrome' || a === 'msedge') {
    const name = a === 'chrome' ? 'Chrome' : 'Edge';
    if (/incognito|inprivate/i.test(t)) return { app: name, what: 'private window', detail: '' };
    const s = t.replace(/ - Google Chrome.*$/, '').replace(/( - [^-]*)? - Microsoft Edge.*$/, '').replace(/ and \d+ more pages?$/, '').replace(/^\(\d+\+?\) ?/, '');
    if (/ - Outlook$/.test(s)) return { app: name, what: 'Outlook mail', detail: '' };
    return { app: name, what: PRIVATE.test(s) ? 'private page' : s || 'new tab', detail: '' };
  }
  return { app: NAMES[a] || tidy(app), what: '', detail: '' }; // other apps: only the name
}

const TOTALS = ['screen', 'clicks', 'move', 'keys']; // seconds unlocked, mouse clicks, seconds the cursor moved, seconds of typing
const counted = (t) => { const o = { since: +t?.since || 0 }; for (const k of TOTALS) o[k] = Math.max(0, +t?.[k] || 0); return o; };
// what is in a saved day; older days hold only the list
function parse(text) { const d = JSON.parse(text), list = Array.isArray(d) ? d : d?.list; return { list: Array.isArray(list) ? list : [], totals: counted(d?.totals) }; }

function open(folder) {
  let day = '', list = [], totals = counted(), dirty = false;
  const file = (d, end) => path.join(folder, `${d}${end}`);
  function load(now) {
    const d = dayKey(now); if (d === day) return;
    save(); day = d; list = []; totals = counted(); dirty = false;
    try { ({ list, totals } = parse(fs.readFileSync(file(d, '.json'), 'utf8'))); } catch { /* a new day */ }
    try { // tidy up old days
      for (const f of fs.readdirSync(folder)) { const m = /^(\d{4}-\d\d-\d\d)(\.json|-log\.txt|-summary\.txt)$/.exec(f); if (m && now - new Date(m[1]) > (KEEP + 1) * 864e5) fs.unlinkSync(path.join(folder, f)); }
    } catch { /* no folder yet */ }
  }
  function add(it, secs, now = new Date()) { // it was in front for this long
    load(now); if (!it) return;
    const last = list[list.length - 1], at = +now;
    if (last && last.app === it.app && last.what === it.what && last.detail === it.detail && at - last.end < 90000) { last.end = at; last.secs += secs; } else list.push({ ...it, start: at - secs * 1000, end: at, secs });
    dirty = true;
  }
  function use(more, now = new Date()) { // clicks, or seconds of something
    load(now); if (!totals.since) totals.since = +now;
    for (const k of TOTALS) if (more[k] > 0) totals[k] += more[k];
    dirty = true;
  }
  function save() {
    if (!dirty || !day) return;
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(file(day, '.json'), JSON.stringify({ list, totals })); fs.writeFileSync(file(day, '-log.txt'), report(list, day, totals)); dirty = false;
  }
  function earlier(now = new Date()) { // the days before today, newest first: { day, files, secs }
    const days = new Map(), today = dayKey(now);
    let names = []; try { names = fs.readdirSync(folder); } catch { /* no folder yet */ }
    for (const f of names) { const m = /^(\d{4}-\d\d-\d\d)-?(log\.txt|summary\.txt|rating\.json|\.json)$/.exec(f); if (m && m[1] !== today) days.set(m[1], [...(days.get(m[1]) || []), path.join(folder, f)]); }
    return [...days].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([d, files]) => {
      let secs = 0; try { secs = parse(fs.readFileSync(file(d, '.json'), 'utf8')).list.reduce((s, e) => s + (e.secs || 0), 0); } catch { /* only a text file */ }
      return { day: d, files, secs };
    });
  }
  return { add, use, save, load, file, earlier, clear() { list = []; totals = counted(); dirty = false; }, seconds: () => list.reduce((s, e) => s + e.secs, 0), today: () => day, list: () => list, totals: () => totals };
}

const long = (s) => { const m = Math.round(s / 60); return m < 1 ? 'under 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
const at = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
function sums(list, key) { const m = new Map(); for (const e of list) { const k = key(e); if (k) m.set(k, (m.get(k) || 0) + e.secs); } return [...m].sort((a, b) => b[1] - a[1]); }

function report(list, day, totals) {
  if (!list.length) return `My day, ${day}\n\nNothing was recorded.\n`;
  const out = [`My day, ${day}`, '', `First activity ${at(list[0].start)}, last activity ${at(list[list.length - 1].end)}`, `Active at the computer: ${long(list.reduce((s, e) => s + e.secs, 0))}`];
  if (totals?.since) {
    const late = totals.since - list[0].start > 300000 ? ` (counted since ${at(totals.since)})` : '';
    out.push('', `SCREEN, MOUSE AND KEYBOARD${late}`, `  Total screen time     ${long(totals.screen)} (PC on and unlocked)`, `  Mouse clicks          ${totals.clicks.toLocaleString('en-US')}`, `  Cursor moving time    ${long(totals.move)}`, `  Typing time           ${long(totals.keys)}`);
  }
  const part = (title, rows, most = 25) => { if (rows.length) out.push('', title, ...rows.slice(0, most).map(([k, s]) => `  ${long(s).padEnd(12)} ${k}`), ...(rows.length > most ? [`  and ${rows.length - most} more`] : [])); };
  part('TIME IN EACH APP', sums(list, (e) => e.app));
  part('PEOPLE AND GROUPS YOU CHATTED WITH', sums(list, (e) => e.app === 'Teams chat' && e.what));
  part('VS CODE PROJECTS', sums(list, (e) => e.app === 'VS Code' && e.what));
  part('VS CODE FILES', sums(list, (e) => e.app === 'VS Code' && e.detail && `${e.detail} (${e.what})`));
  part('BROWSER PAGES', sums(list, (e) => /^(Chrome|Edge)$/.test(e.app) && e.what), 40);
  const blocks = []; // the day in order: short looks at something else do not break a block
  for (const e of list) {
    const b = blocks[blocks.length - 1], name = e.app === 'VS Code' || e.app === 'Teams chat' ? `${e.app}: ${e.what}` : e.app;
    if (b && b.name === name && e.start - b.end < 120000) { b.end = e.end; b.secs += e.secs; } else if (e.secs >= 20) blocks.push({ name, start: e.start, end: e.end, secs: e.secs });
  }
  out.push('', 'THE DAY IN ORDER', ...blocks.map((b) => `  ${at(b.start)}-${at(b.end)}  ${b.name} (${long(b.secs)})`));
  return out.join('\n') + '\n';
}

module.exports = { classify, open, report, long, AWAY };
