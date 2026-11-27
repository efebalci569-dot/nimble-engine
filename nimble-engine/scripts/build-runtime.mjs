// Nimble Runtime paketleyici: lib/engine/runtime-player.ts → public/runtime/nimble-runtime.js
// Dışa aktarılan HTML oyunları ve web sitesi demosu bu dosyayı kullanır.
import { build } from 'esbuild';
import { statSync } from 'node:fs';

const outfile = 'public/runtime/nimble-runtime.js';
await build({
  entryPoints: ['lib/engine/runtime-player.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'NimbleRuntime',
  target: 'es2019',
  minify: true,
  legalComments: 'none',
  banner: { js: '/* Nimble Engine Runtime v0.3.0 — MIT */' },
  outfile,
});
console.log(`✓ ${outfile} (${(statSync(outfile).size / 1024).toFixed(1)} KB)`);
