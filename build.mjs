// Bundles src/main.js and inlines it into template.html -> dist/index.html (one self-contained file).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('dist', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', outfile: 'dist/bundle.js', logLevel: 'warning' });
const t = readFileSync('template.html', 'utf8'), b = readFileSync('dist/bundle.js', 'utf8');
writeFileSync('dist/index.html', t.replace('/*__BUNDLE__*/', () => b.replace(/<\/script/g, '<\\/script')));
import { cpSync } from 'node:fs';
cpSync('assets/models', 'dist/assets/models', { recursive: true, filter: (f) => !f.endsWith('.md') });
console.log('dist/index.html', (readFileSync('dist/index.html').length / 1024).toFixed(0), 'KB');
