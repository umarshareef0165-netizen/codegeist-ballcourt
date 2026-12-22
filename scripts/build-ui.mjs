// Build Custom UI into static/main/build (manifest resource `main`).
// Bundles @forge/bridge into main.js; copies index.html + style.css.
import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';

const out = new URL('../static/main/build/', import.meta.url);
await mkdir(out, { recursive: true });
await build({
  entryPoints: [new URL('../src/frontend/main.js', import.meta.url).pathname],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  outfile: new URL('main.js', out).pathname,
});
await copyFile(new URL('../src/frontend/index.html', import.meta.url), new URL('index.html', out));
await copyFile(new URL('../src/frontend/style.css', import.meta.url), new URL('style.css', out));
console.log('UI built -> static/main/build/{index.html,main.js,style.css}');
