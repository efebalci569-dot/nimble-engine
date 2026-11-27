// Masaüstü paketi için Next.js sunucusunu hazırlar:
//   1) Ana projede `next build` (output: 'standalone'), NIMBLE_DESKTOP=1 ile
//   2) .next/standalone + .next/static + public → desktop/server
//   3) Uygulama simgesi yoksa üretilir (make-icon.mjs)
import { execSync } from 'node:child_process';
import { cpSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..');
const out = join(here, 'server');

console.log('▸ next build (masaüstü)…');
execSync('npm run build', { cwd: app, stdio: 'inherit', env: { ...process.env, NIMBLE_DESKTOP: '1' } });

const standalone = join(app, '.next', 'standalone');
if (!existsSync(join(standalone, 'server.js'))) throw new Error('.next/standalone/server.js yok — next.config.ts içinde output: "standalone" olmalı');

console.log('▸ sunucu kopyalanıyor…');
rmSync(out, { recursive: true, force: true });
cpSync(standalone, out, { recursive: true, dereference: true });
cpSync(join(app, '.next', 'static'), join(out, '.next', 'static'), { recursive: true });
cpSync(join(app, 'public'), join(out, 'public'), {
  recursive: true,
  // İndirme sitesinin zip'leri masaüstü uygulamasında gerekmez
  filter: src => !src.includes(join('public', 'downloads')),
});
// Standalone çıktısına yanlışlıkla giren masaüstü klasörünü temizle (kendini içermesin)
rmSync(join(out, 'desktop'), { recursive: true, force: true });

// Uygulama simgesi make-icon.mjs ile build/ klasörüne üretilir
if (!existsSync(join(here, 'build', 'icon.ico'))) execSync('node make-icon.mjs', { cwd: here, stdio: 'inherit' });
console.log('✓ desktop/server hazır');
