// Nimble sürüm paketleyici — kaynak kodunu (node_modules hariç) tek bir .zip yapar.
// Harici bağımlılık yok: ZIP biçimi burada elle yazılır (deflate + CRC32).
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const outDir = 'public/downloads';
const outFile = join(outDir, `nimble-engine-${pkg.version}.zip`);
const root = `nimble-engine-${pkg.version}/`;

const files = execSync('git ls-files --cached --others --exclude-standard', { encoding: 'utf8' })
  .split('\n').map(s => s.trim()).filter(Boolean)
  .filter(f => existsSync(f) && !f.startsWith('public/downloads/') && !f.startsWith('public/monaco/') && !f.startsWith('.claude/'));

// Güvenlik: .gitignore'a rağmen gizli bilgi içerebilecek dosyalar asla pakete girmez
const SECRET_PATTERNS = [/(^|\/)\.env(\.|$)/i, /\.(pem|key|p12|pfx|crt)$/i, /(^|\/)id_(rsa|ed25519|ecdsa)/i, /(^|\/)\.npmrc$/i, /(^|\/)\.netrc$/i, /secret/i, /credential/i, /\.sqlite$/i];
const blocked = files.filter(f => SECRET_PATTERNS.some(r => r.test(f)));
if (blocked.length) console.warn('! Pakete alınmayan hassas dosyalar:', blocked.join(', '));
const packFiles = files.filter(f => !blocked.includes(f));

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

const now = new Date();
const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2)) & 0xffff;
const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

const locals = [];
const centrals = [];
let offset = 0;
for (const f of packFiles) {
  const data = readFileSync(f);
  const comp = deflateRawSync(data, { level: 9 });
  const name = Buffer.from(root + f.split(String.fromCharCode(92)).join('/'), 'utf8');
  const crc = crc32(data);
  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8);
  lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12); lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
  locals.push(lh, name, comp);
  const ch = Buffer.alloc(46);
  ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10);
  ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20);
  ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(offset, 42);
  centrals.push(ch, name);
  offset += 30 + name.length + comp.length;
}
const cdSize = centrals.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(packFiles.length, 8); end.writeUInt16LE(packFiles.length, 10);
end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(offset, 16);

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, Buffer.concat([...locals, ...centrals, end]));
console.log(`✓ ${outFile} — ${packFiles.length} dosya, ${(statSync(outFile).size / 1024).toFixed(0)} KB`);

// İndirilen dosyaların bütünlüğü doğrulanabilsin diye SHA-256 sağlama toplamları
const sums = [outFile, 'public/runtime/nimble-runtime.js']
  .filter(existsSync)
  .map(f => `${createHash('sha256').update(readFileSync(f)).digest('hex')}  ${basename(f)}`)
  .join(String.fromCharCode(10)) + String.fromCharCode(10);
writeFileSync(join(outDir, 'SHA256SUMS.txt'), sums);
console.log('✓ public/downloads/SHA256SUMS.txt');
