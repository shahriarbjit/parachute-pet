// The government holidays of Bangladesh. No windows here, so it can be tested on its own.
// From the notice of the Ministry of Public Administration for 2027, dated 5 November 2026 (mopa.gov.bd, no. 05.00.0000.175.08.0008.25-105):
// both the general holidays and those by executive order. Left out: 13 April, which is only for three hill districts.
// ===== A new notice comes every November: add its days here, in order. [first day, last day, name, true when the moon decides] =====
const DAYS = [
  ['2027-01-24', '2027-01-24', 'Shab-e-Barat', true],
  ['2027-02-21', '2027-02-21', "Language Martyrs' Day"],
  ['2027-03-05', '2027-03-05', 'Jumatul Bida'],
  ['2027-03-07', '2027-03-07', 'Shab-e-Qadr', true],
  ['2027-03-08', '2027-03-12', 'Eid-ul-Fitr', true], // Eid itself is on the 10th
  ['2027-03-26', '2027-03-26', 'Independence Day'],
  ['2027-04-14', '2027-04-14', 'Bangla New Year'],
  ['2027-05-01', '2027-05-01', 'May Day'],
  ['2027-05-15', '2027-05-20', 'Eid-ul-Azha', true], // Eid itself is on the 17th
  ['2027-05-20', '2027-05-20', 'Buddha Purnima', true],
  ['2027-06-16', '2027-06-16', 'Ashura', true],
  ['2027-08-05', '2027-08-05', 'July Mass Uprising Day'],
  ['2027-08-15', '2027-08-15', 'Eid-e-Miladunnabi', true],
  ['2027-08-25', '2027-08-25', 'Janmashtami'],
  ['2027-10-09', '2027-10-10', 'Durga Puja'],
  ['2027-11-07', '2027-11-07', 'Revolution & Solidarity Day'],
  ['2027-12-16', '2027-12-16', 'Victory Day'],
  ['2027-12-25', '2027-12-25', 'Christmas Day'],
];
const { dayKey } = require('./settings');
const number = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; }; // days, so summer time never matters

function next(now = new Date()) { // the holiday of today, or else the first one to come; null when the list has run out
  const today = dayKey(now), it = DAYS.find(([, to]) => to >= today); if (!it) return null;
  const [from, to, name, moon = false] = it; return { from, to, name, moon, away: Math.max(0, number(from) - number(today)) };
}
module.exports = { DAYS, next };
