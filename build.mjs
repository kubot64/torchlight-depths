// joins the readable sources and the bundled three.js into one self-contained html file per version
// node build.mjs            writes both into dist/
// node build.mjs --check    writes nothing, fails if dist/ is not what the sources give
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.dirname(fileURLToPath(import.meta.url)), check = process.argv.includes('--check'); let bad = 0;
for (const [src, out] of [['sword', 'torchlight-depths.html'], ['wizards', 'torchlight-depths-two-wizards.html']]) {
  const dir = path.join(root, 'src', src), file = path.join(root, 'dist', out);
  const game = fs.readdirSync(dir).filter(f => /^\d\d_.*\.js$/.test(f)).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  const names = [...new Set([...game.matchAll(/THREE\.([A-Za-z0-9_]+)/g)].map(m => m[1]))].sort();
  const r = await build({ stdin: { contents: `export {${names.join(',')}} from 'three';`, resolveDir: root }, bundle: true, minify: true, format: 'iife', globalName: 'THREE', write: false, target: 'es2020', legalComments: 'none' });
  const three = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = fs.readFileSync(path.join(dir, 'page.html'), 'utf8').replace('/*THREE*/', () => three).replace('/*GAME*/', () => game);
  if (check) { const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === html; console.log(same ? 'same  ' : 'DIFFERS', out); if (!same) bad = 1; }
  else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, html); console.log('built', out, (html.length / 1024 | 0) + ' KB'); }
}
process.exit(bad);
