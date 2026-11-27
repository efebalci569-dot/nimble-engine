// electron-builder çıktısından (dist-build/) yalnızca kullanıcıya verilecek dosyaları
// temiz bir release/ klasörüne taşır: iki exe ve kısa bir okuma notu.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { version } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const src = join(here, 'dist-build');
const out = join(here, 'release');

const setup = `NimbleEngine-Kurulum-${version}.exe`;
const portable = `NimbleEngine-Tasinabilir-${version}.exe`;
for (const f of [setup, portable]) if (!existsSync(join(src, f))) throw new Error(`${f} yok — önce electron-builder çalışmalı`);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(src, setup), join(out, setup));
cpSync(join(src, portable), join(out, portable));
writeFileSync(join(out, 'BENIOKU.txt'), [
  `Nimble Engine ${version}`,
  '',
  `${setup}`,
  '  Bilgisayara kurar, masaüstü ve Başlat menüsü kısayolu oluşturur.',
  '  Kaldırmak için: Başlat menüsü > "Nimble Engine\'i kaldır",',
  '  ya da Ayarlar > Uygulamalar > Nimble Engine > Kaldır,',
  '  ya da uygulamada Yardım > Nimble Engine\'i kaldır.',
  '',
  `${portable}`,
  '  Kurulum gerektirmez; çift tıkla ve çalıştır. USB bellekte taşınabilir.',
  '  Kaldırmak için dosyayı silmen yeterli.',
  '',
  'Projelerin %APPDATA%\\Nimble Engine klasöründe saklanır ve kaldırınca silinmez.',
  'Tamamen temizlemek istersen bu klasörü de elle silebilirsin.',
  '',
  'Uygulama imzasız olduğu için Windows ilk açılışta uyarı gösterebilir:',
  '"Ek bilgi" > "Yine de çalıştır".',
  '',
].join('\r\n'), 'utf8');

console.log('✓ release/');
for (const f of readdirSync(out)) console.log('   ' + f);
