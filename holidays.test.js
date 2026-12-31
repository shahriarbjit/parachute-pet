const test = require('node:test'), assert = require('node:assert');
const { DAYS, next } = require('./holidays');
const at = (y, m, d, h = 12) => next(new Date(y, m - 1, d, h));

test('the list is in order, with real days', () => {
  for (const [i, [from, to, name]] of DAYS.entries()) {
    for (const key of [from, to]) assert.strictEqual(new Date(`${key}T00:00:00Z`).toISOString().slice(0, 10), key);
    assert.ok(name && to >= from && (!i || from >= DAYS[i - 1][0]), name);
  }
});
test('the weekdays are those of the notice', () => {
  const day = (name) => new Date(`${DAYS.find((d) => d[2] === name)[0]}T00:00:00Z`).getUTCDay();
  assert.deepStrictEqual(['Shab-e-Barat', "Language Martyrs' Day", 'Jumatul Bida', 'Independence Day', 'Bangla New Year', 'May Day', 'Ashura', 'Eid-e-Miladunnabi', 'Janmashtami', 'Victory Day', 'Christmas Day'].map(day), [0, 0, 5, 5, 3, 6, 3, 0, 3, 4, 6]);
});
test('the next holiday', () => {
  assert.deepStrictEqual(at(2026, 12, 31), { from: '2027-01-24', to: '2027-01-24', name: 'Shab-e-Barat', moon: true, away: 24 });
  assert.deepStrictEqual([at(2027, 1, 23, 23).away, at(2027, 1, 24, 0).away, at(2027, 1, 24, 23).name, at(2027, 1, 25).name], [1, 0, 'Shab-e-Barat', "Language Martyrs' Day"]);
  assert.deepStrictEqual([at(2027, 3, 10).name, at(2027, 3, 10).away, at(2027, 3, 13).name, at(2027, 5, 20).name], ['Eid-ul-Fitr', 0, 'Independence Day', 'Eid-ul-Azha']);
  assert.strictEqual(at(2027, 12, 26), null);
});
