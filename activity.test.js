const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { classify, open, report } = require('./activity');
const is = (a, b, x) => assert.deepStrictEqual(classify(a, b), x);
test('window titles', () => {
  is('Code', '● app.js - my-shop [WSL: Ubuntu-24.04] - Visual Studio Code', { app: 'VS Code', what: 'my-shop', detail: 'app.js' });
  is('Code', 'Visual Studio Code', { app: 'VS Code', what: 'no project', detail: '' });
  is('ms-teams', 'Chat | Test Person | Microsoft Teams', { app: 'Teams chat', what: 'Test Person', detail: '' });
  is('ms-teams', '(2) Chat | Test Person | Company | a@b.c | Microsoft Teams', { app: 'Teams chat', what: 'Test Person', detail: '' });
  is('ms-teams', 'Secret planning | Microsoft Teams', { app: 'Teams', what: 'not a chat', detail: '' });
  is('chrome', '(3) How to sort - Stack Overflow - Google Chrome', { app: 'Chrome', what: 'How to sort - Stack Overflow', detail: '' });
  is('chrome', 'Mail - A Person - Outlook - Google Chrome', { app: 'Chrome', what: 'Outlook mail', detail: '' });
  is('chrome', 'City Bank - accounts - Google Chrome', { app: 'Chrome', what: 'private page', detail: '' });
  is('chrome', 'Anything - Google Chrome (Incognito)', { app: 'Chrome', what: 'private window', detail: '' });
  is('msedge', 'Some page - Personal - Microsoft\u200b Edge', { app: 'Edge', what: 'Some page', detail: '' });
  is('dbeaver', 'DBeaver 26 - secret_db', { app: 'DBeaver', what: '', detail: '' });
  assert.strictEqual(classify('LockApp', 'x'), null); assert.strictEqual(classify('electron', 'Parachute Pet'), null);
});
test('a day is added up, saved, continued and tidied', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'day-')), t0 = new Date(2026, 11, 28, 10, 0, 0), code = classify('Code', 'a.js - shop - Visual Studio Code'), chat = classify('ms-teams', 'Chat | Test Person | Microsoft Teams');
  fs.writeFileSync(path.join(dir, '2026-12-01-log.txt'), 'old'); fs.writeFileSync(path.join(dir, '2026-12-01-mine.txt'), 'keep'); fs.writeFileSync(path.join(dir, '2026-12-20.json'), '[]');
  let d = open(dir); const run = (it, from, n) => { for (let i = 1; i <= n; i++) d.add(it, 1, new Date(+t0 + (from + i) * 1000)); };
  run(code, 0, 600); run(chat, 600, 120); d.save(); d = open(dir); run(code, 720, 300); d.save();
  const list = JSON.parse(fs.readFileSync(path.join(dir, '2026-12-28.json'))).list; assert.strictEqual(list.length, 3); assert.strictEqual(d.seconds(), 1020);
  const txt = fs.readFileSync(path.join(dir, '2026-12-28-log.txt'), 'utf8'); for (const s of ['17 min', '15 min       VS Code', '2 min        Test Person', 'a.js (shop)', '10:00-10:10  VS Code: shop']) assert.ok(txt.includes(s), s + '\n' + txt);
  assert.deepStrictEqual(fs.readdirSync(dir).filter((f) => f < '2026-12-28').sort(), ['2026-12-01-mine.txt', '2026-12-20.json']);
  d.add(code, 1, new Date(2026, 11, 29, 9)); assert.strictEqual(d.seconds(), 1); fs.rmSync(dir, { recursive: true });
});
test('a new day starts at midnight, and earlier days can be listed', () => {
  const f = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-')), d = open(f), it = { app: 'VS Code', what: 'shop', detail: 'a.js' };
  try {
    d.add(it, 60, new Date(2026, 0, 5, 23, 59, 30)); d.add(it, 60, new Date(2026, 0, 6, 0, 0, 30)); d.add(it, 60, new Date(2026, 0, 6, 3, 0, 0)); d.save();
    fs.writeFileSync(path.join(f, '2026-01-04-summary.txt'), 'x'); fs.writeFileSync(path.join(f, 'other.txt'), 'x');
    const old = d.earlier(new Date(2026, 0, 6, 9)); assert.deepStrictEqual(old.map((o) => [o.day, o.secs, o.files.length]), [['2026-01-05', 60, 2], ['2026-01-04', 0, 1]]);
    assert.strictEqual(d.seconds(), 120);
  } finally { fs.rmSync(f, { recursive: true }); }
});
test('screen time, clicks, cursor and typing are added up and kept', () => {
  const f = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-')), t = new Date(2026, 0, 5, 10, 30), it = { app: 'VS Code', what: 'shop', detail: '', start: +t - 1800000, end: +t, secs: 60 };
  try {
    fs.writeFileSync(path.join(f, '2026-01-05.json'), JSON.stringify([it])); // a day from before the totals
    let d = open(f); d.use({ screen: 3600 }, t); d.use({ clicks: 1234, move: 600.5, keys: NaN }, t); d.save(); d = open(f); d.use({ keys: 1500, screen: 60 }, t); d.save();
    const txt = fs.readFileSync(path.join(f, '2026-01-05-log.txt'), 'utf8');
    for (const s of [/counted since 10:30/, /Total screen time +1 h 01 min/, /Mouse clicks +1,234/, /Cursor moving time +10 min/, /Typing time +25 min/, /1 min +VS Code/]) assert.match(txt, s);
    d.use({ clicks: 1 }, new Date(2026, 0, 6, 0, 1)); assert.strictEqual(d.totals().clicks, 1);
    assert.strictEqual(d.earlier(new Date(2026, 0, 6, 9))[0].secs, 60);
  } finally { fs.rmSync(f, { recursive: true }); }
});
test('an empty day', () => {
  assert.ok(report([], '2026-12-28').includes('Nothing'));
});
