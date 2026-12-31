const test = require('node:test'), assert = require('node:assert'), s = require('./summary');
const e = (app, what, detail = '') => ({ app, what, detail, start: 0, end: 60000, secs: 60 });
const list = [e('Teams chat', 'Rahim Uddin'), e('Teams chat', 'Design team'), e('Teams chat', 'Rahim Uddin'), e('Chrome', 'secret plan - Google Search'), e('VS Code', 'shop', 'app.js')];
test('names and titles can be hidden', () => {
  const t = s.logText(list, '2026-01-05', true);
  assert.ok(!/Rahim|Design|secret/.test(t)); assert.match(t, /Person or group 1/); assert.match(t, /app\.js \(shop\)/); assert.match(s.logText(list, '2026-01-05', false), /Rahim Uddin/);
});
test('keys and settings of other programs are not passed on', () => assert.deepStrictEqual(s.cleanEnv({ PATH: 'x', ANTHROPIC_API_KEY: 'k', CLAUDE_CODE_X: '1' }), { PATH: 'x' }));
test('Claude gets no tools', () => assert.strictEqual(s.ARGS[s.ARGS.indexOf('--tools') + 1], ''));
test('the newest copy inside the Claude app is found', () => {
  const fs = require('fs'), path = require('path'), root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'pet-'));
  for (const v of ['2.1.99', '2.1.358', 'other']) { const d = path.join(root, 'Claude-Data', 'x', 'claude-code', v, 'b'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'claude.exe'), ''); }
  try { assert.match(s.find({ USERPROFILE: root, LOCALAPPDATA: root, PATH: '' }), /2\.1\.358/); } finally { fs.rmSync(root, { recursive: true }); }
});
