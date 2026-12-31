// Parachute Pet: a 3D desktop buddy and its cat.
// This file only owns the window: one see-through, click-through layer over a monitor.
// Everything the characters do is in app.js.

const { app, BrowserWindow, screen, ipcMain, Menu, powerMonitor, shell, dialog, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const cp = require('child_process');
const prefs = require('./settings');
const activity = require('./activity');
const summary = require('./summary');
const reminders = require('./reminders'), holidays = require('./holidays'), workday = require('./workday');

if (!app.requestSingleInstanceLock()) app.quit();
// Smaller: the sound and network parts run inside this program instead of as two more, and the pages keep less spare memory
app.commandLine.appendSwitch('js-flags', '--max-semi-space-size=1');
app.commandLine.appendSwitch('disable-features', 'AudioServiceOutOfProcess');
app.commandLine.appendSwitch('enable-features', 'NetworkServiceInProcess2');
const onWindows = process.platform === 'win32'; // watching your work and Teams need Windows; on a Mac the pets only live and play
if (!onWindows) app.dock?.hide();

let win, area, dragging = false, last = '';

// The screen without the taskbar. One pixel is left free at the top so Windows
// never mistakes the layer for a full-screen app.
const areaOf = (display) => { const a = display.workArea; return { x: a.x, y: a.y + 1, width: a.width, height: a.height - 1 }; };

function cover(display) {
  area = areaOf(display);
  win.setBounds(area);
  win.setBounds(area); // again: the first call can use the old monitor's scaling
}

// Tell the page where the mouse is (y counts up from the floor)
function sendCursor() {
  if (locked || !win || win.isDestroyed()) return;
  const c = screen.getCursorScreenPoint();
  if (!dragging && !elsewhere && `${c.x},${c.y}` === last) return; // the mouse did not move
  if (!dragging) followMouse(c);
  if (dragging) { // carried to another monitor: bring the layer along
    const d = screen.getDisplayNearestPoint(c), a = areaOf(d);
    if (a.x !== area.x || a.y !== area.y) { cover(d); win.webContents.send('moved'); last = ''; }
  }
  const key = `${c.x},${c.y}`;
  if (key === last) return;
  last = key;
  win.webContents.send('cursor', c.x - area.x, area.y + area.height - c.y);
}

// The pets go to the screen where the mouse is, once it stays there for a moment
let elsewhere = null;
function followMouse(c) {
  const d = screen.getDisplayNearestPoint(c), a = areaOf(d);
  if (!settings.follow || signUp || waiting || (a.x === area.x && a.y === area.y)) { elsewhere = null; return; }
  if (!elsewhere || elsewhere.id !== d.id) { elsewhere = { id: d.id, since: Date.now() }; return; }
  if (Date.now() - elsewhere.since < 1500) return;
  elsewhere = null;
  win.webContents.send('do', 'arrive', c.x - a.x);
  setTimeout(() => { if (!win.isDestroyed()) { cover(d); last = ''; } }, 60); // first they disappear here
}

ipcMain.on('drag', (_e, on) => { dragging = on; if (saving) lookOften(); });
// On battery the pets rest, and the mouse is looked at less often
let saving = false, looking = null;
function lookOften() { clearInterval(looking); looking = setInterval(sendCursor, saving && !dragging ? 50 : 1000 / 60); }
function checkSaver() {
  const is = settings.saver && powerMonitor.isOnBatteryPower(); if (is === saving) return;
  saving = is; lookOften();
  if (win && !win.isDestroyed()) win.webContents.send('do', 'saver', saving);
}
// Clicks go straight through, except on a character
let overAt = 0, menuAt = 0;
ipcMain.on('hover', (e, over) => {
  if (!win || win.isDestroyed() || e.sender !== win.webContents) return;
  if (over) overAt = Date.now();
  win.setIgnoreMouseEvents(!over);
});

// The see-through layer the pets live on
function openWindow() {
  const w = win = new BrowserWindow({
    ...area,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    focusable: false, // clicking the pet won't steal focus from your other apps
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false, spellcheck: false },
  });
  w.setIgnoreMouseEvents(true);
  if (!onWindows) w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  w.once('ready-to-show', () => { if (!w.isDestroyed()) w.showInactive(); });
  w.webContents.on('did-finish-load', () => { w.webContents.send('do', 'watching', logging()); w.webContents.send('do', 'reacts', settings.reacts); w.webContents.send('do', 'saver', saving); });
  w.loadFile(path.join(__dirname, 'index.html'), { query: { size: String(settings.size) } });
  last = '';
}
// After unlocking, left clicks could stop reaching the old window. A new one always works.
let renewing = null;
function renewWindow() {
  clearTimeout(renewing);
  renewing = setTimeout(() => {
    if (!win || win.isDestroyed()) return;
    const old = win; dragging = false;
    openWindow(); wasAway = false;
    win.webContents.once('did-finish-load', () => {
      if (!old.isDestroyed()) old.destroy();
      if (signUp) win.webContents.send('do', 'mail'); // still holding up a sign
    });
  }, 1000);
}

// Locking the screen, sleep and monitors switching off can move the window, swallow
// the end of a drag or lose a message. Put everything right again afterwards.
const isOff = (w, want) => { const b = w.getBounds(); return ['x', 'y', 'width', 'height'].some((k) => Math.abs(b[k] - want[k]) > 2); };
function keepPlace() {
  if (!win || win.isDestroyed() || dragging) return;
  const a = areaOf(screen.getDisplayMatching(area));
  if (isOff(win, a)) { area = a; win.setBounds(a); win.setBounds(a); last = ''; }
}
function recover() {
  if (!win || win.isDestroyed()) return;
  dragging = false; last = '';
  win.webContents.send('reset'); // let go of anything held, and say again where the mouse is
  keepPlace();
  win.setAlwaysOnTop(true);
  if (signUp && sign && !sign.isDestroyed() && sign.isVisible()) { placeSign(); sign.setAlwaysOnTop(true); sign.moveTop(); }
}
// Nobody can see the pets while the PC is locked or asleep, so they use no power then. While you are away they only move slowly.
let locked = false, wasAway = false;
function sleepNow(on) {
  locked = on;
  if (win && !win.isDestroyed()) win.webContents.send('do', 'paused', on);
}
function checkAway() { // every second
  const idle = powerMonitor.getSystemIdleTime(), is = idle >= 300;
  if (locked && idle < 2 && powerMonitor.getSystemIdleState(60) !== 'locked') sleepNow(false); // in case Windows did not say it was unlocked
  if (is !== wasAway && win && !win.isDestroyed()) { wasAway = is; win.webContents.send('do', 'away', is); }
}
let recovering = [];
function recoverSoon() { // monitors can take a few seconds to come back
  recovering.forEach(clearTimeout);
  recovering = [100, 1200, 4000].map((ms) => setTimeout(ms === 100 ? recover : keepPlace, ms));
}

// ---------- Settings ----------
const settingsFile = process.env.PET_SETTINGS || path.join(app.isPackaged ? app.getPath('userData') : __dirname, 'reminder-settings.json');
let settings = prefs.clean(), firstTime = !fs.existsSync(settingsFile);
try { settings = prefs.clean(JSON.parse(fs.readFileSync(settingsFile, 'utf8'))); } catch { /* use the defaults */ }
if (firstTime) settings = prefs.clean({ ...settings, activity: false, teams: false, hourly: false, chat: 0, warn: false }); // nothing is watched before you say yes
function save(change) {
  settings = prefs.clean({ ...settings, ...change }); if (change.chat) chatAt = Date.now() + 20000 + Math.random() * 40000; // you hear it soon
  try { fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2)); } catch (e) { console.error('Could not save the settings:', e.message); }
}

// ---------- The sign they hold up, now the Teams mailbox ----------
const signSize = () => { const k = Math.max(settings.size, 0.55); return { width: Math.round(480 * k), height: Math.round(430 * k) }; }; // follows the pet, but stays readable
let sign = null, signX = null, signUp = false, signData = null, waiting = null;

ipcMain.on('sign-at', (_e, x) => { if (waiting && Number.isFinite(x)) { signX = x; showSign(); } });

function placeSign() {
  if (!sign || sign.isDestroyed()) return;
  const { width, height } = signSize(), x = Math.min(Math.max(signX - width / 2, 0), area.width - width);
  sign.setBounds({ x: Math.round(area.x + x), y: Math.round(area.y + area.height - 66 * settings.size - height), width, height });
}
async function showSign() {
  clearTimeout(waiting); waiting = null;
  signUp = true;
  if (!sign || sign.isDestroyed()) {
    sign = new BrowserWindow({
      ...signSize(), show: false, frame: false, transparent: true, backgroundColor: '#00000000',
      resizable: false, maximizable: false, minimizable: false, fullscreenable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false,
      webPreferences: { preload: path.join(__dirname, 'sign-preload.js'), autoplayPolicy: 'no-user-gesture-required', spellcheck: false },
    });
    const me = sign; me.on('closed', () => { if (sign === me) { sign = null; signUp = false; } });
    sign.webContents.on('will-navigate', (e) => e.preventDefault());
    const loaded = new Promise((go) => { const on = (_e, w) => { if (w === 'loaded') { ipcMain.off('sign', on); go(); } }; ipcMain.on('sign', on); });
    await sign.loadFile(path.join(__dirname, 'sign.html'));
    await Promise.race([loaded, new Promise((go) => setTimeout(go, 5000))]);
  }
  if (!sign || !signUp) return;
  placeSign();
  sign.webContents.send('show', signData);
  sign.showInactive(); // never interrupts your typing
}
function hideSign(mood) {
  signUp = false;
  if (sign && !sign.isDestroyed()) { const old = sign; old.hide(); setTimeout(() => { if (!signUp && !old.isDestroyed()) old.destroy(); }, 20000); } // a hidden window would keep its memory
  win.webContents.send('do', 'signed', mood);
  setTimeout(showMail, 2500);
}
ipcMain.on('sign', (_e, what) => {
  if (what !== 'done' && what !== 'later') return;
  const newest = mails[mails.length - 1];
  mails = []; hideSign(what === 'done' ? 'happy' : undefined);
  if (what === 'done') { openTeams(); if (newest) watcher?.stdin.write(`open ${newest.id}\n`); } // Teams comes up, then the watcher picks the chat
});

// ---------- Microsoft Teams mailbox ----------
let mails = [], watcher = null, teamsAccess = 'Starting';
const teamsSeen = { all: 0, mentions: 0 }; // since the pet started, shown in the menu
// One helper program does both jobs, so only one has to be in memory: teams-watch.ps1, which can run activity-watch.ps1 along with it
let watching = null; // which jobs it has now
const showLetters = () => settings.reacts && settings.letters; // only then are the letters read at all
function watchAll(fresh) {
  const jobs = onWindows ? `${settings.teams ? 'teams' : ''} ${settings.activity ? `day${showLetters() ? '+letters' : ''}` : ''}`.trim() : '';
  video = false; if (!settings.teams) mails = [];
  if (watcher && jobs === watching && !fresh) return;
  watcher?.kill(); watcher = null; watching = jobs; inFront = null;
  if (!jobs) return;
  const file = (name) => path.join(__dirname, name).replace('app.asar', 'app.asar.unpacked');
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file(settings.teams ? 'teams-watch.ps1' : 'activity-watch.ps1'), '-Parent', String(process.pid)];
  if (settings.teams && settings.activity) args.push('-Day', file('activity-watch.ps1'));
  if (settings.activity && showLetters()) args.push('-Letters');
  const me = watcher = cp.spawn('powershell.exe', args, { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, COMPlus_GCgen0size: '200000', COMPlus_gcConcurrent: '0' } }); // cleans up more often, so it stays smaller
  me.stdin.on('error', () => {});
  let rest = '';
  me.stdout.setEncoding('utf8');
  me.stdout.on('data', (chunk) => {
    if (watcher !== me) return;
    const lines = (rest + chunk).split('\n'); rest = lines.pop();
    for (const line of lines) { try { const e = JSON.parse(line); (['app', 'input', 'spot', 'use', 'letter', 'video'].includes(e.type) ? onDay : onTeams)(e); } catch { /* not for us */ } }
  });
  me.on('error', () => { teamsAccess = 'Unavailable'; });
  me.on('exit', () => { if (watcher === me) { watcher = null; inFront = null; setTimeout(() => { if (!watcher) watchAll(); }, 10000); } });
}
// what the watcher saw, without any names or words, to find out why a mention was missed
const teamsLog = path.join(path.dirname(settingsFile), 'teams-log.txt');
function noteTeams(text) {
  try {
    const old = fs.existsSync(teamsLog) ? fs.readFileSync(teamsLog, 'utf8').split('\n').slice(-40).join('\n') : '';
    fs.writeFileSync(teamsLog, `${old}${new Date().toLocaleString()}  ${text}\n`);
  } catch { /* the log is only a help */ }
}
function onTeams(e) {
  // Windows saw a left click while the mouse was on a pet: make sure the pet knows
  if (e.type === 'left' && Date.now() - overAt < 550 && Date.now() - menuAt > 1500) win.webContents.send('do', 'pressed');
  if (e.type === 'status') teamsAccess = e.access === 'Allowed' || e.popups ? 'Allowed' : e.access;
  if (e.type === 'popup') noteTeams(`Teams pop-up: ${e.texts} pieces of text (lengths ${e.lengths || '-'}), mention: ${e.mention}`);
  if (e.type === 'went') noteTeams(`Open: ${e.result}`);
  if (e.type === 'opened' && mails.length) { mails = []; if (waiting) { clearTimeout(waiting); waiting = null; } hideSign(); }
  if (e.type === 'message') {
    teamsSeen.all++; if (e.mention) teamsSeen.mentions++;
    if (!e.mention && !settings.teamsAll) return; // only mentions, unless you ask for everything
    const from = String(e.from || '').replace(/\s+/g, ' ').replace(/ mentioned .*$/i, '').trim().slice(0, 60);
    mails.push({ id: e.id, from, mention: !!e.mention }); showMail(true);
  }
  if (e.type === 'gone' && mails.length) { // you already read it in Teams
    const before = mails.length; mails = mails.filter((m) => m.id !== e.id);
    if (before && !mails.length) { if (waiting) { clearTimeout(waiting); waiting = null; } hideSign(); }
  }
}
function showMail(isNew = false) {
  if (!mails.length || !win || win.isDestroyed()) return;
  if (signUp && !isNew) return;
  const names = [...new Set(mails.map((m) => m.from).filter(Boolean))], many = mails.length > 1;
  const who = !settings.teamsName || !names.length ? 'Microsoft Teams' : names.length > 1 ? `${names[names.length - 1]} +${names.length - 1}` : names[0];
  signData = { title: [mails.every((m) => m.mention) ? (many ? `${mails.length} mentions from` : 'You were mentioned by') : (many ? `${mails.length} messages from` : 'Message from'), who], text: 'Open the mailbox to read it in Teams', buttons: ['Open', 'Later'], sound: settings.sound, saver: saving };
  if (signUp) { showSign(); return; }
  if (waiting) return;
  if (!dragging) {
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), a = areaOf(d);
    if (a.x !== area.x || a.y !== area.y) { cover(d); win.webContents.send('moved'); last = ''; win.webContents.send('do', 'bring'); } else win.webContents.send('do', 'mail');
  }
  signX = area.width / 2;
  waiting = setTimeout(showSign, 14000);
}
const openTeams = () => cp.spawn('explorer.exe', ['shell:AppsFolder\\MSTeams_8wekyb3d8bbwe!MSTeams'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();

// ---------- My day: what you worked on ----------
const dayFolder = path.join(path.dirname(settingsFile), 'activity');
const day = activity.open(dayFolder);
let inFront = null, pausedUntil = 0, tickAt = 0;
const logging = () => onWindows && settings.activity && Date.now() >= pausedUntil;
const showLogging = () => { if (win && !win.isDestroyed()) { win.webContents.send('do', 'watching', logging()); win.webContents.send('do', 'reacts', settings.reacts); } };
async function askFirst() { // the first time on a computer
  firstTime = false;
  const { response } = await dialog.showMessageBox({
    type: 'question', title: 'Parachute Pet', message: 'Should your pets react to your work?', noLink: true, buttons: ['Just the pets', 'Yes, turn it on'], defaultId: 0, cancelId: 0,
    detail: `If you say yes:

- They react when you type, click or copy. Each letter you type shows above the pet for a moment. Letters are never saved, and password fields show only a dot.

- They keep a log of your day on this computer: which apps, window titles, web page titles and chat names were in front, for how long, and how much you typed and clicked.

- They tell you the time every hour and something short now and then while they play, and when it is time for a break, for lunch and to go home.

- They hold up a sign when someone mentions you in Microsoft Teams. For this they look at your Windows notifications.

Nothing is sent anywhere, unless you press "Summarize my day": that sends the day's log to Claude with your own account.

You can change this at any time: right-click the pet, then "My day", "Time and warnings" or "Microsoft Teams".`,
  });
  const yes = response === 1; save({ activity: yes, teams: yes, hourly: yes, chat: yes ? 5 : 0, warn: yes, work: yes }); watchDay();
}
function watchDay(fresh) { showLogging(); if (!settings.activity) day.save(); watchAll(fresh); }
function onDay(e) {
  if (e.type === 'app') inFront = activity.classify(e.app, e.title);
  if (e.type === 'video') video = e.on === true;
  if (e.type === 'use') { if (logging() && !locked) day.use({ clicks: +e.clicks, move: e.move / 1000, keys: e.keys / 1000 }); return; }
  if (!logging() || !settings.reacts || !win || win.isDestroyed()) return;
  if (e.type === 'letter') { // shown once, never saved; a dot when it could be private
    const hide = !inFront || inFront.what === 'private page' || inFront.what === 'private window';
    win.webContents.send('do', 'letter', hide && !['back', 'enter'].includes(e.key) ? '' : String(e.key || '')); return;
  }
  if (e.type === 'spot') { // where you type, seen from the pets' own window
    const p = screen.screenToDipPoint({ x: Math.round(+e.x) || 0, y: Math.round(+e.y) || 0 });
    win.webContents.send('do', 'spot', { x: p.x - area.x, y: area.y + area.height - p.y });
  }
  if (e.type === 'input') win.webContents.send('do', 'input', ['click', 'copy'].includes(e.kind) ? e.kind : 'type');
}
let wasLogging = null;
function dayTick() { // every second
  checkAway(); checkSaver();
  const now = Date.now(), secs = Math.round((now - tickAt) / 1000); tickAt = now;
  const idle = powerMonitor.getSystemIdleTime(), film = video && idle < 7200 && reminders.isYouTube(inFront); // you can watch a video without touching anything
  talkTick(secs, idle, film);
  if (logging() !== wasLogging) { wasLogging = logging(); showLogging(); }
  if (logging() && !locked && secs >= 1 && secs < 5) day.use({ screen: secs });
  if (logging() && inFront && secs >= 1 && secs < 5 && (idle < activity.AWAY || film)) day.add(inFront, secs); // a longer gap was sleep
}
function openDay() {
  day.load(new Date()); day.save();
  const file = day.file(prefs.dayKey(new Date()), '-log.txt');
  if (fs.existsSync(file)) shell.openPath(file); else dialog.showMessageBox({ type: 'info', title: 'My day', message: 'Nothing was recorded today yet.' });
}
async function deleteDays() { // everything except today
  day.load(new Date()); day.save();
  const old = day.earlier(), n = old.length;
  if (!n) { dialog.showMessageBox({ type: 'info', title: 'My day', message: "There are no earlier logs. Today's log is kept." }); return; }
  const { response } = await dialog.showMessageBox({ type: 'question', title: 'My day', message: `Move the logs of ${n} earlier ${n === 1 ? 'day' : 'days'} to the Recycle Bin?`, detail: "Today's log is kept.", buttons: ['Delete', 'Cancel'], defaultId: 1, cancelId: 1 });
  if (response !== 0) return;
  const done = await Promise.allSettled(old.flatMap((d) => d.files).map((f) => shell.trashItem(path.normalize(f)))), left = done.filter((r) => r.status === 'rejected').length;
  if (left) dialog.showMessageBox({ type: 'warning', title: 'My day', message: `${left} ${left === 1 ? 'file' : 'files'} could not be deleted. Close any open logs and try again.` });
}
const dayName = (d) => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
function earlierMenu() { // one line for each earlier day
  const old = day.earlier(); if (!old.length) return [{ label: 'No earlier logs yet', enabled: false }];
  const open = (d, end, label) => { const f = d.files.find((x) => x.endsWith(end)); return { label, enabled: !!f, click: () => shell.openPath(path.normalize(f)) }; };
  return old.map((d) => ({ label: `${dayName(d.day)} (${activity.long(d.secs)})`, submenu: [open(d, '-log.txt', 'Open the log'), open(d, '-summary.txt', 'Open the summary')] }));
}
const dayStatus = () => (!settings.activity ? 'Turned off' : !logging() ? `Paused until ${new Date(pausedUntil).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : `Watching: ${activity.long(day.seconds())} today`);

// ---------- What the pet tells you: your day, the time every hour, and warnings ----------
const talk = reminders.open(settings.told), plan = workday.open(settings.said);
let video = false, alerting = null; // alerting: the warning they are giving now
const today = () => { day.load(new Date()); return reminders.numbers(day.list(), day.totals()); };
let chatAt = Date.now() + 60000 + Math.random() * 60000, chatTest = false; // when the next remark comes
const later = () => { chatAt = Math.max(chatAt, Date.now() + 120000); }; // something else was said, so no remark right after it
let holidayTold = ''; // the last day it told you the next holiday by itself
const workNow = (now) => ({ work: workday.status(now, settings), ahead: settings.work ? workday.ahead(now, settings.weekend) : null }); // lunch, leaving, and the days off that start tomorrow
function tellDay(kind) { // 'day': one sentence after the other; 'hour': only the time, the screen time and the clicks; 'remark': one of all these, while it walks or plays
  if (!win || win.isDestroyed()) return;
  const now = new Date(), day = prefs.dayKey(now), holiday = settings.holiday && (kind !== 'hour' || holidayTold !== day) ? holidays.next(now) : null; // every hour would be too much: once a day
  if (kind === 'hour') holidayTold = day;
  win.webContents.send('do', 'speak', { ...today(), kind, holiday, ...workNow(now), stretch: settings.warn ? talk.stretch() : 0, off: onWindows && !logging() });
}
ipcMain.on('ask', (e, kind) => { if (win && !win.isDestroyed() && e.sender === win.webContents) { if (kind === 'meow') meow(); else if (kind === 'remark') { if (chatTest || settings.chat && free()) tellDay(kind); chatTest = false; } else tellDay(kind === 'hour' ? 'hour' : 'day'); } });
// The cat may be heard, unless you turned that off, the PC is locked, or some app is using the microphone: then it calls without a sound
const MIC = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\microphone';
function meow() {
  const call = (sound) => { if (win && !win.isDestroyed()) win.webContents.send('do', 'meow', sound); };
  if (!settings.meow || locked || inFront?.app === 'Teams') call(false);
  else if (!onWindows) call(true);
  else cp.execFile('reg.exe', ['query', MIC, '/s', '/v', 'LastUsedTimeStop'], { windowsHide: true, timeout: 1500 }, (err, out) => call(!err && !/REG_QWORD\s+0x0\s*$/m.test(out)));
}
const free = () => !(locked || inFront?.app === 'Teams' || signUp || waiting || alerting || dragging || !win || win.isDestroyed()); // not in a meeting, or while something else is up
function talkTick(secs, idle, film) { // every second
  talk.tick(secs, idle, locked, film);
  if (alerting && Date.now() - alerting.at > 60000) answerWarning(null); // the answer got lost, for example when the screen was locked
  if ((idle >= 60 && !film) || !free()) return; // not while you are away
  const part = plan.due(settings); // lunch, back to work, a day off tomorrow, time to leave
  if (part) { talk.hour(); warn(part); return; } // it says the time, so the hour is told too
  const kind = settings.warn && talk.due(today(), settings);
  if (kind) { warn(kind); return; }
  if (talk.hour() && settings.hourly) { later(); win.webContents.send('do', 'hour'); return; }
  if (settings.chat && Date.now() >= chatAt) { chatAt = Date.now() + settings.chat * 60000 * (0.5 + Math.random()); win.webContents.send('do', 'remark'); }
}
function warn(kind, test) {
  if (signUp || waiting || mails.length || alerting || !win || win.isDestroyed()) return;
  alerting = { kind, test, at: Date.now() }; later();
  const now = new Date(), facts = workNow(now);
  for (let i = 1; test && kind === 'eve' && !facts.ahead && i < 30; i++) facts.ahead = workday.ahead(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12), settings.weekend); // a test shows the next one
  win.webContents.send('do', 'speak', { ...today(), kind, stretch: Math.max(settings.rest * 60, talk.stretch()), ...facts });
}
ipcMain.on('told', (e, ok) => { if (win && !win.isDestroyed() && e.sender === win.webContents) answerWarning(ok); });
function answerWarning(ok) { // true: you clicked it, false: you left it, null: it could not be shown
  if (alerting && !alerting.test) { // a second time unanswered is enough
    if (!workday.KINDS.includes(alerting.kind)) save({ told: talk.answer(alerting.kind, ok) });
    else { save({ said: plan.answer(alerting.kind, ok) }); if (ok !== null) talk.quiet(); }
  }
  alerting = null;
}
const limitMenu = (label, key, name) => ({ label: `${label}: ${settings[key] ? name(settings[key]) : 'off'}`, submenu: prefs.CHOICES[key].map((n) => ({ label: n ? name(n) : 'Off', type: 'radio', checked: settings[key] === n, click: () => save({ [key]: n }) })) });
const minutes = (n) => `${n} minutes`, evening = (n) => `${n - 12} PM`, clock = (n) => `${Math.floor(n) % 12 || 12}${n % 1 ? ':30' : ''} ${n < 12 ? 'AM' : 'PM'}`;
const WEEKEND = { 67: 'Saturday and Sunday', 56: 'Friday and Saturday', 5: 'Friday' };

// ---------- Summarize my day, with your own Claude account ----------
let dayWin = null, dayView = {}, job = 0; // job: a new number for each question, so a cancelled answer is ignored
const summaryFile = () => day.file(prefs.dayKey(new Date()), '-summary.txt');
const showDay = (view, more = {}) => { dayView = { view, hidden: settings.hideNames, ...more }; if (dayWin && !dayWin.isDestroyed()) dayWin.webContents.send('state', dayView); };
const thinking = (on) => { if (win && !win.isDestroyed()) win.webContents.send('do', 'thinking', on); };
function todaysLog() { day.load(new Date()); day.save(); const list = day.list(); return list.length ? summary.logText(list, day.today(), settings.hideNames, day.totals()) : ''; }
async function readyDay(error) {
  const mine = ++job, text = todaysLog(); thinking(false);
  if (!text) { showDay('empty'); return; }
  const exe = summary.find(), ok = exe && await summary.signedIn(exe);
  if (mine === job) showDay(!exe ? 'missing' : ok ? 'ready' : 'signin', { text, error });
}
function summarizeDay(text) { // opens the window, with an earlier summary if given
  if (dayWin && !dayWin.isDestroyed()) { dayWin.show(); dayWin.focus(); if (dayView.view !== 'busy') { if (text) showDay('done', { text }); else readyDay(); } return; }
  const w = Math.min(560, area.width - 40), h = Math.min(640, area.height - 40);
  const me = dayWin = new BrowserWindow({ width: w, height: h, x: Math.round(area.x + (area.width - w) / 2), y: Math.round(area.y + (area.height - h) / 2), title: 'Summarize my day', autoHideMenuBar: true, minimizable: false, maximizable: false, backgroundColor: '#f3faf8', webPreferences: { preload: path.join(__dirname, 'summary-preload.js') } });
  me.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); me.webContents.on('will-navigate', (e) => e.preventDefault());
  me.on('closed', () => { if (dayWin === me) dayWin = null; job++; thinking(false); });
  me.webContents.on('did-finish-load', () => { if (text) showDay('done', { text }); else readyDay(); });
  me.loadFile(path.join(__dirname, 'summary.html'));
}
ipcMain.on('summary', async (e, what, arg) => {
  if (!dayWin || dayWin.isDestroyed() || e.sender !== dayWin.webContents) return;
  if (what === 'close') dayWin.close();
  if (what === 'hide') { save({ hideNames: arg === true }); showDay(dayView.view, { text: todaysLog() }); }
  if (what === 'back' || what === 'check' || what === 'stop') readyDay();
  if (what === 'copy') clipboard.writeText(dayView.text || '');
  if (what === 'app') { // no extra program needed: you paste it yourself
    const log = todaysLog(); if (!log) { showDay('empty'); return; }
    clipboard.writeText(summary.forApp(log)); showDay('pasted'); shell.openExternal('claude://').catch(() => showDay('pasted', { error: 'The Claude app could not be opened. Open it yourself, or use claude.ai.' }));
  }
  if (what === 'signin') { // Claude Code's own sign-in, in its own window
    const exe = summary.find(); if (!exe) { readyDay(); return; }
    cp.spawn(exe, ['auth', 'login'], { env: summary.cleanEnv(), detached: true, stdio: 'ignore' }).on('error', () => readyDay('The sign-in could not be started.')).unref();
  }
  if (what === 'here') {
    const exe = summary.find(), log = todaysLog(); if (!exe || !log) { readyDay(); return; }
    const mine = ++job; showDay('busy'); thinking(true);
    const a = await summary.summarize(exe, log);
    if (mine !== job) return;
    thinking(false);
    if (a.error) { readyDay(a.error); return; }
    try { fs.mkdirSync(dayFolder, { recursive: true }); fs.writeFileSync(summaryFile(), a.text + '\n'); } catch { /* it is still on the screen */ }
    showDay('done', { text: a.text });
  }
});
function lastSummary() { try { summarizeDay(fs.readFileSync(summaryFile(), 'utf8').trim()); } catch { summarizeDay(); } }

// ---------- Right-click menu ----------
// when run with plain Electron, Windows must be told which app to open at login
const loginArgs = app.isPackaged ? {} : { args: [`"${app.getAppPath()}"`] };
ipcMain.on('menu', () => {
  menuAt = Infinity; day.load(new Date()); // it may be a new day
  const ask = (label, what) => ({ label, click: () => win.webContents.send('do', what) });
  Menu.buildFromTemplate([
    ask('Climb and fly together', 'climb'),
    {
      label: 'Cat and mouse',
      submenu: [ask('Sneaky hammer', 'hammer'), ask('Cheese trap', 'trap'), ask('Mouse hole', 'hole'), ask('Banana peel', 'banana'), ask('Surprise present', 'present'), { type: 'separator' }, ask('Catch the mouse', 'mouse'), ask('Mouse bursts the parachute', 'prank')],
    },
    ask('Cat goes for a walk', 'prowl'),
    ask('Cheese for the mouse', 'visit'),
    ask('Play tag', 'tag'),
    ask('Piggyback ride', 'piggyback'),
    ask('Cuddle', 'cuddle'),
    ask('Nap time', 'nap'),
    ask('Parachute from the top', 'drop'),
    { type: 'separator' },
    {
      label: 'Size',
      submenu: [['Tiny', 0.45], ['Small', 0.57], ['Medium', 0.7], ['Large', 0.85], ['Extra large', 1]].map(([label, size]) => ({
        label, type: 'radio', checked: settings.size === size,
        click: () => { save({ size }); win.webContents.send('do', 'size', size); if (signUp) placeSign(); },
      })),
    },
    { label: 'Follow my mouse to other screens', type: 'checkbox', checked: settings.follow, click: (i) => save({ follow: i.checked }) },
    { label: `Rest on battery${saving ? ' (saving now)' : ''}`, type: 'checkbox', checked: settings.saver, click: (i) => { save({ saver: i.checked }); checkSaver(); } },
    { label: "Cat's meow sound", type: 'checkbox', checked: settings.meow, click: (i) => save({ meow: i.checked }) },
    {
      label: 'Time and warnings',
      submenu: [
        { label: 'Tell me about my day (or double-click the pet)', click: () => tellDay('day') },
        { label: 'Tell me the time every hour', type: 'checkbox', checked: settings.hourly, click: (i) => save({ hourly: i.checked }) },
        limitMenu('Talk to me while it walks and plays', 'chat', (n) => `about every ${n} minutes`),
        { label: 'Tell me the next holiday (Bangladesh)', type: 'checkbox', checked: settings.holiday, click: (i) => save({ holiday: i.checked }) },
        { type: 'separator' },
        { label: 'Remind me on work days', type: 'checkbox', checked: settings.work, click: (i) => save({ work: i.checked }) },
        limitMenu('Lunch', 'lunch', (n) => `${clock(n)} to ${clock(n + 1)}`), limitMenu('Time to leave', 'leave', clock), limitMenu('Weekend', 'weekend', (n) => WEEKEND[n]),
        { type: 'separator' },
        { label: 'Warn me', type: 'checkbox', checked: settings.warn, click: (i) => save({ warn: i.checked }) },
        limitMenu('Without a break', 'rest', minutes),
        ...(onWindows ? [limitMenu('YouTube in a day', 'tube', minutes), limitMenu('Screen time in a day', 'screen', (n) => `${n} hours`)] : []),
        limitMenu('Late in the evening', 'late', evening),
        { label: 'Show a test', submenu: [{ label: 'Talk while walking', click: () => { chatTest = true; if (win && !win.isDestroyed()) win.webContents.send('do', 'remark', true); } }, ...[['Lunch', 'lunch'], ['Back to work', 'back'], ['Time to leave', 'leave'], ['Day off tomorrow', 'eve'], ['Take a break', 'rest'], ['YouTube', 'tube'], ['Screen time', 'screen'], ['Late evening', 'late']].map(([label, kind]) => ({ label, click: () => warn(kind, true) }))] },
      ],
    },
    ...(!onWindows ? [] : [{
      label: 'My day',
      submenu: [
        { label: dayStatus(), enabled: false },
        { label: 'Summarize my day...', click: () => summarizeDay() },
        { label: "Show today's summary", enabled: fs.existsSync(summaryFile()), click: lastSummary },
        { label: "Open today's log", click: () => openDay() },
        { label: 'Previous days', submenu: earlierMenu() },
        { type: 'separator' },
        logging() ? { label: 'Pause for 1 hour', enabled: settings.activity, click: () => { pausedUntil = Date.now() + 3600000; } } : { label: 'Continue now', enabled: settings.activity, click: () => { pausedUntil = 0; } },
        { label: 'Watch my work', type: 'checkbox', checked: settings.activity, click: (i) => { pausedUntil = 0; save({ activity: i.checked }); watchDay(); } },
        { label: 'React when I type, copy or click', type: 'checkbox', checked: settings.reacts, click: (i) => { save({ reacts: i.checked }); showLogging(); watchAll(); } },
        { label: 'Show each letter above the pet', type: 'checkbox', checked: settings.letters, enabled: settings.activity && settings.reacts, click: (i) => { save({ letters: i.checked }); watchAll(); } },
        { type: 'separator' },
        { label: "Delete all logs except today's...", click: deleteDays },
      ],
    },
    {
      label: 'Microsoft Teams',
      submenu: [
        { label: !settings.teams ? 'Turned off' : teamsAccess === 'Allowed' ? `Working: ${teamsSeen.all} notifications seen, ${teamsSeen.mentions} mentions` : teamsAccess === 'Starting' ? 'Starting...' : 'Windows is not allowing notification access', enabled: false },
        { label: 'Show a test mention', click: () => { mails.push({ id: -Date.now(), from: 'Test Person', mention: true }); showMail(true); } },
        { type: 'separator' },
        { label: 'Turned on', type: 'checkbox', checked: settings.teams, click: (i) => { save({ teams: i.checked }); watchAll(); } },
        { label: 'Only when someone mentions me', type: 'checkbox', checked: !settings.teamsAll, click: (i) => save({ teamsAll: !i.checked }) },
        { label: "Show the sender's name", type: 'checkbox', checked: settings.teamsName, click: (i) => save({ teamsName: i.checked }) },
        { label: 'Play a sound', type: 'checkbox', checked: settings.sound, click: (i) => save({ sound: i.checked }) },
      ],
    }]),
    {
      label: onWindows ? 'Start with Windows' : 'Start when I log in',
      type: 'checkbox',
      checked: app.getLoginItemSettings(loginArgs).openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked, ...loginArgs }),
    },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]).popup({ window: win, callback: () => { menuAt = Date.now(); } });
});

// ---------- App start ----------
app.whenReady().then(() => {
  area = areaOf(screen.getPrimaryDisplay());
  openWindow();
  lookOften(); checkSaver();
  win.webContents.once('did-finish-load', () => setTimeout(() => { if (firstTime && onWindows) askFirst(); else watchDay(); setInterval(dayTick, 1000); setInterval(() => day.save(), 60000); }, 3000));

  for (const change of ['display-metrics-changed', 'display-removed', 'display-added']) screen.on(change, recoverSoon);
  for (const change of ['lock-screen', 'unlock-screen', 'resume']) powerMonitor.on(change, recoverSoon);
  for (const [change, on] of [['lock-screen', true], ['suspend', true], ['resume', false], ['unlock-screen', false]]) powerMonitor.on(change, () => sleepNow(on));
  powerMonitor.on('unlock-screen', renewWindow);
  powerMonitor.on('resume', () => watchDay(true)); // a fresh look after sleep, so logging always goes on
  setInterval(keepPlace, 3000);
});

app.on('second-instance', () => {}); // already running
app.on('will-quit', () => { watcher?.kill(); day.save(); });
app.on('window-all-closed', () => app.quit());
