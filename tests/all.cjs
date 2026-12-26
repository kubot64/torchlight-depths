// runs every check one after the other; on a machine without a screen: xvfb-run -a npm test
const { spawnSync } = require('child_process'), path = require('path'), dist = f => path.join(__dirname, '../dist', f); let bad = 0;
for (const [f, ...a] of [['input-sword.cjs'], ['input-wizards.cjs'], ['sound.cjs', dist('torchlight-depths.html')], ['sound.cjs', dist('torchlight-depths-two-wizards.html')], ['levels.cjs', '1', '6'], ['run-sword.cjs', '41', '120'], ['run-wizards.cjs', '5', '120']]) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f), ...a], { encoding: 'utf8' }), t = r.stdout + r.stderr, fail = r.status !== 0 || /^FAIL|^WALL|^JUMP|^LOGS ?\S/m.test(t); bad |= fail; console.log((fail ? 'FAIL  ' : 'ok    ') + f, a.map(x => path.basename(x)).join(' ')); if (fail) console.log(t.slice(0, 3000));
}
process.exit(bad ? 1 : 0);
