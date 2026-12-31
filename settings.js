// Your choices, and the name of a day. No windows here, so it can be tested on its own.
const DEFAULTS = { sound: true, teams: true, teamsName: true, teamsAll: false, activity: true, reacts: true, letters: true, follow: true, saver: true, hideNames: false, meow: true, hourly: true, chat: 5, holiday: true, warn: true, rest: 60, tube: 45, screen: 8, late: 22, told: {}, work: true, lunch: 13, leave: 17, weekend: 67, said: {}, size: 0.7 };
// when to warn: minutes without a break, minutes of YouTube, hours of screen time, and the hour of the evening; 0 is never. chat: a short remark about every so many minutes
const CHOICES = { chat: [2, 5, 10, 20, 0], rest: [30, 45, 60, 90, 120, 0], tube: [30, 45, 60, 90, 120, 0], screen: [4, 6, 8, 10, 12, 0], late: [20, 21, 22, 23, 0],
  lunch: [12, 12.5, 13, 13.5, 14, 0], leave: [15, 16, 16.5, 17, 17.5, 18, 18.5, 19, 20, 0], weekend: [67, 56, 5] }; // your work day: the hours, and the days off (1 is Monday, 7 is Sunday)

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// keep only sensible values, whatever the file contains
function clean(o = {}) {
  const s = { ...DEFAULTS };
  if (o.size >= 0.4 && o.size <= 1.2) s.size = o.size;
  for (const k of Object.keys(DEFAULTS)) if (typeof DEFAULTS[k] === 'boolean' && typeof o[k] === 'boolean') s[k] = o[k];
  for (const k of Object.keys(CHOICES)) if (CHOICES[k].includes(o[k])) s[k] = o[k];
  const days = (from, kinds) => Object.fromEntries(kinds.filter((k) => /^\d{4}-\d\d-\d\d$/.test(from?.[k])).map((k) => [k, from[k]])); // the last day you were told
  s.told = days(o.told, ['tube', 'screen', 'late']); s.said = days(o.said, ['lunch', 'back', 'eve', 'leave']);
  return s;
}
module.exports = { clean, dayKey, CHOICES };
