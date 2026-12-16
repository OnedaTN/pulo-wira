// Bundles src/main.js and inlines it into template.html -> dist/index.html (one self-contained file).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'dist/bundle.js', logLevel: 'warning' });
const t = readFileSync('template.html', 'utf8'), b = readFileSync('dist/bundle.js', 'utf8');
writeFileSync('dist/index.html', t.replace('/*__BUNDLE__*/', () => b.replace(/<\/script/g, '<\\/script')));
import { readdirSync } from 'node:fs';
// models ship as glTF JSON (binary chunk embedded as base64) so any static host serves them as .json
mkdirSync('dist/assets/models', { recursive: true });
for (const f of readdirSync('assets/models').filter((f) => f.endsWith('.glb'))) {
  const b = readFileSync('assets/models/' + f); const jl = b.readUInt32LE(12); const j = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const off = 20 + jl; const bl = b.readUInt32LE(off); const bin = b.subarray(off + 8, off + 8 + bl);
  j.buffers[0].uri = 'data:application/octet-stream;base64,' + bin.toString('base64');
  writeFileSync('dist/assets/models/' + f.replace('.glb', '.json'), JSON.stringify(j));
}
mkdirSync('dist/assets/sprites', { recursive: true });
for (const f of readdirSync('assets/sprites')) writeFileSync('dist/assets/sprites/' + f, readFileSync('assets/sprites/' + f));
console.log('dist/index.html', (readFileSync('dist/index.html').length / 1024).toFixed(0), 'KB');
