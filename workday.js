// Your working day: lunch, back to work, time to leave, and what comes off next. No windows here, so it can be tested on its own.
const { dayKey } = require('./settings'), { DAYS } = require('./holidays');
const KINDS = { lunch: 0.75, back: 0.5, eve: 1, leave: 1 }; // and how many hours late each may still come, when you were away
const SNOOZE = 15 * 60000; // when you did not answer, lunch and leaving come once more

const holidaysOn = (key) => DAYS.filter(([from, to]) => from <= key && key <= to);
const isWeekend = (d, weekend) => String(weekend).includes(String(d.getDay() || 7)); // 67: Saturday and Sunday, 56: Friday and Saturday, 5: Friday
const isOff = (d, weekend) => isWeekend(d, weekend) || holidaysOn(dayKey(d)).length > 0;
const later = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

function ahead(now, weekend) { // the days off that start tomorrow; null when tomorrow is a working day, or today is off already
  if (isOff(now, weekend)) return null;
  let n = 1; const names = {}; let moon = false, only = true; // only: nothing but the weekend
  for (; n < 30 && isOff(later(now, n), weekend); n++) {
    const d = later(now, n); if (!isWeekend(d, weekend)) only = false;
    for (const [, , name, m] of holidaysOn(dayKey(d))) { names[name] = (names[name] || 0) + 1; moon ||= !!m; }
  }
  if (n === 1) return null;
  const name = Object.keys(names).sort((a, b) => names[b] - names[a])[0] || ''; // the longest one gives it its name
  return { days: n - 1, name, moon, weekend: only, back: dayKey(later(now, n)) };
}

function due(now, { work, lunch, leave, weekend }, said = {}) { // 'lunch', 'back', 'eve' or 'leave' when it is time for it, once a day
  if (!work || isOff(now, weekend)) return null;
  const h = now.getHours() + now.getMinutes() / 60, today = dayKey(now), at = (kind, from) => h >= from && h < from + KINDS[kind] && said[kind] !== today;
  if (lunch && at('lunch', lunch)) return 'lunch';
  if (lunch && at('back', lunch + 1)) return 'back';
  if (leave && at('eve', leave - 1) && ahead(now, weekend)) return 'eve'; // an hour before you leave
  return leave && at('leave', leave) ? 'leave' : null;
}

function status(now, { work, lunch, leave, weekend }) { // where you are in your day, when you ask
  if (!work) return null;
  if (isOff(now, weekend)) return { at: 'off' };
  const m = now.getHours() * 60 + now.getMinutes(), h = m / 60, left = (to) => (to * 60 - m) * 60; // seconds, in whole minutes
  if (lunch && h < lunch && h >= lunch - 6) return { at: 'before', hour: lunch, left: left(lunch) };
  if (lunch && h >= lunch && h < lunch + 1) return { at: 'lunch', hour: lunch + 1, left: left(lunch + 1) };
  if (leave && h >= 6 && h < leave) return { at: 'after', hour: leave, left: left(leave) };
  return leave && h >= leave ? { at: 'over', hour: leave } : null;
}
function open(said = {}) { // remembers what you were already told today
  let from = 0; const left = {};
  return {
    due: (settings, now = new Date()) => (+now >= from ? due(now, settings, said) : null),
    answer(kind, ok, now = new Date()) { // true: you clicked it, false: you left it, null: it could not be shown. Gives back what to remember
      const today = dayKey(now), again = ok === false && (kind === 'lunch' || kind === 'leave') && left[kind] !== today;
      if (ok === null || again) { from = +now + (again ? SNOOZE : 60000); if (again) left[kind] = today; return said; }
      return said = { ...said, [kind]: today };
    },
  };
}
module.exports = { KINDS: Object.keys(KINDS), open, ahead, due, status, isOff };
