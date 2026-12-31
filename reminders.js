// What the pet tells you about your day, and when it warns you. No windows here, so it can be tested on its own.
const { dayKey } = require('./settings');

const BREAK = 300;          // seconds away that count as a break
const SNOOZE = 15 * 60000;  // when you did not answer, it comes once more
const GAP = 10 * 60000;     // never two warnings close together
const NIGHT = 5;            // until 5 in the morning it still belongs to the evening before

const isYouTube = (it) => !!it && /^(Chrome|Edge)$/.test(it.app) && /(^|- )YouTube$/i.test(it.what);

// today's numbers, in seconds. YouTube is part of the browser's time.
function numbers(list, totals) {
  const sum = (want) => list.reduce((s, e) => s + (want(e) ? e.secs : 0), 0);
  return { screen: totals.screen, clicks: totals.clicks, code: sum((e) => e.app === 'VS Code'), chrome: sum((e) => e.app === 'Chrome'), youtube: sum(isYouTube) };
}

// remembers how long you have been at it, and what you were already told
function open(told = {}, now = new Date()) {
  let stretch = 0, asked = 0, lockedFor = 0, closed = +now - GAP + 60000, hour = '';
  const again = {}, left = {}, hourOf = (d) => `${dayKey(d)} ${d.getHours()}`; hour = hourOf(now);
  const dayOf = (kind, d) => dayKey(kind === 'late' ? new Date(+d - NIGHT * 3600000) : d);
  return {
    stretch: () => stretch,
    tick(secs, idle, locked, film = false) { // every second; a big step means the PC was asleep
      lockedFor = locked ? lockedFor + secs : 0;
      const away = film && !locked ? 0 : Math.max(idle, lockedFor);
      if (secs >= BREAK || away >= BREAK) stretch = asked = 0; else if (secs > 0 && secs < 5) stretch += secs;
    },
    due({ youtube = 0, screen = 0 }, limit, now = new Date()) { // the warning that should come now, if any
      if (+now - closed < GAP) return null;
      const h = now.getHours(), fresh = (kind) => told[kind] !== dayOf(kind, now);
      const wants = {
        late: limit.late > 0 && (h >= limit.late || h < NIGHT) && fresh('late'),
        rest: limit.rest > 0 && stretch - asked >= limit.rest * 60,
        screen: limit.screen > 0 && screen >= limit.screen * 3600 && fresh('screen'),
        tube: limit.tube > 0 && youtube >= limit.tube * 60 && fresh('tube'),
      };
      return Object.keys(wants).find((k) => wants[k] && +now >= (again[k] || 0)) || null;
    },
    answer(kind, ok, now = new Date()) { // gives back what to remember, so a restart does not ask again
      closed = ok === null ? +now - GAP + 60000 : +now;
      if (ok === null) return told; // it could not be shown: try again in a minute
      left[kind] = ok ? 0 : (left[kind] || 0) + 1;
      if (left[kind] === 1) { again[kind] = +now + SNOOZE; return told; }
      left[kind] = 0; if (kind === 'rest') asked = stretch; else told = { ...told, [kind]: dayOf(kind, now) };
      return told;
    },
    quiet(now = new Date()) { closed = +now; }, // something else was said: no warning right after it
    hour(now = new Date()) { // true once, early in a new hour
      if (hourOf(now) === hour) return false;
      hour = hourOf(now); return now.getMinutes() < 15;
    },
  };
}

module.exports = { isYouTube, numbers, open };
