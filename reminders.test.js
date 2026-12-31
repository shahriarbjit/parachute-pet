const test = require('node:test'), assert = require('node:assert'), { isYouTube, numbers, open } = require('./reminders');
const LIMIT = { rest: 60, tube: 45, screen: 8, late: 22 }, at = (h, m = 0, d = 30) => new Date(2026, 11, d, h, m);
const work = (t, secs, idle = 0, locked = false, film = false) => { for (let i = 0; i < secs; i++) t.tick(1, idle, locked, film); };
test('YouTube is found in Chrome and Edge, and nowhere else', () => {
  for (const what of ['YouTube', 'A song - YouTube']) for (const app of ['Chrome', 'Edge']) assert.ok(isYouTube({ app, what }));
  for (const it of [null, { app: 'VS Code', what: 'YouTube' }, { app: 'Chrome', what: 'YouTube Studio' }, { app: 'Chrome', what: 'Songs - YouTube Music' }, { app: 'Chrome', what: 'MyYouTube' }, { app: 'Chrome', what: 'private page' }]) assert.ok(!isYouTube(it));
});
test("today's numbers", () => {
  const e = (app, what, secs) => ({ app, what, detail: '', secs }), list = [e('VS Code', 'shop', 600), e('Chrome', 'A - YouTube', 300), e('Chrome', 'Docs', 60), e('Edge', 'B - YouTube', 30), e('Teams chat', 'X', 50), e('Teams', 'not a chat', 50), e('Notepad', '', 90), e('VS Code', 'shop', 60)];
  assert.deepStrictEqual(numbers(list, { since: 5, screen: 7200, clicks: 12, move: 1, keys: 70 }), { screen: 7200, clicks: 12, code: 660, chrome: 360, youtube: 330 });
  assert.deepStrictEqual(numbers([], { since: 0, screen: 0, clicks: 0, move: 0, keys: 0 }), { screen: 0, clicks: 0, code: 0, chrome: 0, youtube: 0 });
});
test('a break is 5 minutes away, locked or asleep; a video is not a break', () => {
  const t = open({}, at(9)); work(t, 3000); assert.strictEqual(t.stretch(), 3000);
  work(t, 100, 120); assert.strictEqual(t.stretch(), 3100); work(t, 299, 0, true); assert.strictEqual(t.stretch(), 3399);
  work(t, 5); work(t, 300, 0, true); assert.strictEqual(t.stretch(), 0); work(t, 50); assert.strictEqual(t.stretch(), 50);
  work(t, 1, 300); assert.strictEqual(t.stretch(), 0); work(t, 20, 900, false, true); assert.strictEqual(t.stretch(), 20); work(t, 1, 900, true, true); assert.strictEqual(t.stretch(), 0);
  work(t, 60); t.tick(120, 0, false); assert.strictEqual(t.stretch(), 60); t.tick(4000, 0, false); assert.strictEqual(t.stretch(), 0);
});
test('the break warning comes after an hour, later once more, and again after another hour', () => {
  const t = open({}, at(9)); work(t, 3599); assert.strictEqual(t.due({}, LIMIT, at(10)), null); work(t, 1); assert.strictEqual(t.due({}, LIMIT, at(10)), 'rest');
  t.answer('rest', false, at(10)); assert.strictEqual(t.due({}, LIMIT, at(10, 14)), null); assert.strictEqual(t.due({}, LIMIT, at(10, 15)), 'rest');
  t.answer('rest', true, at(10, 15)); work(t, 3599); assert.strictEqual(t.due({}, LIMIT, at(11, 15)), null); work(t, 1); assert.strictEqual(t.due({}, LIMIT, at(11, 16)), 'rest');
  assert.strictEqual(t.stretch(), 7200); work(t, 1, 300); assert.strictEqual(t.due({}, LIMIT, at(11, 30)), null);
});
test('the others come once a day, also after a restart, and never close together', () => {
  let t = open({}, at(15)); const n = { youtube: 2700, screen: 28800 };
  assert.strictEqual(t.due(n, LIMIT, at(15)), null); assert.strictEqual(t.due(n, LIMIT, at(15, 1)), 'screen');
  let told = t.answer('screen', true, at(15, 1)); assert.strictEqual(t.due(n, LIMIT, at(15, 10)), null); assert.strictEqual(t.due(n, LIMIT, at(15, 11)), 'tube');
  told = t.answer('tube', true, at(15, 11)); t = open(told, at(16)); assert.strictEqual(t.due(n, LIMIT, at(18)), null); assert.strictEqual(t.due(n, LIMIT, at(12, 0, 31)), 'screen');
  assert.strictEqual(open({}, at(9)).due({ youtube: 2699, screen: 28799 }, LIMIT, at(12)), null);
  assert.strictEqual(open({}, at(9)).due(n, { rest: 0, tube: 0, screen: 0, late: 0 }, at(23)), null);
});
test('late in the evening: once a night, not again after midnight', () => {
  let t = open({}, at(20)); assert.strictEqual(t.due({}, LIMIT, at(21, 59)), null); assert.strictEqual(t.due({}, LIMIT, at(22)), 'late');
  t = open(t.answer('late', true, at(22)), at(22)); assert.strictEqual(t.due({}, LIMIT, at(1, 0, 31)), null); assert.strictEqual(t.due({}, LIMIT, at(5, 0, 31)), null); assert.strictEqual(t.due({}, LIMIT, at(22, 0, 31)), 'late');
  assert.strictEqual(open({}, at(1)).due({}, LIMIT, at(2)), 'late');
});
test('the time is told once an hour, and not when the hour is already old', () => {
  const t = open({}, at(9, 50)); assert.deepStrictEqual([at(9, 59), at(10), at(10, 1), at(11, 20), at(11, 21), at(12, 14), at(0, 0, 31)].map((d) => t.hour(d)), [false, true, false, false, false, true, true]);
});
test('left alone it comes once more, and then not again', () => {
  const t = open({}, at(21)); assert.strictEqual(t.due({}, LIMIT, at(22)), 'late'); t.answer('late', null, at(22)); assert.strictEqual(t.due({}, LIMIT, at(22)), null); assert.strictEqual(t.due({}, LIMIT, at(22, 1)), 'late');
  assert.deepStrictEqual(t.answer('late', false, at(22, 10)), {}); assert.strictEqual(t.due({}, LIMIT, at(22, 24)), null); assert.strictEqual(t.due({}, LIMIT, at(22, 25)), 'late');
  assert.deepStrictEqual(t.answer('late', false, at(22, 25)), { late: '2026-12-30' }); assert.strictEqual(t.due({}, LIMIT, at(23, 59)), null);
});
