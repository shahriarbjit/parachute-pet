const test = require('node:test'), assert = require('node:assert');
const { open, ahead, due, status, isOff } = require('./workday');
const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min), S = { work: true, lunch: 13, leave: 17, weekend: 67 };

test('days off', () => {
  assert.deepStrictEqual([at(2027, 1, 1), at(2027, 1, 2), at(2027, 1, 3), at(2027, 1, 4)].map((d) => isOff(d, 67)), [false, true, true, false]);
  assert.deepStrictEqual([at(2027, 1, 1), at(2027, 1, 2), at(2027, 1, 3)].map((d) => isOff(d, 56)), [true, true, false]);
  assert.ok(isOff(at(2027, 12, 16), 67));
});
test('what comes off next', () => {
  assert.strictEqual(ahead(at(2026, 12, 31), 67), null);
  assert.deepStrictEqual(ahead(at(2027, 1, 1), 67), { days: 2, name: '', moon: false, weekend: true, back: '2027-01-04' });
  assert.deepStrictEqual(ahead(at(2027, 1, 22), 67), { days: 2, name: 'Shab-e-Barat', moon: true, weekend: true, back: '2027-01-25' });
  assert.deepStrictEqual(ahead(at(2027, 3, 4), 67), { days: 10, name: 'Eid-ul-Fitr', moon: true, weekend: false, back: '2027-03-15' });
  assert.deepStrictEqual(ahead(at(2027, 12, 15), 67), { days: 1, name: 'Victory Day', moon: false, weekend: false, back: '2027-12-17' });
  assert.strictEqual(ahead(at(2027, 1, 2), 67), null);
});
test('each reminder at its time, once', () => {
  const day = (h, m, said) => due(at(2026, 12, 31, h, m), S, said);
  assert.deepStrictEqual([day(12, 59), day(13, 0), day(13, 44), day(13, 45), day(14, 0), day(14, 40), day(16, 30), day(17, 0), day(17, 59), day(18, 0)], [null, 'lunch', 'lunch', null, 'back', null, null, 'leave', 'leave', null]);
  assert.strictEqual(day(13, 5, { lunch: '2026-12-31' }), null); assert.strictEqual(day(13, 5, { lunch: '2026-12-30' }), 'lunch');
  assert.deepStrictEqual([due(at(2027, 1, 1, 16), S), due(at(2027, 1, 1, 17), S, {}), due(at(2027, 1, 2, 13), S), due(at(2027, 12, 16, 13), S), due(at(2027, 1, 1, 13), { ...S, weekend: 56 })], ['eve', 'leave', null, null, null]);
  assert.deepStrictEqual([due(at(2026, 12, 31, 13), { ...S, lunch: 0 }), due(at(2026, 12, 31, 17), { ...S, leave: 0 }), due(at(2026, 12, 31, 13), { ...S, work: false })], [null, null, null]);
});
test('where you are in your day', () => {
  const s = (h, m) => status(at(2026, 12, 31, h, m), S);
  assert.deepStrictEqual([s(11, 50), s(13, 20), s(15, 40), s(18, 0), s(3, 0)], [{ at: 'before', hour: 13, left: 4200 }, { at: 'lunch', hour: 14, left: 2400 }, { at: 'after', hour: 17, left: 4800 }, { at: 'over', hour: 17 }, null]);
  assert.deepStrictEqual(status(at(2027, 1, 2), S), { at: 'off' });
});
test('left alone, lunch and leaving come once more', () => {
  const p = open({}), t = (h, m) => at(2026, 12, 31, h, m);
  assert.strictEqual(p.due(S, t(13, 0)), 'lunch'); assert.deepStrictEqual(p.answer('lunch', false, t(13, 0)), {});
  assert.deepStrictEqual([p.due(S, t(13, 14)), p.due(S, t(13, 15))], [null, 'lunch']); assert.deepStrictEqual(p.answer('lunch', false, t(13, 15)), { lunch: '2026-12-31' });
  assert.strictEqual(p.due(S, t(13, 31)), null); assert.strictEqual(p.due(S, t(14, 0)), 'back');
  p.answer('back', null, t(14, 0)); assert.deepStrictEqual([p.due(S, t(14, 0)), p.due(S, t(14, 1))], [null, 'back']); // it could not be shown
  assert.deepStrictEqual(p.answer('back', false, t(14, 1)), { lunch: '2026-12-31', back: '2026-12-31' });
  assert.deepStrictEqual(p.answer('leave', true, t(17, 0)).leave, '2026-12-31'); assert.strictEqual(p.due(S, t(17, 20)), null);
});
