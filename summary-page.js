const $ = (id) => document.getElementById(id);
const VIEWS = { // heading, explanation, buttons
  ready: ['Summarize my day', 'This is what will be sent to Claude. Nothing is sent until you choose a button.', [['here', 'Summarize here'], ['app', 'Use my Claude app']]],
  signin: ['Summarize my day', 'This is what will be sent to Claude. To get the summary right here, sign in once with your Claude account.', [['app', 'Use my Claude app'], ['signin', 'Sign in for this window'], ['check', 'Check again']]],
  missing: ['Summarize my day', 'This is what will be sent to Claude. To get the summary right here, Claude Code must be installed first.', [['app', 'Use my Claude app'], ['check', 'Check again']]],
  empty: ['Summarize my day', 'Nothing was recorded today yet, so there is nothing to summarize.', [['close', 'Close']]],
  busy: ['Claude is reading your day...', 'This usually takes less than a minute.', [['stop', 'Cancel']]],
  pasted: ['Copied! Now paste it in Claude', 'In the Claude app, start a new chat, press Ctrl+V and then Enter.', [['app', 'Copy and open again'], ['back', 'Back']]],
  done: ['Your day', 'Made from the time log only, so please check it before you use it.', [['copy', 'Copy'], ['back', 'Make a new one'], ['close', 'Close']]],
};
$('hide').addEventListener('change', (e) => window.day.act('hide', e.target.checked));
window.day.onState((s) => {
  const [title, info, buttons] = VIEWS[s.view];
  $('title').textContent = title; $('info').textContent = info;
  $('error').textContent = s.error || ''; $('error').hidden = !s.error;
  $('text').textContent = s.text || ''; $('text').hidden = !s.text; $('text').className = s.view === 'done' ? '' : 'log';
  $('hide').checked = s.hidden; $('hideRow').hidden = !['ready', 'signin', 'missing'].includes(s.view);
  $('buttons').replaceChildren(...buttons.map(([what, label], i) => {
    const b = document.createElement('button'); b.textContent = label; b.dataset.what = what; if (!i) b.className = 'main';
    b.addEventListener('click', () => { window.day.act(what); if (what === 'copy') b.textContent = 'Copied'; }); return b;
  }));
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.day.act('close'); });
