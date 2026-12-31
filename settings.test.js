const test = require('node:test'), assert = require('node:assert'), { clean } = require('./settings');
test('old and bad settings are ignored, good ones are kept', () => {
  const s = clean({ on: true, time: '16:45', days: [1], doneOn: '2026-12-28', size: 0.57, sound: false, teams: 'x' });
  assert.deepStrictEqual([s.size, s.sound, s.teams, 'time' in s, 'on' in s], [0.57, false, true, false, false]); assert.strictEqual(clean({ size: 9 }).size, 0.7);
});
test('how often it talks while it walks', () => {
  assert.deepStrictEqual([clean({}).chat, clean({ chat: 0 }).chat, clean({ chat: 20 }).chat, clean({ chat: 3 }).chat, clean({ chat: '2' }).chat], [5, 0, 20, 5, 5]);
});
test('when to warn', () => {
  const s = clean({ rest: 90, tube: 0, screen: 7, late: '22', told: { late: '2026-12-30', screen: 'x', other: '2026-12-30' }, warn: false });
  assert.deepStrictEqual([s.rest, s.tube, s.screen, s.late, s.told, s.warn, s.hourly], [90, 0, 8, 22, { late: '2026-12-30' }, false, true]); assert.deepStrictEqual(clean({ told: null }).told, {});
});
